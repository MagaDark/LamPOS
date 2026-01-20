import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/app-error";
import { Order, OrdersService } from "../orders/orders.service";
import { PaymentMethod } from "./dto/payment.dto";
import { ShiftsService } from "../shifts/shifts.service";
import { PrintService } from "../print/print.service";
import { PrintJobType } from "../print/dto/print.dto";
import { PaymentsRepository } from "./payments.repository";

export type PaymentStatus = "PENDING" | "CAPTURED" | "VOIDED" | "REFUNDED" | "FAILED";

export type Payment = {
  id: string;
  orderId: string;
  shiftId: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  idempotencyKey: string;
  idempotencyScope: string;
  createdBy: string;
  createdAt: string;
};

@Injectable()
export class PaymentsService {
  constructor(
    private readonly orders: OrdersService,
    private readonly shifts: ShiftsService,
    private readonly print: PrintService,
    private readonly repo: PaymentsRepository
  ) {}

  async createPayment(orderId: string, amount: number, method: PaymentMethod, idempotencyKey: string, userId: string) {
    if (amount <= 0) {
      throw new AppError("VALIDATION_ERROR", "Amount must be positive");
    }
    const order = await this.orders.getOrder(orderId);
    if (!order.shiftId) {
      throw new AppError("CONFLICT", "Order is not linked to an open shift");
    }
    const payment = await this.repo.createPayment({
      orderId,
      shiftId: order.shiftId,
      amount,
      method,
      status: "CAPTURED",
      idempotencyKey,
      idempotencyScope: "payments",
      createdBy: userId,
    });
    const summary = await this.repo.getPaymentSummary(orderId);
    const updatedOrder = await this.orders.syncPaymentTotals(orderId, summary.paidAmount, summary.refundedAmount);
    await this.shifts.addPayment(order.shiftId, method, amount, false);
    this.createReceiptJob(updatedOrder);
    return payment;
  }

  async createMixed(orderId: string, parts: Array<{ method: PaymentMethod; amount: number }>, idempotencyKey: string, userId: string) {
    const order = await this.orders.getOrder(orderId);
    if (!order.shiftId) {
      throw new AppError("CONFLICT", "Order is not linked to an open shift");
    }
    const payments = [];
    for (const part of parts) {
      const payment = await this.repo.createPayment({
        orderId,
        shiftId: order.shiftId as string,
        amount: part.amount,
        method: part.method,
        status: "CAPTURED",
        idempotencyKey,
        idempotencyScope: "payments:mixed",
        createdBy: userId,
      });
      const summary = await this.repo.getPaymentSummary(orderId);
      const updatedOrder = await this.orders.syncPaymentTotals(orderId, summary.paidAmount, summary.refundedAmount);
      await this.shifts.addPayment(order.shiftId as string, part.method, part.amount, true);
      this.createReceiptJob(updatedOrder);
      payments.push(payment);
    }
    return payments;
  }

  async refundOrder(orderId: string, reason: string, idempotencyKey: string, userId: string) {
    const order = await this.orders.getOrder(orderId);
    if (order.paymentStatus !== "PAID") {
      throw new AppError("CONFLICT", "Order is not paid");
    }
    const totalPaid = order.paidAmount;
    if (totalPaid <= 0) {
      throw new AppError("CONFLICT", "No payments to refund");
    }
    const payments = await this.repo.listPaymentsByOrder(orderId);
    await this.repo.createRefund({
      orderId,
      amount: totalPaid,
      reason,
      idempotencyKey,
      idempotencyScope: "refund",
      createdBy: userId,
    });
    await this.repo.markPaymentsRefunded(orderId);
    const summary = await this.repo.getPaymentSummary(orderId);
    await this.orders.syncPaymentTotals(orderId, summary.paidAmount, summary.refundedAmount);
    const cashRefund = payments.filter((p) => p.method === PaymentMethod.CASH).reduce((sum, p) => sum + p.amount, 0);
    const cardRefund = payments.filter((p) => p.method === PaymentMethod.CARD).reduce((sum, p) => sum + p.amount, 0);
    if (order.shiftId) {
      await this.shifts.addRefund(order.shiftId, cashRefund, cardRefund);
    }
    return { status: "REFUNDED" };
  }

  async listPayments(orderId: string) {
    return this.repo.listPaymentsByOrder(orderId);
  }

  async listAllPayments() {
    return this.repo.listAllPayments();
  }

  private createReceiptJob(order: Order) {
    if (order.paymentStatus !== "PAID") return;
    if (order.status !== "SERVED" && order.status !== "CLOSED") return;
    this.print.createJobInternal(
      {
        storeId: order.storeId,
        posId: order.posId,
        orderId: order.id,
        type: PrintJobType.RECEIPT,
        payload: {
          orderId: order.id,
          items: order.items.map((item) => ({
            name: item.name,
            qty: item.qty,
            modifiers: item.modifiers,
            comment: item.comment,
            unitPrice: item.unitPrice,
          })),
          total: order.totalAmount,
          paid: order.paidAmount,
          due: order.dueAmount,
        },
      },
      `receipt-${order.id}`
    );
  }
}
