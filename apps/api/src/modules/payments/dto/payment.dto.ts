import { IsEnum, IsNumber, IsString, ValidateNested, IsArray } from "class-validator";
import { Type } from "class-transformer";

export enum PaymentMethod {
  CASH = "CASH",
  CARD = "CARD",
  MIXED = "MIXED",
}

export class CreatePaymentDto {
  @IsString()
  orderId!: string;

  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsNumber()
  amount!: number;
}

export class MixedPaymentPartDto {
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsNumber()
  amount!: number;
}

export class MixedPaymentDto {
  @IsString()
  orderId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MixedPaymentPartDto)
  parts!: MixedPaymentPartDto[];
}
