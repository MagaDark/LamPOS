import { Body, Controller, Get, Param, Post, Query, Req } from "@nestjs/common";
import { Request } from "express";
import { Roles } from "../../common/roles.decorator";
import { AuthService } from "../auth/auth.service";
import { AppError } from "../../common/app-error";
import { ShiftsService } from "./shifts.service";
import { CashMoveDto, CloseShiftDto, OpenShiftDto } from "./dto/shifts.dto";

@Controller("shifts")
export class ShiftsController {
  constructor(
    private readonly shifts: ShiftsService,
    private readonly auth: AuthService
  ) {}

  @Roles("OWNER", "MANAGER", "CASHIER")
  @Post("open")
  async open(@Body() dto: OpenShiftDto, @Req() req: Request) {
    return this.shifts.openShift(dto.posId, dto.storeId, dto.openingCash, req.user?.id || "system");
  }

  @Roles("OWNER", "MANAGER", "CASHIER")
  @Post(":id/cash-in")
  async cashIn(@Param("id") id: string, @Body() dto: CashMoveDto, @Req() req: Request) {
    return this.shifts.cashIn(id, dto.amount, dto.reason, req.user?.id || "system");
  }

  @Roles("OWNER", "MANAGER", "CASHIER")
  @Post(":id/cash-out")
  async cashOut(@Param("id") id: string, @Body() dto: CashMoveDto, @Req() req: Request) {
    return this.shifts.cashOut(id, dto.amount, dto.reason, req.user?.id || "system");
  }

  @Roles("OWNER", "MANAGER", "CASHIER")
  @Post(":id/close")
  async close(@Param("id") id: string, @Body() dto: CloseShiftDto, @Req() req: Request) {
    const shift = await this.shifts.getShift(id);
    const isOwner = req.user?.role === "OWNER" || req.user?.role === "MANAGER";
    const isSameCashier = req.user?.role === "CASHIER" && shift.openedBy === req.user?.id;
    if (!isSameCashier) {
      if (!dto.pin) {
        throw new AppError("FORBIDDEN", "PIN required");
      }
      const manager = await this.auth.validateManagerPin(dto.pin);
      if (!manager && !isOwner) {
        throw new AppError("FORBIDDEN", "Invalid PIN");
      }
    }
    return this.shifts.closeShift(id, dto.closingCashDeclared, req.user?.id || "system");
  }

  @Roles("OWNER", "MANAGER", "CASHIER")
  @Get("current")
  async current(@Query("posId") posId: string) {
    return this.shifts.getCurrentShift(posId);
  }

  @Roles("OWNER", "MANAGER", "CASHIER")
  @Get(":id")
  async get(@Param("id") id: string) {
    return this.shifts.getShift(id);
  }
}
