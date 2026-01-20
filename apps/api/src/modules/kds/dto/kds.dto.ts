import { IsEnum } from "class-validator";

export enum KdsItemStatus {
  NEW = "NEW",
  COOKING = "COOKING",
  DONE = "DONE",
  CANCELLED = "CANCELLED",
}

export class UpdateKdsItemStatusDto {
  @IsEnum(KdsItemStatus)
  status!: KdsItemStatus;
}
