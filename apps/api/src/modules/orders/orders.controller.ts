import { Body, Controller, Get, Param, Patch, Post, Req, Headers } from "@nestjs/common";
import { Request } from "express";
import { Roles } from "../../common/roles.decorator";
import { RequirePin } from "../../common/pin.decorator";
import { OrdersService } from "./orders.service";
import { CreateOrderDto, UpdateOrderItemsDto } from "./dto/order.dto";
import { PaymentsService } from "../payments/payments.service";
import { RefundDto } from "../payments/dto/refund.dto";
import { IdempotencyService } from "../idempotency/idempotency.service";
import { AppError } from "../../common/app-error";

@Controller("orders")
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: PaymentsService,
    private readonly idempotency: IdempotencyService
  ) {}

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA")
  @Post()
  async createOrder(@Body() dto: CreateOrderDto) {
    return this.orders.createOrder(dto.posId, dto.storeId, dto.orderType, dto.orderSource, dto.items);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Get(":id")
  async getOrder(@Param("id") id: string) {
    return this.orders.getOrder(id);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA")
  @Patch(":id/items")
  async updateItems(@Param("id") id: string, @Body() dto: UpdateOrderItemsDto) {
    return this.orders.updateItems(id, dto.items, dto.pin);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA")
  @Post(":id/submit")
  async submit(@Param("id") id: string) {
    return this.orders.submitOrder(id);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA")
  @Post(":id/serve")
  async serve(@Param("id") id: string) {
    return this.orders.serveOrder(id);
  }

  @Roles("OWNER", "MANAGER")
  @Post(":id/refund")
  @RequirePin()
  async refund(
    @Param("id") id: string,
    @Body() dto: RefundDto,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Req() req: Request
  ) {
    if (!idempotencyKey) {
      throw new AppError("VALIDATION_ERROR", "Idempotency-Key header is required");
    }
    const scope = `${id}:refund`;
    const existing = await this.idempotency.get(scope, idempotencyKey);
    if (existing) {
      return existing.responseBody;
    }
    const payment = await this.payments.refundOrder(id, dto.reason, idempotencyKey, req.user?.id || "system");
    const response = { payment };
    await this.idempotency.assertOrStore(scope, idempotencyKey, dto, 200, response);
    return response;
  }
}
