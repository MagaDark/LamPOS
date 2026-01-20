import { IsEnum, IsObject, IsOptional, IsString } from "class-validator";

export enum PrintJobType {
  RECEIPT = "RECEIPT",
  KITCHEN_TICKET = "KITCHEN_TICKET",
}

export class CreatePrintJobDto {
  @IsString()
  storeId!: string;

  @IsString()
  posId!: string;

  @IsString()
  @IsOptional()
  orderId?: string;

  @IsEnum(PrintJobType)
  type!: PrintJobType;

  @IsString()
  @IsOptional()
  station?: string;

  @IsString()
  @IsOptional()
  printGroup?: string;

  @IsString()
  @IsOptional()
  printerId?: string;

  @IsObject()
  payload!: Record<string, unknown>;
}

export enum PrintJobAckStatus {
  PRINTED = "PRINTED",
  FAILED = "FAILED",
}

export class AckPrintJobDto {
  @IsEnum(PrintJobAckStatus)
  status!: PrintJobAckStatus;

  @IsString()
  @IsOptional()
  error?: string;
}
