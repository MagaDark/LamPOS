import { Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import { AppError } from "../../common/app-error";
import { MenuService } from "../menu/menu.service";
import { OrderSource, OrderType } from "./dto/order.dto";
import { KdsService } from "../kds/kds.service";
import { AuthService } from "../auth/auth.service";
import { ShiftsService } from "../shifts/shifts.service";
import { PrintService } from "../print/print.service";
import { PrintJobType } from "../print/dto/print.dto";
import { OrdersRepository, OrderItemModifierInsert, OrderItemInsert } from "./orders.repository";
import { fromCents, toCents } from "../../common/money";

export type OrderStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "READY"
  | "SERVED"
  | "CLOSED"
  | "CANCELLED"
  | "REFUNDED";

export type OrderItem = {
  id: string;
  productId: string;
  name: string;
  qty: number;
  modifiers: string[];
  comment?: string;
  status: "NEW" | "COOKING" | "DONE" | "CANCELLED";
  station?: string;
  printGroup?: string;
  unitPrice: number;
  modifierDetails?: OrderItemModifierInsert[];
};

export type Order = {
  id: string;
  status: OrderStatus;
  posId: string;
  storeId: string;
  shiftId?: string;
  orderType: OrderType;
  orderSource: OrderSource;
  items: OrderItem[];
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID" | "REFUNDED";
  createdAt: string;
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly menu: MenuService,
    private readonly kds: KdsService,
    private readonly auth: AuthService,
    private readonly shifts: ShiftsService,
    private readonly print: PrintService,
    private readonly repo: OrdersRepository
  ) {}

  async createOrder(
    posId: string,
    storeId: string,
    orderType: OrderType,
    orderSource: OrderSource,
    itemsInput: Array<{ productId: string; qty: number; modifiers?: string[]; comment?: string }>
  ) {
    const items = await Promise.all(itemsInput.map((input) => this.buildItem(input)));
    const totalAmount = this.calculateTotal(items);
    const order: Order = {
      id: randomUUID(),
      status: "DRAFT",
      posId,
      storeId,
      orderType,
      orderSource,
      items,
      totalAmount,
      paidAmount: 0,
      dueAmount: totalAmount,
      paymentStatus: "UNPAID",
      createdAt: new Date().toISOString(),
    };
    const created = await this.repo.createOrder(order, items);
    if (!created) {
      throw new AppError("INTERNAL_ERROR", "Failed to create order");
    }
    return created;
  }

  async updateItems(
    orderId: string,
    itemsInput: Array<{ productId: string; qty: number; modifiers?: string[]; comment?: string }>,
    pin?: string
  ) {
    const order = await this.findOrder(orderId);
    if (order.status !== "DRAFT") {
      if (!pin) {
        throw new AppError("FORBIDDEN", "PIN required for edits after submit");
      }
      const manager = await this.auth.validateManagerPin(pin);
      if (!manager) {
        throw new AppError("FORBIDDEN", "Invalid PIN");
      }
    }
    const items = await Promise.all(itemsInput.map((input) => this.buildItem(input)));
    await this.repo.replaceOrderItems(order.id, items);
    const totalAmount = this.calculateTotal(items);
    const paidAmount = order.paidAmount;
    const dueAmount = Number(Math.max(totalAmount - paidAmount, 0).toFixed(2));
    const paymentStatus =
      paidAmount === 0 ? "UNPAID" : paidAmount < totalAmount ? "PARTIALLY_PAID" : "PAID";
    await this.repo.updateOrderTotals(order.id, totalAmount, paidAmount, dueAmount, paymentStatus);
    const updated = await this.repo.getOrderById(order.id);
    if (!updated) {
      throw new AppError("NOT_FOUND", "Order not found");
    }
    return updated;
  }

  async submitOrder(orderId: string) {
    const order = await this.findOrder(orderId);
    if (order.status !== "DRAFT") {
      throw new AppError("CONFLICT", "Only draft orders can be submitted");
    }
    const shift = await this.shifts.getCurrentShift(order.posId);
    await this.repo.submitOrder(order.id, shift.id);
    const updated = await this.findOrder(order.id);
    this.kds.enqueue(updated);
    this.createKitchenJobs(updated);
    return updated;
  }

  async serveOrder(orderId: string) {
    const order = await this.findOrder(orderId);
    if (!["READY", "IN_PROGRESS", "SUBMITTED"].includes(order.status)) {
      throw new AppError("CONFLICT", "Order cannot be served in current status");
    }
    await this.repo.updateOrderStatus(order.id, "SERVED");
    const updated = await this.findOrder(order.id);
    await this.tryClose(updated);
    return this.findOrder(order.id);
  }

  async setItemStatus(itemId: string, status: "NEW" | "COOKING" | "DONE" | "CANCELLED") {
    const updatedItem = await this.repo.updateOrderItemStatus(itemId, status);
    const order = await this.findOrder(updatedItem.orderId);
    const nextStatus = await this.recalculateOrderStatus(order);
    if (nextStatus) {
      await this.repo.updateOrderStatus(order.id, nextStatus);
    }
    return this.findOrder(order.id);
  }

  async applyPayment(orderId: string, amount: number) {
    const order = await this.findOrder(orderId);
    const paidAmount = Number((order.paidAmount + amount).toFixed(2));
    const totalAmount = order.totalAmount;
    const dueAmount = Number(Math.max(totalAmount - paidAmount, 0).toFixed(2));
    let paymentStatus: Order["paymentStatus"] = "UNPAID";
    if (paidAmount >= totalAmount) {
      paymentStatus = "PAID";
    } else if (paidAmount > 0) {
      paymentStatus = "PARTIALLY_PAID";
    }
    await this.repo.updateOrderPayment(order.id, paidAmount, dueAmount, paymentStatus);
    const updated = await this.findOrder(order.id);
    if (updated.paymentStatus === "PAID") {
      await this.tryClose(updated);
    }
    return this.findOrder(order.id);
  }

  async applyRefund(orderId: string, reason: string) {
    const order = await this.findOrder(orderId);
    await this.repo.updateOrderPayment(order.id, 0, order.totalAmount, "REFUNDED", "REFUNDED");
    return this.findOrder(order.id);
  }

  async syncPaymentTotals(orderId: string, paidAmount: number, refundedAmount: number) {
    const order = await this.findOrder(orderId);
    if (paidAmount <= 0) {
      await this.repo.updateOrderPayment(order.id, 0, order.totalAmount, "UNPAID");
      return this.findOrder(order.id);
    }
    if (refundedAmount >= paidAmount) {
      await this.repo.updateOrderPayment(order.id, 0, order.totalAmount, "REFUNDED", "REFUNDED");
      return this.findOrder(order.id);
    }
    const effectivePaid = Number((paidAmount - refundedAmount).toFixed(2));
    const dueAmount = Number(Math.max(order.totalAmount - effectivePaid, 0).toFixed(2));
    const paymentStatus =
      effectivePaid >= order.totalAmount ? "PAID" : effectivePaid > 0 ? "PARTIALLY_PAID" : "UNPAID";
    const shouldClose = paymentStatus === "PAID" && order.status === "SERVED";
    await this.repo.updateOrderPayment(order.id, effectivePaid, dueAmount, paymentStatus, shouldClose ? "CLOSED" : undefined);
    return this.findOrder(order.id);
  }

  async getOrder(orderId: string) {
    return this.findOrder(orderId);
  }

  async listOrders() {
    return this.repo.listAllOrders();
  }

  private async buildItem(input: { productId: string; qty: number; modifiers?: string[]; comment?: string }): Promise<OrderItemInsert> {
    const product = await this.menu.getProductById(input.productId);
    if (product.isHidden) {
      throw new AppError("FORBIDDEN", "Product is hidden");
    }
    const selectedModifiers = input.modifiers || [];
    await this.menu.validateModifiers(product.id, selectedModifiers);
    const modifiers = await this.menu.getModifiersByIds(selectedModifiers);
    const modifierMap = new Map(modifiers.map((modifier) => [modifier.id, modifier]));
    const baseCents = toCents(product.price);
    const modifierTotalCents = selectedModifiers.reduce((sum, modifierId) => {
      const modifier = modifierMap.get(modifierId);
      return sum + (modifier ? toCents(modifier.priceDelta) : 0);
    }, 0);
    const unitPriceCents = baseCents + modifierTotalCents;
    const modifierDetails: OrderItemModifierInsert[] = selectedModifiers.map((modifierId) => {
      const modifier = modifierMap.get(modifierId);
      if (!modifier) {
        throw new AppError("VALIDATION_ERROR", "Modifier not found", { modifierId });
      }
      return { id: modifier.id, name: modifier.name, priceDelta: fromCents(toCents(modifier.priceDelta)) };
    });
    return {
      id: randomUUID(),
      productId: product.id,
      name: product.name,
      qty: input.qty,
      modifiers: selectedModifiers,
      comment: input.comment,
      status: "NEW" as const,
      station: product.station,
      printGroup: product.printGroup,
      unitPrice: fromCents(unitPriceCents),
      modifierDetails,
    };
  }

  private async recalculateOrderStatus(order: Order) {
    if (order.status === "DRAFT") {
      return null;
    }
    const statuses = await this.repo.listItemStatuses(order.id);
    if (statuses.length === 0) {
      return "SUBMITTED";
    }
    if (statuses.every((status) => status === "DONE")) {
      return "READY";
    }
    if (statuses.some((status) => status === "COOKING" || status === "DONE")) {
      return "IN_PROGRESS";
    }
    return "SUBMITTED";
  }

  private createKitchenJobs(order: Order) {
    const groups = new Map<string, OrderItem[]>();
    order.items.forEach((item) => {
      const key = item.printGroup || item.station || "default";
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    });

    groups.forEach((items, group) => {
      this.print.createJobInternal(
        {
          storeId: order.storeId,
          posId: order.posId,
          orderId: order.id,
          type: PrintJobType.KITCHEN_TICKET,
          printGroup: group,
          payload: {
            orderId: order.id,
            items: items.map((item) => ({
              name: item.name,
              qty: item.qty,
              modifiers: item.modifiers,
              comment: item.comment,
            })),
          },
        },
        `kitchen-${order.id}-${group}`
      );
    });
  }

  private calculateTotal(items: OrderItem[]) {
    const totalCents = items.reduce((sum, item) => sum + toCents(item.unitPrice) * item.qty, 0);
    return fromCents(totalCents);
  }

  private async tryClose(order: Order) {
    if (order.paidAmount >= order.totalAmount && order.status === "SERVED") {
      await this.repo.updateOrderStatus(order.id, "CLOSED");
    }
  }

  private async findOrder(orderId: string) {
    const order = await this.repo.getOrderById(orderId);
    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found");
    }
    return order;
  }
}
