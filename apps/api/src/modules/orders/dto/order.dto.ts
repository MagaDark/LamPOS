import { IsArray, IsEnum, IsOptional, IsString, ValidateNested, IsNumber, Min } from "class-validator";
import { Type } from "class-transformer";

export enum OrderType {
  DINE_IN = "DINE_IN",
  TAKEAWAY = "TAKEAWAY",
  PICKUP = "PICKUP",
  DELIVERY = "DELIVERY",
}

export enum OrderSource {
  POS = "POS",
  WAITER = "WAITER",
  ADMIN = "ADMIN",
  API = "API",
}

export class OrderItemInputDto {
  @IsString()
  productId!: string;

  @IsNumber()
  @Min(1)
  qty!: number;

  @IsArray()
  @IsOptional()
  modifiers?: string[] = [];

  @IsString()
  @IsOptional()
  comment?: string;
}

export class CreateOrderDto {
  @IsString()
  posId!: string;

  @IsString()
  storeId!: string;

  @IsEnum(OrderType)
  orderType!: OrderType;

  @IsEnum(OrderSource)
  orderSource!: OrderSource;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items!: OrderItemInputDto[];
}

export class UpdateOrderItemsDto {
  @IsString()
  @IsOptional()
  pin?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemInputDto)
  items!: OrderItemInputDto[];
}
