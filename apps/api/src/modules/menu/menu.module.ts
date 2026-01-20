import { Module } from "@nestjs/common";
import { DbModule } from "../db/db.module";
import { MenuController } from "./menu.controller";
import { MenuService } from "./menu.service";
import { MenuRepository } from "./menu.repository";

@Module({
  imports: [DbModule],
  controllers: [MenuController],
  providers: [MenuService, MenuRepository],
  exports: [MenuService],
})
export class MenuModule {}
