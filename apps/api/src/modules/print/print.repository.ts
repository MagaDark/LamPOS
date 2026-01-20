import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import { PrintJobStatus, PrintJob } from "./print.service";

@Injectable()
export class PrintRepository {
  constructor(private readonly db: DbService) {}

  async createJob(data: {
    storeId: string;
    posId: string;
    orderId?: string;
    type: string;
    station?: string;
    printGroup?: string;
    printerId?: string;
    payload: Record<string, unknown>;
    status: PrintJobStatus;
    idempotencyKey: string;
    idempotencyScope: string;
    maxAttempts: number;
  }) {
    const result = await this.db.query(
      `INSERT INTO print_jobs
        (store_id, pos_id, order_id, type, station, print_group, printer_id, payload, status,
         attempts, max_attempts, idempotency_key, idempotency_scope)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$10,$11,$12)
       RETURNING id, store_id AS "storeId", pos_id AS "posId", order_id AS "orderId",
                 type, station, print_group AS "printGroup", printer_id AS "printerId",
                 payload, status, attempts, max_attempts AS "maxAttempts",
                 next_retry_at AS "nextRetryAt", last_error AS "lastError",
                 idempotency_key AS "idempotencyKey", idempotency_scope AS "idempotencyScope",
                 locked_at AS "lockedAt", locked_by AS "lockedBy",
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      [
        data.storeId,
        data.posId,
        data.orderId ?? null,
        data.type,
        data.station ?? null,
        data.printGroup ?? null,
        data.printerId ?? null,
        JSON.stringify(data.payload),
        data.status,
        data.maxAttempts,
        data.idempotencyKey,
        data.idempotencyScope,
      ]
    );
    return result.rows[0] as PrintJob;
  }

  async listJobs(status?: PrintJobStatus, posId?: string) {
    const conditions: string[] = [];
    const params: any[] = [];
    if (status) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }
    if (posId) {
      params.push(posId);
      conditions.push(`pos_id = $${params.length}`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await this.db.query(
      `SELECT id, store_id AS "storeId", pos_id AS "posId", order_id AS "orderId",
              type, station, print_group AS "printGroup", printer_id AS "printerId",
              payload, status, attempts, max_attempts AS "maxAttempts",
              next_retry_at AS "nextRetryAt", last_error AS "lastError",
              idempotency_key AS "idempotencyKey", idempotency_scope AS "idempotencyScope",
              locked_at AS "lockedAt", locked_by AS "lockedBy",
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM print_jobs ${where} ORDER BY created_at`,
      params
    );
    return result.rows as PrintJob[];
  }

  async getJob(id: string) {
    const result = await this.db.query(
      `SELECT id, store_id AS "storeId", pos_id AS "posId", order_id AS "orderId",
              type, station, print_group AS "printGroup", printer_id AS "printerId",
              payload, status, attempts, max_attempts AS "maxAttempts",
              next_retry_at AS "nextRetryAt", last_error AS "lastError",
              idempotency_key AS "idempotencyKey", idempotency_scope AS "idempotencyScope",
              locked_at AS "lockedAt", locked_by AS "lockedBy",
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM print_jobs WHERE id = $1`,
      [id]
    );
    return result.rows[0] as PrintJob | undefined;
  }

  async claimJobs(posId: string, limit: number, lockedBy: string) {
    return this.db.transaction(async (client) => {
      const result = await client.query(
        `UPDATE print_jobs
         SET status = 'SENT', locked_at = now(), locked_by = $3, updated_at = now()
         WHERE id IN (
           SELECT id FROM print_jobs
           WHERE status = 'QUEUED' AND pos_id = $1 AND (locked_at IS NULL)
           ORDER BY created_at
           LIMIT $2
           FOR UPDATE SKIP LOCKED
         )
         RETURNING id, store_id AS "storeId", pos_id AS "posId", order_id AS "orderId",
                   type, station, print_group AS "printGroup", printer_id AS "printerId",
                   payload, status, attempts, max_attempts AS "maxAttempts",
                   next_retry_at AS "nextRetryAt", last_error AS "lastError",
                   idempotency_key AS "idempotencyKey", idempotency_scope AS "idempotencyScope",
                   locked_at AS "lockedAt", locked_by AS "lockedBy",
                   created_at AS "createdAt", updated_at AS "updatedAt"`,
        [posId, limit, lockedBy]
      );
      return result.rows as PrintJob[];
    });
  }

  async ackJob(id: string, status: "PRINTED" | "FAILED", lastError?: string, nextRetryAt?: string) {
    const attemptsDelta = status === "FAILED" ? 1 : 0;
    const result = await this.db.query(
      `UPDATE print_jobs
       SET status = $1,
           attempts = attempts + $2,
           last_error = $3,
           next_retry_at = $4,
           locked_at = NULL,
           locked_by = NULL,
           updated_at = now()
       WHERE id = $5
       RETURNING id, store_id AS "storeId", pos_id AS "posId", order_id AS "orderId",
                 type, station, print_group AS "printGroup", printer_id AS "printerId",
                 payload, status, attempts, max_attempts AS "maxAttempts",
                 next_retry_at AS "nextRetryAt", last_error AS "lastError",
                 idempotency_key AS "idempotencyKey", idempotency_scope AS "idempotencyScope",
                 locked_at AS "lockedAt", locked_by AS "lockedBy",
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      [status, attemptsDelta, lastError ?? null, nextRetryAt ?? null, id]
    );
    return result.rows[0] as PrintJob | undefined;
  }

  async requeueFailed(nowIso: string) {
    await this.db.query(
      `UPDATE print_jobs
       SET status = 'QUEUED', locked_at = NULL, locked_by = NULL, updated_at = now()
       WHERE status = 'FAILED'
         AND next_retry_at IS NOT NULL
         AND next_retry_at <= $1
         AND attempts < max_attempts`,
      [nowIso]
    );
  }

  async requeueStuck(lockTimeoutMinutes: number) {
    await this.db.query(
      `UPDATE print_jobs
       SET status = 'QUEUED', locked_at = NULL, locked_by = NULL, updated_at = now()
       WHERE status = 'SENT'
         AND locked_at IS NOT NULL
         AND locked_at < now() - ($1 || ' minutes')::interval`,
      [lockTimeoutMinutes.toString()]
    );
  }
}
