import { Body, Controller, Headers, Post, Req } from "@nestjs/common";
import { Request } from "express";
import { Roles } from "../../common/roles.decorator";
import { AppError } from "../../common/app-error";
import { IdempotencyService } from "../idempotency/idempotency.service";
import { CreatePaymentDto, MixedPaymentDto } from "./dto/payment.dto";
import { PaymentsService } from "./payments.service";

@Controller("payments")
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly idempotency: IdempotencyService
  ) {}

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA")
  @Post()
  async createPayment(
    @Body() dto: CreatePaymentDto,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Req() req: Request
  ) {
    if (!idempotencyKey) {
      throw new AppError("VALIDATION_ERROR", "Idempotency-Key header is required");
    }
    const scope = `${dto.orderId}:payments`;
    const existing = await this.idempotency.get(scope, idempotencyKey);
    if (existing) {
      return existing.responseBody;
    }
    const payment = await this.payments.createPayment(
      dto.orderId,
      dto.amount,
      dto.method,
      idempotencyKey,
      req.user?.id || "system"
    );
    const response = { payment };
    await this.idempotency.assertOrStore(scope, idempotencyKey, dto, 200, response);
    return response;
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA")
  @Post("mixed")
  async createMixedPayment(
    @Body() dto: MixedPaymentDto,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Req() req: Request
  ) {
    if (!idempotencyKey) {
      throw new AppError("VALIDATION_ERROR", "Idempotency-Key header is required");
    }
    const scope = `${dto.orderId}:payments:mixed`;
    const existing = await this.idempotency.get(scope, idempotencyKey);
    if (existing) {
      return existing.responseBody;
    }
    const payments = await this.payments.createMixed(
      dto.orderId,
      dto.parts,
      idempotencyKey,
      req.user?.id || "system"
    );
    const response = { payments };
    await this.idempotency.assertOrStore(scope, idempotencyKey, dto, 200, response);
    return response;
  }
}
