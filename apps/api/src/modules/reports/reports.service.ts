import { Injectable } from "@nestjs/common";
import { OrdersService } from "../orders/orders.service";
import { ShiftsService } from "../shifts/shifts.service";
import { PaymentsService } from "../payments/payments.service";

@Injectable()
export class ReportsService {
  constructor(
    private readonly orders: OrdersService,
    private readonly shifts: ShiftsService,
    private readonly payments: PaymentsService
  ) {}

  async shiftReport(shiftId: string) {
    const shift = await this.shifts.getShift(shiftId);
    const orders = (await this.orders.listOrders()).filter((order) => order.shiftId === shiftId);
    const checks = orders.length;
    const revenue = shift.cashSalesTotal + shift.cardSalesTotal;
    const avgCheck = checks > 0 ? Number((revenue / checks).toFixed(2)) : 0;

    const expectedCash =
      shift.openingCash + shift.cashSalesTotal + shift.cashInTotal - shift.cashOutTotal - shift.refundsCashTotal;
    const declared = shift.closingCashDeclared ?? 0;
    const diff = Number((declared - expectedCash).toFixed(2));

    return {
      shiftId,
      revenue,
      checks,
      avgCheck,
      payments: {
        cash: shift.cashSalesTotal,
        card: shift.cardSalesTotal,
        mixed: shift.mixedSalesTotal,
      },
      refunds: {
        cash: shift.refundsCashTotal,
        card: shift.refundsCardTotal,
      },
      cash: {
        opening: shift.openingCash,
        in: shift.cashInTotal,
        out: shift.cashOutTotal,
        expected: Number(expectedCash.toFixed(2)),
        declared,
        diff,
      },
    };
  }

  async dailyReport(date: string, storeId: string) {
    const orders = (await this.orders.listOrders()).filter(
      (order) => order.storeId === storeId && order.createdAt.startsWith(date)
    );
    const checks = orders.length;
    const revenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    const avgCheck = checks > 0 ? Number((revenue / checks).toFixed(2)) : 0;

    const payments = (await this.payments.listAllPayments()).filter((payment) => payment.createdAt.startsWith(date));
    const cash = payments.filter((p) => p.method === "CASH").reduce((sum, p) => sum + p.amount, 0);
    const card = payments.filter((p) => p.method === "CARD").reduce((sum, p) => sum + p.amount, 0);

    return {
      date,
      storeId,
      revenue: Number(revenue.toFixed(2)),
      checks,
      avgCheck,
      payments: {
        cash: Number(cash.toFixed(2)),
        card: Number(card.toFixed(2)),
      },
    };
  }
}
