import { IsArray } from "class-validator";

export class AttachModifierGroupsDto {
  @IsArray()
  groupIds!: string[];
}
