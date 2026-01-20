import { Module, forwardRef } from "@nestjs/common";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { OrdersModule } from "../orders/orders.module";
import { IdempotencyModule } from "../idempotency/idempotency.module";
import { ShiftsModule } from "../shifts/shifts.module";
import { PrintModule } from "../print/print.module";
import { DbModule } from "../db/db.module";
import { PaymentsRepository } from "./payments.repository";

@Module({
  imports: [DbModule, forwardRef(() => OrdersModule), IdempotencyModule, ShiftsModule, PrintModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentsRepository],
  exports: [PaymentsService],
})
export class PaymentsModule {}
