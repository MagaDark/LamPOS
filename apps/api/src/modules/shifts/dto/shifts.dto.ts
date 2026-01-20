import { IsNumber, IsOptional, IsString } from "class-validator";

export class OpenShiftDto {
  @IsString()
  posId!: string;

  @IsString()
  storeId!: string;

  @IsNumber()
  openingCash!: number;
}

export class CashMoveDto {
  @IsNumber()
  amount!: number;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class CloseShiftDto {
  @IsNumber()
  closingCashDeclared!: number;

  @IsString()
  @IsOptional()
  pin?: string;
}
