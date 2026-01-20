import { Module, forwardRef } from "@nestjs/common";
import { KdsController } from "./kds.controller";
import { KdsService } from "./kds.service";
import { OrdersModule } from "../orders/orders.module";
import { DbModule } from "../db/db.module";

@Module({
  imports: [DbModule, forwardRef(() => OrdersModule)],
  controllers: [KdsController],
  providers: [KdsService],
  exports: [KdsService],
})
export class KdsModule {}
