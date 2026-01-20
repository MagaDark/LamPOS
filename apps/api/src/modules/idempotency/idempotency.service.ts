import { Injectable } from "@nestjs/common";
import { createHash } from "crypto";
import { RedisService } from "../redis/redis.service";
import { AppError } from "../../common/app-error";

export type IdempotencyRecord = {
  statusCode: number;
  responseBody: unknown;
  payloadHash: string;
  createdAt: string;
};

@Injectable()
export class IdempotencyService {
  private readonly ttlSeconds = 60 * 60 * 48;

  constructor(private readonly redis: RedisService) {}

  async get(scope: string, key: string): Promise<IdempotencyRecord | null> {
    const raw = await this.redis.getClient().get(this.buildKey(scope, key));
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as IdempotencyRecord;
  }

  async assertOrStore(scope: string, key: string, payload: unknown, statusCode: number, responseBody: unknown) {
    const payloadHash = this.hashPayload(payload);
    const redisKey = this.buildKey(scope, key);
    const existing = await this.get(scope, key);
    if (existing) {
      if (existing.payloadHash !== payloadHash) {
        throw new AppError("CONFLICT", "Idempotency key reused with different payload");
      }
      return existing;
    }

    const record: IdempotencyRecord = {
      statusCode,
      responseBody,
      payloadHash,
      createdAt: new Date().toISOString(),
    };
    await this.redis.getClient().set(redisKey, JSON.stringify(record), "EX", this.ttlSeconds);
    return record;
  }

  private buildKey(scope: string, key: string) {
    return `idem:${scope}:${key}`;
  }

  private hashPayload(payload: unknown) {
    return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  }
}
