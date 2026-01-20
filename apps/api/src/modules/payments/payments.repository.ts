import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import { fromCents, toCents } from "../../common/money";

export type PaymentRow = {
  id: string;
  orderId: string;
  shiftId?: string;
  amount: number;
  method: string;
  status: string;
  idempotencyKey: string;
  idempotencyScope: string;
  createdBy: string;
  createdAt: string;
};

export type RefundRow = {
  id: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  reason?: string;
  idempotencyKey: string;
  idempotencyScope: string;
  createdBy: string;
  createdAt: string;
};

@Injectable()
export class PaymentsRepository {
  constructor(private readonly db: DbService) {}

  async createPayment(data: {
    orderId: string;
    shiftId?: string;
    amount: number;
    method: string;
    status: string;
    idempotencyKey: string;
    idempotencyScope: string;
    createdBy: string;
  }): Promise<PaymentRow> {
    const result = await this.db.query(
      `INSERT INTO payments
        (order_id, shift_id, method, status, amount_cents, idempotency_key, idempotency_scope, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, order_id AS "orderId", shift_id AS "shiftId", method, status,
                 amount_cents AS "amountCents", idempotency_key AS "idempotencyKey",
                 idempotency_scope AS "idempotencyScope", created_by AS "createdBy",
                 created_at AS "createdAt"`,
      [
        data.orderId,
        data.shiftId ?? null,
        data.method,
        data.status,
        toCents(data.amount),
        data.idempotencyKey,
        data.idempotencyScope,
        data.createdBy,
      ]
    );
    const row = result.rows[0];
    return {
      id: row.id,
      orderId: row.orderId,
      shiftId: row.shiftId ?? undefined,
      amount: fromCents(row.amountCents),
      method: row.method,
      status: row.status,
      idempotencyKey: row.idempotencyKey,
      idempotencyScope: row.idempotencyScope,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    };
  }

  async listPaymentsByOrder(orderId: string): Promise<PaymentRow[]> {
    const result = await this.db.query(
      `SELECT id, order_id AS "orderId", shift_id AS "shiftId", method, status,
              amount_cents AS "amountCents", idempotency_key AS "idempotencyKey",
              idempotency_scope AS "idempotencyScope", created_by AS "createdBy",
              created_at AS "createdAt"
       FROM payments WHERE order_id = $1 ORDER BY created_at`,
      [orderId]
    );
    return result.rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      shiftId: row.shiftId ?? undefined,
      amount: fromCents(row.amountCents),
      method: row.method,
      status: row.status,
      idempotencyKey: row.idempotencyKey,
      idempotencyScope: row.idempotencyScope,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    }));
  }

  async listAllPayments(): Promise<PaymentRow[]> {
    const result = await this.db.query(
      `SELECT id, order_id AS "orderId", shift_id AS "shiftId", method, status,
              amount_cents AS "amountCents", idempotency_key AS "idempotencyKey",
              idempotency_scope AS "idempotencyScope", created_by AS "createdBy",
              created_at AS "createdAt"
       FROM payments ORDER BY created_at`
    );
    return result.rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      shiftId: row.shiftId ?? undefined,
      amount: fromCents(row.amountCents),
      method: row.method,
      status: row.status,
      idempotencyKey: row.idempotencyKey,
      idempotencyScope: row.idempotencyScope,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    }));
  }

  async createRefund(data: {
    orderId: string;
    paymentId?: string;
    amount: number;
    reason: string;
    idempotencyKey: string;
    idempotencyScope: string;
    createdBy: string;
  }): Promise<RefundRow> {
    const result = await this.db.query(
      `INSERT INTO refunds
        (order_id, payment_id, amount_cents, reason, idempotency_key, idempotency_scope, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, order_id AS "orderId", payment_id AS "paymentId",
                 amount_cents AS "amountCents", reason,
                 idempotency_key AS "idempotencyKey",
                 idempotency_scope AS "idempotencyScope", created_by AS "createdBy",
                 created_at AS "createdAt"`,
      [
        data.orderId,
        data.paymentId ?? null,
        toCents(data.amount),
        data.reason,
        data.idempotencyKey,
        data.idempotencyScope,
        data.createdBy,
      ]
    );
    const row = result.rows[0];
    return {
      id: row.id,
      orderId: row.orderId,
      paymentId: row.paymentId ?? undefined,
      amount: fromCents(row.amountCents),
      reason: row.reason ?? undefined,
      idempotencyKey: row.idempotencyKey,
      idempotencyScope: row.idempotencyScope,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    };
  }

  async listRefundsByOrder(orderId: string): Promise<RefundRow[]> {
    const result = await this.db.query(
      `SELECT id, order_id AS "orderId", payment_id AS "paymentId",
              amount_cents AS "amountCents", reason,
              idempotency_key AS "idempotencyKey",
              idempotency_scope AS "idempotencyScope", created_by AS "createdBy",
              created_at AS "createdAt"
       FROM refunds WHERE order_id = $1 ORDER BY created_at`,
      [orderId]
    );
    return result.rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      paymentId: row.paymentId ?? undefined,
      amount: fromCents(row.amountCents),
      reason: row.reason ?? undefined,
      idempotencyKey: row.idempotencyKey,
      idempotencyScope: row.idempotencyScope,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    }));
  }

  async markPaymentsRefunded(orderId: string) {
    await this.db.query(`UPDATE payments SET status = 'REFUNDED' WHERE order_id = $1`, [orderId]);
  }

  async getPaymentSummary(orderId: string) {
    const paid = await this.db.query(
      `SELECT COALESCE(SUM(amount_cents), 0) AS "paidCents"
       FROM payments WHERE order_id = $1 AND status = 'CAPTURED'`,
      [orderId]
    );
    const refunded = await this.db.query(
      `SELECT COALESCE(SUM(amount_cents), 0) AS "refundedCents"
       FROM refunds WHERE order_id = $1`,
      [orderId]
    );
    return {
      paidAmount: fromCents(paid.rows[0].paidCents),
      refundedAmount: fromCents(refunded.rows[0].refundedCents),
    };
  }
}
