import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import { Order } from "../orders/orders.service";

export type KdsTicketItem = {
  id: string;
  orderId: string;
  itemId: string;
  name: string;
  status: "NEW" | "COOKING" | "DONE" | "CANCELLED";
  station?: string;
  printGroup?: string;
};

@Injectable()
export class KdsService {
  constructor(private readonly db: DbService) {}

  enqueue(order: Order) {
    return order;
  }

  async listQueue(station?: string, printGroup?: string) {
    const conditions = [
      "o.status IN ('SUBMITTED','IN_PROGRESS','READY')",
      "oi.status IN ('NEW','COOKING','DONE')",
    ];
    const params: any[] = [];
    if (station) {
      params.push(station);
      conditions.push(`oi.station = $${params.length}`);
    }
    if (printGroup) {
      params.push(printGroup);
      conditions.push(`oi.print_group = $${params.length}`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await this.db.query(
      `SELECT oi.id, o.id AS "orderId", oi.id AS "itemId", oi.name, oi.status, oi.station, oi.print_group AS "printGroup"
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       ${where}
       ORDER BY o.created_at, oi.created_at`,
      params
    );
    return result.rows;
  }

  async getQueueItem(itemId: string): Promise<KdsTicketItem | null> {
    const result = await this.db.query(
      `SELECT oi.id, o.id AS "orderId", oi.id AS "itemId", oi.name, oi.status, oi.station, oi.print_group AS "printGroup"
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.id = $1`,
      [itemId]
    );
    return result.rows[0] || null;
  }
}
