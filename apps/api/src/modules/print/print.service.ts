import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/app-error";
import { IdempotencyService } from "../idempotency/idempotency.service";
import { CreatePrintJobDto, PrintJobType } from "./dto/print.dto";
import { PrintRepository } from "./print.repository";

export type PrintJobStatus = "QUEUED" | "SENT" | "PRINTED" | "FAILED" | "CANCELLED";

export type PrintJob = {
  id: string;
  storeId: string;
  posId: string;
  orderId?: string;
  type: PrintJobType;
  station?: string;
  printGroup?: string;
  printerId?: string;
  payload: Record<string, unknown>;
  status: PrintJobStatus;
  attempts: number;
  maxAttempts?: number;
  nextRetryAt?: string;
  lastError?: string;
  idempotencyKey: string;
  idempotencyScope?: string;
  lockedAt?: string;
  lockedBy?: string;
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class PrintService {
  private readonly maxAttempts = 5;
  private readonly retryBaseSeconds = 10;
  private readonly lockTimeoutMinutes = 5;

  constructor(
    private readonly idempotency: IdempotencyService,
    private readonly repo: PrintRepository
  ) {}

  async createJob(dto: CreatePrintJobDto, idempotencyKey: string) {
    const scope = `${dto.orderId || dto.posId}:print:${dto.type}`;
    const existing = await this.idempotency.get(scope, idempotencyKey);
    if (existing) {
      return existing.responseBody as PrintJob;
    }
    const job = await this.createJobInternal(dto, idempotencyKey);
    await this.idempotency.assertOrStore(scope, idempotencyKey, dto, 200, job);
    return job;
  }

  async createJobInternal(dto: CreatePrintJobDto, idempotencyKey: string) {
    return this.repo.createJob({
      storeId: dto.storeId,
      posId: dto.posId,
      orderId: dto.orderId,
      type: dto.type,
      station: dto.station,
      printGroup: dto.printGroup,
      printerId: dto.printerId,
      payload: dto.payload,
      status: "QUEUED",
      idempotencyKey,
      idempotencyScope: `${dto.orderId || dto.posId}:print:${dto.type}`,
      maxAttempts: this.maxAttempts,
    });
  }

  async listQueue(status?: PrintJobStatus, posId?: string, agentId?: string, limit = 10) {
    const now = new Date().toISOString();
    await this.repo.requeueFailed(now);
    await this.repo.requeueStuck(this.lockTimeoutMinutes);
    if (status === "QUEUED" && posId) {
      return this.repo.claimJobs(posId, limit, agentId || "agent");
    }
    return this.repo.listJobs(status, posId);
  }

  async getJob(id: string) {
    const job = await this.repo.getJob(id);
    if (!job) {
      throw new AppError("NOT_FOUND", "Print job not found");
    }
    return job;
  }

  async ackJob(id: string, status: "PRINTED" | "FAILED", error?: string) {
    const nextRetryAt = status === "FAILED" ? this.nextRetryAt(id) : undefined;
    const job = await this.repo.ackJob(id, status, status === "FAILED" ? error || "unknown" : undefined, nextRetryAt);
    if (!job) {
      throw new AppError("NOT_FOUND", "Print job not found");
    }
    return job;
  }

  private nextRetryAt(seed: string) {
    const now = new Date();
    const delay = this.retryBaseSeconds;
    const jitter = (seed.charCodeAt(0) % 5);
    now.setSeconds(now.getSeconds() + delay + jitter);
    return now.toISOString();
  }
}
