import { IsBoolean, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateModifierDto {
  @IsString()
  groupId!: string;

  @IsString()
  name!: string;

  @IsNumber()
  @IsOptional()
  priceDelta?: number = 0;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean = false;
}

export class UpdateModifierDto {
  @IsString()
  @IsOptional()
  groupId?: string;

  @IsString()
  @IsOptional()
  name?: string;

  @IsNumber()
  @IsOptional()
  priceDelta?: number;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;
}
