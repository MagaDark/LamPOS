import { IsBoolean, IsInt, IsOptional, IsString } from "class-validator";

export class CreateModifierGroupDto {
  @IsString()
  name!: string;

  @IsBoolean()
  @IsOptional()
  required?: boolean = false;

  @IsInt()
  @IsOptional()
  minSelect?: number = 0;

  @IsInt()
  @IsOptional()
  maxSelect?: number = 1;

  @IsBoolean()
  @IsOptional()
  multiSelect?: boolean = false;
}

export class UpdateModifierGroupDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsBoolean()
  @IsOptional()
  required?: boolean;

  @IsInt()
  @IsOptional()
  minSelect?: number;

  @IsInt()
  @IsOptional()
  maxSelect?: number;

  @IsBoolean()
  @IsOptional()
  multiSelect?: boolean;
}
