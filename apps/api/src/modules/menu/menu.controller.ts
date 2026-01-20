import { Body, Controller, Get, Param, Patch, Post, Req, Res } from "@nestjs/common";
import { Request, Response } from "express";
import { Roles } from "../../common/roles.decorator";
import { MenuService } from "./menu.service";
import { CreateCategoryDto, UpdateCategoryDto } from "./dto/category.dto";
import { CreateProductDto, UpdateProductDto } from "./dto/product.dto";
import { CreateModifierGroupDto, UpdateModifierGroupDto } from "./dto/modifier-group.dto";
import { CreateModifierDto, UpdateModifierDto } from "./dto/modifier.dto";
import { AttachModifierGroupsDto } from "./dto/attach-groups.dto";

@Controller()
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Get("menu")
  async getMenu(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const version = await this.menu.getVersion();
    const etag = `W/"menu-${version}"`;
    res.setHeader("ETag", etag);

    const ifNoneMatch = req.headers["if-none-match"];
    if (ifNoneMatch === etag) {
      res.status(304);
      return;
    }

    const role = req.user?.role;
    const includeHidden = role === "OWNER" || role === "MANAGER";
    return this.menu.getMenu(includeHidden);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Get("categories")
  async listCategories(@Req() req: Request) {
    const role = req.user?.role;
    const includeHidden = role === "OWNER" || role === "MANAGER";
    return { items: await this.menu.listCategories(includeHidden) };
  }

  @Roles("OWNER", "MANAGER")
  @Post("categories")
  async createCategory(@Body() dto: CreateCategoryDto) {
    return this.menu.createCategory(dto);
  }

  @Roles("OWNER", "MANAGER")
  @Patch("categories/:id")
  async updateCategory(@Param("id") id: string, @Body() dto: UpdateCategoryDto) {
    return this.menu.updateCategory(id, dto);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Get("items")
  async listProducts(@Req() req: Request) {
    const role = req.user?.role;
    const includeHidden = role === "OWNER" || role === "MANAGER";
    return { items: await this.menu.listProducts(includeHidden) };
  }

  @Roles("OWNER", "MANAGER")
  @Post("items")
  async createProduct(@Body() dto: CreateProductDto) {
    return this.menu.createProduct(dto);
  }

  @Roles("OWNER", "MANAGER")
  @Patch("items/:id")
  async updateProduct(@Param("id") id: string, @Body() dto: UpdateProductDto) {
    return this.menu.updateProduct(id, dto);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Get("modifier-groups")
  async listModifierGroups() {
    return { items: await this.menu.listModifierGroups() };
  }

  @Roles("OWNER", "MANAGER")
  @Post("modifier-groups")
  async createModifierGroup(@Body() dto: CreateModifierGroupDto) {
    return this.menu.createModifierGroup(dto);
  }

  @Roles("OWNER", "MANAGER")
  @Patch("modifier-groups/:id")
  async updateModifierGroup(@Param("id") id: string, @Body() dto: UpdateModifierGroupDto) {
    return this.menu.updateModifierGroup(id, dto);
  }

  @Roles("OWNER", "MANAGER", "CASHIER", "BARISTA", "KITCHEN")
  @Get("modifiers")
  async listModifiers() {
    return { items: await this.menu.listModifiers() };
  }

  @Roles("OWNER", "MANAGER")
  @Post("modifiers")
  async createModifier(@Body() dto: CreateModifierDto) {
    return this.menu.createModifier(dto);
  }

  @Roles("OWNER", "MANAGER")
  @Patch("modifiers/:id")
  async updateModifier(@Param("id") id: string, @Body() dto: UpdateModifierDto) {
    return this.menu.updateModifier(id, dto);
  }

  @Roles("OWNER", "MANAGER")
  @Post("items/:id/modifier-groups")
  async attachModifierGroups(@Param("id") id: string, @Body() dto: AttachModifierGroupsDto) {
    return this.menu.attachModifierGroups(id, dto.groupIds || []);
  }
}
