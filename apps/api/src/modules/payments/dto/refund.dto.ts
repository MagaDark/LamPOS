import { IsString } from "class-validator";

export class RefundDto {
  @IsString()
  reason!: string;

  @IsString()
  pin!: string;
}
