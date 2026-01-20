import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString } from "class-validator";

export enum ProductType {
  ITEM = "ITEM",
  COMBO = "COMBO",
}

export class CreateProductDto {
  @IsString()
  name!: string;

  @IsString()
  @IsOptional()
  sku?: string;

  @IsString()
  categoryId!: string;

  @IsEnum(ProductType)
  type!: ProductType;

  @IsNumber()
  price!: number;

  @IsNumber()
  @IsOptional()
  vat?: number;

  @IsBoolean()
  @IsOptional()
  isHidden?: boolean = false;

  @IsString()
  @IsOptional()
  station?: string;

  @IsString()
  @IsOptional()
  printGroup?: string;
}

export class UpdateProductDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  sku?: string;

  @IsString()
  @IsOptional()
  categoryId?: string;

  @IsEnum(ProductType)
  @IsOptional()
  type?: ProductType;

  @IsNumber()
  @IsOptional()
  price?: number;

  @IsNumber()
  @IsOptional()
  vat?: number;

  @IsBoolean()
  @IsOptional()
  isHidden?: boolean;

  @IsString()
  @IsOptional()
  station?: string;

  @IsString()
  @IsOptional()
  printGroup?: string;
}

export type ProductWithGroups = {
  id: string;
  name: string;
  sku?: string;
  categoryId: string;
  type: ProductType;
  price: number;
  vat?: number;
  isHidden: boolean;
  station?: string;
  printGroup?: string;
  modifierGroupIds: string[];
};
