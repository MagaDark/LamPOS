import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import { fromCents, toCents } from "../../common/money";
import { ShiftStatus } from "./shifts.service";

type ShiftRow = {
  id: string;
  posId: string;
  storeId: string;
  openedBy: string;
  openedAt: string;
  openingCashCents: number;
  closedBy?: string;
  closedAt?: string;
  closingCashDeclaredCents?: number;
  expectedCashCents: number;
  diffCents: number;
  cashInTotalCents: number;
  cashOutTotalCents: number;
  cashSalesTotalCents: number;
  cardSalesTotalCents: number;
  mixedSalesTotalCents: number;
  refundsCashTotalCents: number;
  refundsCardTotalCents: number;
  status: string;
};

export type ShiftRecord = {
  id: string;
  posId: string;
  storeId: string;
  openedBy: string;
  openedAt: string;
  openingCash: number;
  closedBy?: string;
  closedAt?: string;
  closingCashDeclared?: number;
  expectedCash: number;
  diff: number;
  cashInTotal: number;
  cashOutTotal: number;
  cashSalesTotal: number;
  cardSalesTotal: number;
  mixedSalesTotal: number;
  refundsCashTotal: number;
  refundsCardTotal: number;
  status: ShiftStatus;
};

@Injectable()
export class ShiftsRepository {
  constructor(private readonly db: DbService) {}

  async createShift(data: { posId: string; storeId: string; openedBy: string; openingCash: number }) {
    const result = await this.db.query(
      `INSERT INTO shifts
        (pos_id, store_id, opened_by, opening_cash_cents, expected_cash_cents, diff_cents, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, pos_id AS "posId", store_id AS "storeId", opened_by AS "openedBy",
                 opened_at AS "openedAt", opening_cash_cents AS "openingCashCents",
                 closed_by AS "closedBy", closed_at AS "closedAt",
                 closing_cash_declared_cents AS "closingCashDeclaredCents",
                 expected_cash_cents AS "expectedCashCents", diff_cents AS "diffCents",
                 cash_in_total_cents AS "cashInTotalCents", cash_out_total_cents AS "cashOutTotalCents",
                 cash_sales_total_cents AS "cashSalesTotalCents", card_sales_total_cents AS "cardSalesTotalCents",
                 mixed_sales_total_cents AS "mixedSalesTotalCents", refunds_cash_total_cents AS "refundsCashTotalCents",
                 refunds_card_total_cents AS "refundsCardTotalCents", status`,
      [
        data.posId,
        data.storeId,
        data.openedBy,
        toCents(data.openingCash),
        toCents(data.openingCash),
        0,
        "OPEN",
      ]
    );
    return this.mapShift(result.rows[0]);
  }

  async getCurrentShift(posId: string): Promise<ShiftRecord | null> {
    const result = await this.db.query(
      `SELECT id, pos_id AS "posId", store_id AS "storeId", opened_by AS "openedBy",
              opened_at AS "openedAt", opening_cash_cents AS "openingCashCents",
              closed_by AS "closedBy", closed_at AS "closedAt",
              closing_cash_declared_cents AS "closingCashDeclaredCents",
              expected_cash_cents AS "expectedCashCents", diff_cents AS "diffCents",
              cash_in_total_cents AS "cashInTotalCents", cash_out_total_cents AS "cashOutTotalCents",
              cash_sales_total_cents AS "cashSalesTotalCents", card_sales_total_cents AS "cardSalesTotalCents",
              mixed_sales_total_cents AS "mixedSalesTotalCents", refunds_cash_total_cents AS "refundsCashTotalCents",
              refunds_card_total_cents AS "refundsCardTotalCents", status
       FROM shifts WHERE pos_id = $1 AND status = 'OPEN' ORDER BY opened_at DESC LIMIT 1`,
      [posId]
    );
    return result.rows[0] ? this.mapShift(result.rows[0]) : null;
  }

  async getShift(id: string): Promise<ShiftRecord | null> {
    const result = await this.db.query(
      `SELECT id, pos_id AS "posId", store_id AS "storeId", opened_by AS "openedBy",
              opened_at AS "openedAt", opening_cash_cents AS "openingCashCents",
              closed_by AS "closedBy", closed_at AS "closedAt",
              closing_cash_declared_cents AS "closingCashDeclaredCents",
              expected_cash_cents AS "expectedCashCents", diff_cents AS "diffCents",
              cash_in_total_cents AS "cashInTotalCents", cash_out_total_cents AS "cashOutTotalCents",
              cash_sales_total_cents AS "cashSalesTotalCents", card_sales_total_cents AS "cardSalesTotalCents",
              mixed_sales_total_cents AS "mixedSalesTotalCents", refunds_cash_total_cents AS "refundsCashTotalCents",
              refunds_card_total_cents AS "refundsCardTotalCents", status
       FROM shifts WHERE id = $1`,
      [id]
    );
    return result.rows[0] ? this.mapShift(result.rows[0]) : null;
  }

  async addCashMove(data: { shiftId: string; type: "CASH_IN" | "CASH_OUT"; amount: number; reason?: string; createdBy: string }) {
    await this.db.transaction(async (client) => {
      await client.query(
        `INSERT INTO cash_moves (shift_id, type, amount_cents, reason, created_by)
         VALUES ($1,$2,$3,$4,$5)`,
        [data.shiftId, data.type, toCents(data.amount), data.reason ?? null, data.createdBy]
      );
      const column = data.type === "CASH_IN" ? "cash_in_total_cents" : "cash_out_total_cents";
      await client.query(
        `UPDATE shifts SET ${column} = ${column} + $1 WHERE id = $2`,
        [toCents(data.amount), data.shiftId]
      );
    });
  }

  async addPayment(shiftId: string, method: string, amount: number, isMixed: boolean) {
    const amountCents = toCents(amount);
    const updates: string[] = [];
    const params: any[] = [amountCents, shiftId];
    if (method === "CASH") {
      updates.push("cash_sales_total_cents = cash_sales_total_cents + $1");
    } else if (method === "CARD") {
      updates.push("card_sales_total_cents = card_sales_total_cents + $1");
    }
    if (isMixed) {
      updates.push("mixed_sales_total_cents = mixed_sales_total_cents + $1");
    }
    if (updates.length === 0) return;
    await this.db.query(`UPDATE shifts SET ${updates.join(", ")} WHERE id = $2`, params);
  }

  async addRefund(shiftId: string, cashAmount: number, cardAmount: number) {
    await this.db.query(
      `UPDATE shifts
       SET refunds_cash_total_cents = refunds_cash_total_cents + $1,
           refunds_card_total_cents = refunds_card_total_cents + $2,
           cash_sales_total_cents = cash_sales_total_cents - $1,
           card_sales_total_cents = card_sales_total_cents - $2
       WHERE id = $3`,
      [toCents(cashAmount), toCents(cardAmount), shiftId]
    );
  }

  async closeShift(data: {
    shiftId: string;
    closedBy: string;
    closingCashDeclared: number;
    expectedCash: number;
    diff: number;
  }) {
    await this.db.query(
      `UPDATE shifts
       SET status = 'CLOSED',
           closed_by = $1,
           closed_at = now(),
           closing_cash_declared_cents = $2,
           expected_cash_cents = $3,
           diff_cents = $4
       WHERE id = $5`,
      [
        data.closedBy,
        toCents(data.closingCashDeclared),
        toCents(data.expectedCash),
        toCents(data.diff),
        data.shiftId,
      ]
    );
  }

  async updateExpected(shiftId: string, expectedCash: number) {
    await this.db.query(
      `UPDATE shifts SET expected_cash_cents = $1 WHERE id = $2`,
      [toCents(expectedCash), shiftId]
    );
  }

  private mapShift(row: ShiftRow): ShiftRecord {
    return {
      id: row.id,
      posId: row.posId,
      storeId: row.storeId,
      openedBy: row.openedBy,
      openedAt: row.openedAt,
      openingCash: fromCents(row.openingCashCents),
      closedBy: row.closedBy ?? undefined,
      closedAt: row.closedAt ?? undefined,
      closingCashDeclared: row.closingCashDeclaredCents != null ? fromCents(row.closingCashDeclaredCents) : undefined,
      expectedCash: fromCents(row.expectedCashCents),
      diff: fromCents(row.diffCents),
      cashInTotal: fromCents(row.cashInTotalCents),
      cashOutTotal: fromCents(row.cashOutTotalCents),
      cashSalesTotal: fromCents(row.cashSalesTotalCents),
      cardSalesTotal: fromCents(row.cardSalesTotalCents),
      mixedSalesTotal: fromCents(row.mixedSalesTotalCents),
      refundsCashTotal: fromCents(row.refundsCashTotalCents),
      refundsCardTotal: fromCents(row.refundsCardTotalCents),
      status: row.status as ShiftStatus,
    };
  }
}
