import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/app-error";
import { ShiftsRepository } from "./shifts.repository";

export type ShiftStatus = "OPEN" | "CLOSED";

export type Shift = {
  id: string;
  posId: string;
  storeId: string;
  openedBy: string;
  openedAt: string;
  openingCash: number;
  expectedCash: number;
  diff: number;
  closedBy?: string;
  closedAt?: string;
  closingCashDeclared?: number;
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
export class ShiftsService {
  constructor(private readonly repo: ShiftsRepository) {}

  async openShift(posId: string, storeId: string, openingCash: number, userId: string) {
    const existing = await this.repo.getCurrentShift(posId);
    if (existing) {
      throw new AppError("CONFLICT", "Shift already open for this POS", { posId });
    }
    const shift = await this.repo.createShift({ posId, storeId, openedBy: userId, openingCash });
    return shift;
  }

  async getCurrentShift(posId: string) {
    const shift = await this.repo.getCurrentShift(posId);
    if (!shift) {
      throw new AppError("NOT_FOUND", "Open shift not found", { posId });
    }
    return shift;
  }

  async getShift(id: string) {
    const shift = await this.repo.getShift(id);
    if (!shift) {
      throw new AppError("NOT_FOUND", "Shift not found", { id });
    }
    return shift;
  }

  async cashIn(id: string, amount: number, reason: string | undefined, userId: string) {
    await this.repo.addCashMove({ shiftId: id, type: "CASH_IN", amount, reason, createdBy: userId });
    const shift = await this.getShift(id);
    await this.updateExpected(shift);
    return this.getShift(id);
  }

  async cashOut(id: string, amount: number, reason: string | undefined, userId: string) {
    await this.repo.addCashMove({ shiftId: id, type: "CASH_OUT", amount, reason, createdBy: userId });
    const shift = await this.getShift(id);
    await this.updateExpected(shift);
    return this.getShift(id);
  }

  async closeShift(id: string, closingCashDeclared: number, userId: string) {
    const shift = await this.getShift(id);
    if (shift.status !== "OPEN") {
      throw new AppError("CONFLICT", "Shift already closed");
    }
    const expectedCash =
      shift.openingCash +
      shift.cashSalesTotal +
      shift.cashInTotal -
      shift.cashOutTotal -
      shift.refundsCashTotal;
    const diff = Number((closingCashDeclared - expectedCash).toFixed(2));
    await this.repo.closeShift({
      shiftId: id,
      closedBy: userId,
      closingCashDeclared,
      expectedCash,
      diff,
    });
    return this.getShift(id);
  }

  async addPayment(shiftId: string, method: "CASH" | "CARD" | "MIXED", amount: number, isMixed: boolean) {
    await this.repo.addPayment(shiftId, method, amount, isMixed);
    const shift = await this.getShift(shiftId);
    await this.updateExpected(shift);
    return this.getShift(shiftId);
  }

  async addRefund(shiftId: string, cashAmount: number, cardAmount: number) {
    await this.repo.addRefund(shiftId, cashAmount, cardAmount);
    const shift = await this.getShift(shiftId);
    await this.updateExpected(shift);
    return this.getShift(shiftId);
  }

  private async updateExpected(shift: Shift) {
    const expectedCash =
      shift.openingCash +
      shift.cashSalesTotal +
      shift.cashInTotal -
      shift.cashOutTotal -
      shift.refundsCashTotal;
    await this.repo.updateExpected(shift.id, expectedCash);
  }
}
