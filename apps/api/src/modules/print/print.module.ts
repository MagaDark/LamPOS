import { Module } from "@nestjs/common";
import { PrintController } from "./print.controller";
import { PrintService } from "./print.service";
import { IdempotencyModule } from "../idempotency/idempotency.module";
import { DbModule } from "../db/db.module";
import { PrintRepository } from "./print.repository";

@Module({
  imports: [IdempotencyModule, DbModule],
  controllers: [PrintController],
  providers: [PrintService, PrintRepository],
  exports: [PrintService],
})
export class PrintModule {}
