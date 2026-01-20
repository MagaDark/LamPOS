import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import { CreateCategoryDto, UpdateCategoryDto } from "./dto/category.dto";
import { CreateProductDto, UpdateProductDto } from "./dto/product.dto";
import { CreateModifierGroupDto, UpdateModifierGroupDto } from "./dto/modifier-group.dto";
import { CreateModifierDto, UpdateModifierDto } from "./dto/modifier.dto";
import { AppError } from "../../common/app-error";

@Injectable()
export class MenuRepository {
  constructor(private readonly db: DbService) {}

  async getMenuVersion() {
    await this.db.query(
      "INSERT INTO menu_meta (key, version) VALUES ('global', 1) ON CONFLICT (key) DO NOTHING"
    );
    const result = await this.db.query("SELECT version FROM menu_meta WHERE key = 'global'");
    return Number(result.rows[0]?.version ?? 1);
  }

  async bumpMenuVersion() {
    const result = await this.db.query(
      "INSERT INTO menu_meta (key, version) VALUES ('global', 1) ON CONFLICT (key) DO UPDATE SET version = menu_meta.version + 1, updated_at = now() RETURNING version"
    );
    return Number(result.rows[0]?.version ?? 1);
  }

  async listCategories(includeHidden: boolean) {
    const query = includeHidden
      ? "SELECT id, name, sort_order AS \"sortOrder\", is_hidden AS \"isHidden\" FROM categories ORDER BY sort_order"
      : "SELECT id, name, sort_order AS \"sortOrder\", is_hidden AS \"isHidden\" FROM categories WHERE is_hidden = false ORDER BY sort_order";
    const result = await this.db.query(query);
    return result.rows;
  }

  async getCategoryById(id: string) {
    const result = await this.db.query(
      "SELECT id, name, sort_order AS \"sortOrder\", is_hidden AS \"isHidden\" FROM categories WHERE id = $1",
      [id]
    );
    return result.rows[0] || null;
  }

  async createCategory(dto: CreateCategoryDto) {
    const result = await this.db.query(
      "INSERT INTO categories (name, sort_order, is_hidden) VALUES ($1, $2, $3) RETURNING id, name, sort_order AS \"sortOrder\", is_hidden AS \"isHidden\"",
      [dto.name, dto.sortOrder ?? 0, dto.isHidden ?? false]
    );
    return result.rows[0];
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const result = await this.db.query(
      "UPDATE categories SET name = COALESCE($1, name), sort_order = COALESCE($2, sort_order), is_hidden = COALESCE($3, is_hidden) WHERE id = $4 RETURNING id, name, sort_order AS \"sortOrder\", is_hidden AS \"isHidden\"",
      [dto.name ?? null, dto.sortOrder ?? null, dto.isHidden ?? null, id]
    );
    if (result.rows.length === 0) {
      throw new AppError("NOT_FOUND", "Category not found");
    }
    return result.rows[0];
  }

  async listProducts(includeHidden: boolean) {
    const query = includeHidden
      ? "SELECT id, category_id AS \"categoryId\", sku, name, price, active, type, vat, is_hidden AS \"isHidden\", station, print_group AS \"printGroup\" FROM items"
      : "SELECT id, category_id AS \"categoryId\", sku, name, price, active, type, vat, is_hidden AS \"isHidden\", station, print_group AS \"printGroup\" FROM items WHERE is_hidden = false";
    const result = await this.db.query(query);
    return result.rows;
  }

  async createProduct(dto: CreateProductDto) {
    const result = await this.db.query(
      "INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group) VALUES ($1, $2, $3, $4, true, $5, $6, $7, $8, $9) RETURNING id, category_id AS \"categoryId\", sku, name, price, active, type, vat, is_hidden AS \"isHidden\", station, print_group AS \"printGroup\"",
      [dto.categoryId, dto.sku ?? null, dto.name, dto.price, dto.type, dto.vat ?? null, dto.isHidden ?? false, dto.station ?? null, dto.printGroup ?? null]
    );
    return result.rows[0];
  }

  async updateProduct(id: string, dto: UpdateProductDto) {
    const result = await this.db.query(
      "UPDATE items SET name = COALESCE($1, name), sku = COALESCE($2, sku), category_id = COALESCE($3, category_id), type = COALESCE($4, type), price = COALESCE($5, price), vat = COALESCE($6, vat), is_hidden = COALESCE($7, is_hidden), station = COALESCE($8, station), print_group = COALESCE($9, print_group) WHERE id = $10 RETURNING id, category_id AS \"categoryId\", sku, name, price, active, type, vat, is_hidden AS \"isHidden\", station, print_group AS \"printGroup\"",
      [
        dto.name ?? null,
        dto.sku ?? null,
        dto.categoryId ?? null,
        dto.type ?? null,
        dto.price ?? null,
        dto.vat ?? null,
        dto.isHidden ?? null,
        dto.station ?? null,
        dto.printGroup ?? null,
        id,
      ]
    );
    if (result.rows.length === 0) {
      throw new AppError("NOT_FOUND", "Product not found");
    }
    return result.rows[0];
  }

  async listModifierGroups() {
    const result = await this.db.query(
      "SELECT id, name, required, min_select AS \"minSelect\", max_select AS \"maxSelect\", multi_select AS \"multiSelect\" FROM modifier_groups"
    );
    return result.rows;
  }

  async getModifierGroup(id: string) {
    const result = await this.db.query(
      "SELECT id, name, required, min_select AS \"minSelect\", max_select AS \"maxSelect\", multi_select AS \"multiSelect\" FROM modifier_groups WHERE id = $1",
      [id]
    );
    if (result.rows.length === 0) {
      throw new AppError("NOT_FOUND", "Modifier group not found");
    }
    return result.rows[0];
  }

  async getModifierGroupsByIds(ids: string[]) {
    if (ids.length === 0) return [];
    const result = await this.db.query(
      "SELECT id, name, required, min_select AS \"minSelect\", max_select AS \"maxSelect\", multi_select AS \"multiSelect\" FROM modifier_groups WHERE id = ANY($1)",
      [ids]
    );
    return result.rows;
  }

  async createModifierGroup(dto: CreateModifierGroupDto) {
    const result = await this.db.query(
      "INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select) VALUES ((SELECT id FROM locations LIMIT 1), $1, $2, $3, $4, $5) RETURNING id, name, required, min_select AS \"minSelect\", max_select AS \"maxSelect\", multi_select AS \"multiSelect\"",
      [dto.name, dto.required ?? false, dto.minSelect ?? 0, dto.maxSelect ?? 1, dto.multiSelect ?? false]
    );
    return result.rows[0];
  }

  async updateModifierGroup(id: string, dto: UpdateModifierGroupDto) {
    const result = await this.db.query(
      "UPDATE modifier_groups SET name = COALESCE($1, name), required = COALESCE($2, required), min_select = COALESCE($3, min_select), max_select = COALESCE($4, max_select), multi_select = COALESCE($5, multi_select) WHERE id = $6 RETURNING id, name, required, min_select AS \"minSelect\", max_select AS \"maxSelect\", multi_select AS \"multiSelect\"",
      [dto.name ?? null, dto.required ?? null, dto.minSelect ?? null, dto.maxSelect ?? null, dto.multiSelect ?? null, id]
    );
    if (result.rows.length === 0) {
      throw new AppError("NOT_FOUND", "Modifier group not found");
    }
    return result.rows[0];
  }

  async listModifiers() {
    const result = await this.db.query(
      "SELECT id, group_id AS \"groupId\", name, price_delta AS \"priceDelta\", is_default AS \"isDefault\" FROM modifiers"
    );
    return result.rows;
  }

  async createModifier(dto: CreateModifierDto) {
    const result = await this.db.query(
      "INSERT INTO modifiers (group_id, name, price_delta, is_default) VALUES ($1, $2, $3, $4) RETURNING id, group_id AS \"groupId\", name, price_delta AS \"priceDelta\", is_default AS \"isDefault\"",
      [dto.groupId, dto.name, dto.priceDelta ?? 0, dto.isDefault ?? false]
    );
    return result.rows[0];
  }

  async updateModifier(id: string, dto: UpdateModifierDto) {
    const result = await this.db.query(
      "UPDATE modifiers SET group_id = COALESCE($1, group_id), name = COALESCE($2, name), price_delta = COALESCE($3, price_delta), is_default = COALESCE($4, is_default) WHERE id = $5 RETURNING id, group_id AS \"groupId\", name, price_delta AS \"priceDelta\", is_default AS \"isDefault\"",
      [dto.groupId ?? null, dto.name ?? null, dto.priceDelta ?? null, dto.isDefault ?? null, id]
    );
    if (result.rows.length === 0) {
      throw new AppError("NOT_FOUND", "Modifier not found");
    }
    return result.rows[0];
  }

  async listProductModifierGroups() {
    const result = await this.db.query(
      "SELECT product_id AS \"productId\", group_id AS \"groupId\" FROM product_modifier_groups"
    );
    return result.rows;
  }

  async getProductById(id: string) {
    const result = await this.db.query(
      "SELECT id, category_id AS \"categoryId\", sku, name, price, active, type, vat, is_hidden AS \"isHidden\", station, print_group AS \"printGroup\" FROM items WHERE id = $1",
      [id]
    );
    return result.rows[0] || null;
  }

  async getModifierGroupsByProduct(productId: string) {
    const result = await this.db.query(
      "SELECT g.id, g.name, g.required, g.min_select AS \"minSelect\", g.max_select AS \"maxSelect\", g.multi_select AS \"multiSelect\" FROM modifier_groups g JOIN product_modifier_groups pmg ON pmg.group_id = g.id WHERE pmg.product_id = $1",
      [productId]
    );
    return result.rows;
  }

  async getModifiersByIds(ids: string[]) {
    if (ids.length === 0) return [];
    const result = await this.db.query(
      "SELECT id, group_id AS \"groupId\", name, price_delta AS \"priceDelta\", is_default AS \"isDefault\" FROM modifiers WHERE id = ANY($1)",
      [ids]
    );
    return result.rows;
  }

  async attachModifierGroups(productId: string, groupIds: string[]) {
    await this.db.transaction(async (client) => {
      await client.query("DELETE FROM product_modifier_groups WHERE product_id = $1", [productId]);
      for (const groupId of groupIds) {
        await client.query(
          "INSERT INTO product_modifier_groups (product_id, group_id) VALUES ($1, $2)",
          [productId, groupId]
        );
      }
    });
  }
}
