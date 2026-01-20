import { Body, Controller, Get, Headers, Param, Post, Query } from "@nestjs/common";
import { Roles } from "../../common/roles.decorator";
import { AppError } from "../../common/app-error";
import { PrintService } from "./print.service";
import { AckPrintJobDto, CreatePrintJobDto } from "./dto/print.dto";

@Controller("print/jobs")
export class PrintController {
  constructor(private readonly print: PrintService) {}

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Post()
  async create(@Body() dto: CreatePrintJobDto, @Headers("idempotency-key") idempotencyKey?: string) {
    if (!idempotencyKey) {
      throw new AppError("VALIDATION_ERROR", "Idempotency-Key header is required");
    }
    return this.print.createJob(dto, idempotencyKey);
  }

  @Roles("OWNER", "MANAGER", "KITCHEN")
  @Get()
  async list(
    @Query("status") status?: string,
    @Query("posId") posId?: string,
    @Query("limit") limit?: string,
    @Headers("x-agent-id") agentId?: string
  ) {
    const parsedLimit = limit ? Number(limit) : undefined;
    return { items: await this.print.listQueue(status as any, posId, agentId, parsedLimit) };
  }

  @Roles("OWNER", "MANAGER", "KITCHEN")
  @Get(":id")
  async get(@Param("id") id: string) {
    return this.print.getJob(id);
  }

  @Roles("OWNER", "MANAGER", "KITCHEN")
  @Post(":id/ack")
  async ack(@Param("id") id: string, @Body() dto: AckPrintJobDto) {
    return this.print.ackJob(id, dto.status, dto.error);
  }
}
