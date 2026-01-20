import { Module } from "@nestjs/common";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";
import { OrdersModule } from "../orders/orders.module";
import { ShiftsModule } from "../shifts/shifts.module";
import { PaymentsModule } from "../payments/payments.module";

@Module({
  imports: [OrdersModule, ShiftsModule, PaymentsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
