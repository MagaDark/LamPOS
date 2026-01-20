import { Controller, Get, Param, Patch, Query, Body } from "@nestjs/common";
import { Roles } from "../../common/roles.decorator";
import { OrdersService } from "../orders/orders.service";
import { KdsService } from "./kds.service";
import { UpdateKdsItemStatusDto } from "./dto/kds.dto";

@Controller("kds")
export class KdsController {
  constructor(private readonly kds: KdsService, private readonly orders: OrdersService) {}

  @Roles("OWNER", "MANAGER", "KITCHEN")
  @Get("queue")
  async listQueue(@Query("station") station?: string, @Query("printGroup") printGroup?: string) {
    return { items: await this.kds.listQueue(station, printGroup) };
  }

  @Roles("OWNER", "MANAGER", "KITCHEN")
  @Patch("items/:id/status")
  async updateItemStatus(@Param("id") id: string, @Body() dto: UpdateKdsItemStatusDto) {
    await this.orders.setItemStatus(id, dto.status);
    const updated = await this.kds.getQueueItem(id);
    return updated || { status: "NOT_FOUND" };
  }
}
