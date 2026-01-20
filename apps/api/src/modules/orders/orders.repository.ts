import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import { AppError } from "../../common/app-error";
import { Order, OrderItem } from "./orders.service";
import { fromCents, toCents } from "../../common/money";

type OrderRow = {
  id: string;
  storeId: string;
  posId: string;
  shiftId: string | null;
  orderType: string;
  orderSource: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  createdAt: string;
};

type OrderItemRow = {
  id: string;
  orderId: string;
  productId: string;
  name: string;
  qty: number;
  status: string;
  comment?: string;
  station?: string;
  printGroup?: string;
  unitPrice: number;
};

export type OrderItemModifierInsert = {
  id: string;
  name: string;
  priceDelta: number;
};

export type OrderItemInsert = OrderItem & {
  modifierDetails?: OrderItemModifierInsert[];
};

@Injectable()
export class OrdersRepository {
  constructor(private readonly db: DbService) {}

  async getOrderById(orderId: string): Promise<Order | null> {
    const orderRow = await this.getOrderRow(orderId);
    if (!orderRow) return null;
    const items = await this.getOrderItems(orderId);
    const modifiersByItem = await this.getOrderItemModifiers(items.map((item) => item.id));
    const itemsWithModifiers: OrderItem[] = items.map((item) => ({
      ...item,
      status: item.status as OrderItem["status"],
      modifiers: modifiersByItem.get(item.id) || [],
    }));

    return {
      id: orderRow.id,
      status: orderRow.status as Order["status"],
      posId: orderRow.posId,
      storeId: orderRow.storeId,
      shiftId: orderRow.shiftId || undefined,
      orderType: orderRow.orderType as Order["orderType"],
      orderSource: orderRow.orderSource as Order["orderSource"],
      items: itemsWithModifiers,
      totalAmount: fromCents(orderRow.totalAmount),
      paidAmount: fromCents(orderRow.paidAmount),
      dueAmount: fromCents(orderRow.dueAmount),
      paymentStatus: orderRow.paymentStatus as Order["paymentStatus"],
      createdAt: orderRow.createdAt,
    };
  }

  async getOrderRow(orderId: string): Promise<OrderRow | null> {
    const result = await this.db.query(
      `SELECT id, store_id AS "storeId", pos_id AS "posId", shift_id AS "shiftId",
              order_type AS "orderType", order_source AS "orderSource", status,
              payment_status AS "paymentStatus", total_amount AS "totalAmount",
              paid_amount AS "paidAmount", due_amount AS "dueAmount",
              created_at AS "createdAt"
       FROM orders WHERE id = $1`,
      [orderId]
    );
    return result.rows[0] || null;
  }

  async getOrderItems(orderId: string): Promise<OrderItemRow[]> {
    const result = await this.db.query(
      `SELECT id, order_id AS "orderId", product_id AS "productId", name, qty, status,
              comment, station, print_group AS "printGroup", unit_price AS "unitPrice"
       FROM order_items WHERE order_id = $1 ORDER BY created_at`,
      [orderId]
    );
    return result.rows.map((row) => ({
      ...row,
      unitPrice: fromCents(row.unitPrice),
    }));
  }

  async getOrderItemModifiers(itemIds: string[]) {
    const map = new Map<string, string[]>();
    if (itemIds.length === 0) return map;
    const result = await this.db.query(
      `SELECT order_item_id AS "orderItemId", modifier_id AS "modifierId"
       FROM order_item_modifiers WHERE order_item_id = ANY($1)`,
      [itemIds]
    );
    result.rows.forEach((row) => {
      const list = map.get(row.orderItemId) || [];
      list.push(row.modifierId);
      map.set(row.orderItemId, list);
    });
    return map;
  }

  async createOrder(order: Order, items: OrderItemInsert[]) {
    await this.db.transaction(async (client) => {
      await client.query(
        `INSERT INTO orders
          (id, store_id, pos_id, shift_id, order_type, order_source, status, payment_status, total_amount, paid_amount, due_amount)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          order.id,
          order.storeId,
          order.posId,
          order.shiftId ?? null,
          order.orderType,
          order.orderSource,
          order.status,
          order.paymentStatus,
          toCents(order.totalAmount),
          toCents(order.paidAmount),
          toCents(order.dueAmount),
        ]
      );
      await this.insertOrderItems(client, order.id, items);
    });
    return this.getOrderById(order.id);
  }

  async replaceOrderItems(orderId: string, items: OrderItemInsert[]) {
    await this.db.transaction(async (client) => {
      await client.query(
        "DELETE FROM order_item_modifiers WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id = $1)",
        [orderId]
      );
      await client.query("DELETE FROM order_items WHERE order_id = $1", [orderId]);
      await this.insertOrderItems(client, orderId, items);
    });
  }

  async updateOrderTotals(orderId: string, totalAmount: number, paidAmount: number, dueAmount: number, paymentStatus: string) {
    await this.db.query(
      `UPDATE orders
       SET total_amount = $1, paid_amount = $2, due_amount = $3, payment_status = $4, updated_at = now()
       WHERE id = $5`,
      [toCents(totalAmount), toCents(paidAmount), toCents(dueAmount), paymentStatus, orderId]
    );
  }

  async updateOrderStatus(orderId: string, status: string) {
    await this.db.query(`UPDATE orders SET status = $1, updated_at = now() WHERE id = $2`, [status, orderId]);
  }

  async updateOrderStatusAndShift(orderId: string, status: string, shiftId: string | null) {
    await this.db.query(
      `UPDATE orders SET status = $1, shift_id = $2, updated_at = now() WHERE id = $3`,
      [status, shiftId, orderId]
    );
  }

  async submitOrder(orderId: string, shiftId: string) {
    await this.db.transaction(async (client) => {
      await client.query(
        `UPDATE orders SET status = 'SUBMITTED', shift_id = $1, updated_at = now() WHERE id = $2`,
        [shiftId, orderId]
      );
      await client.query(`UPDATE order_items SET status = 'NEW' WHERE order_id = $1`, [orderId]);
    });
  }

  async updateOrderPayment(orderId: string, paidAmount: number, dueAmount: number, paymentStatus: string, status?: string) {
    if (status) {
      await this.db.query(
        `UPDATE orders
         SET paid_amount = $1, due_amount = $2, payment_status = $3, status = $4, updated_at = now()
         WHERE id = $5`,
        [toCents(paidAmount), toCents(dueAmount), paymentStatus, status, orderId]
      );
      return;
    }
    await this.db.query(
      `UPDATE orders
       SET paid_amount = $1, due_amount = $2, payment_status = $3, updated_at = now()
       WHERE id = $4`,
      [toCents(paidAmount), toCents(dueAmount), paymentStatus, orderId]
    );
  }

  async updateOrderItemStatus(itemId: string, status: string) {
    const result = await this.db.query(
      `UPDATE order_items SET status = $1 WHERE id = $2 RETURNING order_id AS "orderId", id`,
      [status, itemId]
    );
    if (result.rows.length === 0) {
      throw new AppError("NOT_FOUND", "Order item not found");
    }
    return result.rows[0];
  }

  async setOrderItemsStatus(orderId: string, status: string) {
    await this.db.query(`UPDATE order_items SET status = $1 WHERE order_id = $2`, [status, orderId]);
  }

  async listItemStatuses(orderId: string) {
    const result = await this.db.query(`SELECT status FROM order_items WHERE order_id = $1`, [orderId]);
    return result.rows.map((row) => row.status as string);
  }

  async listAllOrders() {
    const result = await this.db.query(
      `SELECT id, store_id AS "storeId", pos_id AS "posId", shift_id AS "shiftId",
              order_type AS "orderType", order_source AS "orderSource", status,
              payment_status AS "paymentStatus", total_amount AS "totalAmount",
              paid_amount AS "paidAmount", due_amount AS "dueAmount", created_at AS "createdAt"
       FROM orders ORDER BY created_at DESC`
    );
    return result.rows.map((row) => ({
      ...row,
      totalAmount: fromCents(row.totalAmount),
      paidAmount: fromCents(row.paidAmount),
      dueAmount: fromCents(row.dueAmount),
    }));
  }

  private async insertOrderItems(client: any, orderId: string, items: OrderItemInsert[]) {
    for (const item of items) {
      await client.query(
        `INSERT INTO order_items
          (id, order_id, product_id, name, qty, status, comment, station, print_group, unit_price)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          item.id,
          orderId,
          item.productId,
          item.name,
          item.qty,
          item.status,
          item.comment ?? null,
          item.station ?? null,
          item.printGroup ?? null,
          toCents(item.unitPrice),
        ]
      );
      const details = item.modifierDetails || [];
      for (const modifier of details) {
        await client.query(
          `INSERT INTO order_item_modifiers (order_item_id, modifier_id, name, price_delta)
           VALUES ($1,$2,$3,$4)`,
          [item.id, modifier.id, modifier.name, toCents(modifier.priceDelta)]
        );
      }
    }
  }
}
