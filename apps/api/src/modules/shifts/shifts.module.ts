import { Module } from "@nestjs/common";
import { ShiftsController } from "./shifts.controller";
import { ShiftsService } from "./shifts.service";
import { AuthModule } from "../auth/auth.module";
import { ShiftsRepository } from "./shifts.repository";
import { DbModule } from "../db/db.module";

@Module({
  imports: [AuthModule, DbModule],
  controllers: [ShiftsController],
  providers: [ShiftsService, ShiftsRepository],
  exports: [ShiftsService],
})
export class ShiftsModule {}
