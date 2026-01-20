import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/app-error";
import { MenuRepository } from "./menu.repository";
import { CreateCategoryDto, UpdateCategoryDto } from "./dto/category.dto";
import { CreateProductDto, ProductType, UpdateProductDto, ProductWithGroups } from "./dto/product.dto";
import { CreateModifierGroupDto, UpdateModifierGroupDto } from "./dto/modifier-group.dto";
import { CreateModifierDto, UpdateModifierDto } from "./dto/modifier.dto";

export type Category = {
  id: string;
  name: string;
  sortOrder: number;
  isHidden: boolean;
};

export type Product = {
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
  modifierGroupIds?: string[];
};

export type ModifierGroup = {
  id: string;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  multiSelect: boolean;
};

export type Modifier = {
  id: string;
  groupId: string;
  name: string;
  priceDelta: number;
  isDefault: boolean;
};

@Injectable()
export class MenuService {
  constructor(private readonly repo: MenuRepository) {}

  async getVersion() {
    return this.repo.getMenuVersion();
  }

  async getMenu(includeHidden: boolean) {
    const version = await this.repo.getMenuVersion();
    const [categories, products, modifierGroups, modifiers] = await Promise.all([
      this.repo.listCategories(includeHidden),
      this.repo.listProducts(includeHidden),
      this.repo.listModifierGroups(),
      this.repo.listModifiers(),
    ]);
    const productGroups = await this.repo.listProductModifierGroups();
    const groupMap = new Map<string, string[]>();
    productGroups.forEach((link) => {
      const list = groupMap.get(link.productId) || [];
      list.push(link.groupId);
      groupMap.set(link.productId, list);
    });
    const productsWithGroups = products.map((product) => ({
      ...product,
      modifierGroupIds: groupMap.get(product.id) || [],
    })) as ProductWithGroups[];

    return {
      version,
      categories,
      products: productsWithGroups,
      modifierGroups,
      modifiers,
    };
  }

  async listCategories(includeHidden: boolean) {
    return this.repo.listCategories(includeHidden);
  }

  async createCategory(dto: CreateCategoryDto) {
    const category = await this.repo.createCategory(dto);
    await this.bumpVersion();
    return category;
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const category = await this.repo.updateCategory(id, dto);
    await this.bumpVersion();
    return category;
  }

  async listProducts(includeHidden: boolean) {
    return this.repo.listProducts(includeHidden);
  }

  async getProductById(id: string) {
    const product = await this.repo.getProductById(id);
    if (!product) {
      throw new AppError("NOT_FOUND", "Product not found");
    }
    return product;
  }

  async createProduct(dto: CreateProductDto) {
    const category = await this.repo.getCategoryById(dto.categoryId);
    if (!category) {
      throw new AppError("VALIDATION_ERROR", "Category not found", { categoryId: dto.categoryId });
    }
    const product = await this.repo.createProduct(dto);
    await this.bumpVersion();
    return product;
  }

  async updateProduct(id: string, dto: UpdateProductDto) {
    if (dto.categoryId) {
      const category = await this.repo.getCategoryById(dto.categoryId);
      if (!category) {
        throw new AppError("VALIDATION_ERROR", "Category not found", { categoryId: dto.categoryId });
      }
    }
    const product = await this.repo.updateProduct(id, dto);
    await this.bumpVersion();
    return product;
  }

  async listModifierGroups() {
    return this.repo.listModifierGroups();
  }

  async createModifierGroup(dto: CreateModifierGroupDto) {
    const normalized = this.normalizeGroup(dto);
    const group = await this.repo.createModifierGroup(normalized);
    await this.bumpVersion();
    return group;
  }

  async updateModifierGroup(id: string, dto: UpdateModifierGroupDto) {
    const current = await this.repo.getModifierGroup(id);
    const normalized = this.normalizeGroup({
      name: dto.name ?? current.name,
      required: dto.required ?? current.required,
      minSelect: dto.minSelect ?? current.minSelect,
      maxSelect: dto.maxSelect ?? current.maxSelect,
      multiSelect: dto.multiSelect ?? current.multiSelect,
    });
    const group = await this.repo.updateModifierGroup(id, normalized);
    await this.bumpVersion();
    return group;
  }

  async listModifiers() {
    return this.repo.listModifiers();
  }

  async getModifiersByIds(ids: string[]) {
    return this.repo.getModifiersByIds(ids);
  }

  async createModifier(dto: CreateModifierDto) {
    await this.repo.getModifierGroup(dto.groupId);
    const modifier = await this.repo.createModifier(dto);
    await this.bumpVersion();
    return modifier;
  }

  async updateModifier(id: string, dto: UpdateModifierDto) {
    if (dto.groupId) {
      await this.repo.getModifierGroup(dto.groupId);
    }
    const modifier = await this.repo.updateModifier(id, dto);
    await this.bumpVersion();
    return modifier;
  }

  async attachModifierGroups(productId: string, groupIds: string[]) {
    const product = await this.repo.getProductById(productId);
    if (!product) {
      throw new AppError("NOT_FOUND", "Product not found");
    }
    const uniqueIds = Array.from(new Set(groupIds));
    const groups = await this.repo.getModifierGroupsByIds(uniqueIds);
    if (groups.length !== uniqueIds.length) {
      const existing = new Set(groups.map((group) => group.id));
      const missing = uniqueIds.filter((id) => !existing.has(id));
      throw new AppError("VALIDATION_ERROR", "Modifier groups not found", { missing });
    }
    await this.repo.attachModifierGroups(productId, uniqueIds);
    await this.bumpVersion();
    return { ...product, modifierGroupIds: uniqueIds };
  }

  async validateModifiers(productId: string, selectedModifierIds: string[]) {
    const product = await this.repo.getProductById(productId);
    if (!product) {
      throw new AppError("NOT_FOUND", "Product not found");
    }

    const groupRows = await this.repo.getModifierGroupsByProduct(productId);
    const groupMap = new Map<string, ModifierGroup>();
    groupRows.forEach((group) => groupMap.set(group.id, group));

    const modifiers = await this.repo.getModifiersByIds(Array.from(new Set(selectedModifierIds)));
    const modifierMap = new Map(modifiers.map((modifier) => [modifier.id, modifier]));

    const missing = selectedModifierIds.filter((id) => !modifierMap.has(id));
    if (missing.length > 0) {
      throw new AppError("VALIDATION_ERROR", "Modifier not found", { missing });
    }

    const modifiersByGroup = new Map<string, Modifier[]>();
    selectedModifierIds.forEach((modifierId) => {
      const modifier = modifierMap.get(modifierId);
      if (!modifier) {
        return;
      }
      if (!groupMap.has(modifier.groupId)) {
        throw new AppError("VALIDATION_ERROR", "Modifier group not attached to product", { modifierId });
      }
      const list = modifiersByGroup.get(modifier.groupId) || [];
      list.push(modifier);
      modifiersByGroup.set(modifier.groupId, list);
    });

    for (const [groupId, group] of groupMap.entries()) {
      const selected = modifiersByGroup.get(groupId) || [];
      if (group.required && selected.length < group.minSelect) {
        throw new AppError("VALIDATION_ERROR", "Required modifier missing", { groupId });
      }
      if (selected.length < group.minSelect) {
        throw new AppError("VALIDATION_ERROR", "Not enough modifiers selected", { groupId });
      }
      if (selected.length > group.maxSelect) {
        throw new AppError("VALIDATION_ERROR", "Too many modifiers selected", { groupId });
      }
      if (!group.multiSelect && selected.length > 1) {
        throw new AppError("VALIDATION_ERROR", "Multiple modifiers not allowed", { groupId });
      }
    }

    return true;
  }

  private normalizeGroup(dto: CreateModifierGroupDto) {
    const required = dto.required ?? false;
    const multiSelect = dto.multiSelect ?? false;
    const minSelect = dto.minSelect ?? (required ? 1 : 0);
    const maxSelect = dto.maxSelect ?? (multiSelect ? Math.max(minSelect, 1) : 1);
    if (minSelect > maxSelect) {
      throw new AppError("VALIDATION_ERROR", "minSelect cannot exceed maxSelect");
    }
    if (!multiSelect && maxSelect > 1) {
      throw new AppError("VALIDATION_ERROR", "maxSelect must be 1 when multiSelect=false");
    }
    if (required && minSelect < 1) {
      throw new AppError("VALIDATION_ERROR", "minSelect must be >=1 when required");
    }
    return { ...dto, required, minSelect, maxSelect, multiSelect };
  }

  private async bumpVersion() {
    await this.repo.bumpMenuVersion();
  }
}
