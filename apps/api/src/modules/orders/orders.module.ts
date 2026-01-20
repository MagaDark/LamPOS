import { Module, forwardRef } from "@nestjs/common";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { OrdersRepository } from "./orders.repository";
import { MenuModule } from "../menu/menu.module";
import { KdsModule } from "../kds/kds.module";
import { AuthModule } from "../auth/auth.module";
import { PaymentsModule } from "../payments/payments.module";
import { IdempotencyModule } from "../idempotency/idempotency.module";
import { ShiftsModule } from "../shifts/shifts.module";
import { PrintModule } from "../print/print.module";
import { DbModule } from "../db/db.module";

@Module({
  imports: [
    DbModule,
    MenuModule,
    forwardRef(() => KdsModule),
    forwardRef(() => PaymentsModule),
    AuthModule,
    IdempotencyModule,
    ShiftsModule,
    PrintModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersRepository],
  exports: [OrdersService],
})
export class OrdersModule {}
