import type { Category, CreateCategoryInput, UpdateCategoryInput } from "@medistore/validators";
import { slugify } from "@medistore/validators";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const withProductCount = { _count: { select: { products: true } } } as const;

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  parentId: string | null;
  _count: { products: number };
};

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<Category[]> {
    const rows = await this.prisma.category.findMany({
      include: withProductCount,
      orderBy: [{ parentId: { sort: "asc", nulls: "first" } }, { name: "asc" }],
    });
    return rows.map(toCategory);
  }

  async create(input: CreateCategoryInput): Promise<Category> {
    const slug = input.slug ?? slugify(input.name);
    if (input.parentId) await this.assertExists(input.parentId);
    const row = await this.prisma.category.create({
      data: { name: input.name, slug, icon: input.icon ?? null, parentId: input.parentId ?? null },
      include: withProductCount,
    });
    return toCategory(row);
  }

  async update(id: string, input: UpdateCategoryInput): Promise<Category> {
    if (input.parentId) {
      await this.assertExists(input.parentId);
      await this.assertNotDescendant(id, input.parentId);
    }
    const row = await this.prisma.category.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.slug,
        icon: input.icon,
        parentId: input.parentId,
      },
      include: withProductCount,
    });
    return toCategory(row);
  }

  /** Refused (409) while the category still has products or subcategories. */
  async remove(id: string): Promise<void> {
    await this.prisma.category.delete({ where: { id } });
  }

  private async assertExists(id: string) {
    const found = await this.prisma.category.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException("Parent category not found");
  }

  /** Moving a category under itself or one of its descendants would create a cycle. */
  private async assertNotDescendant(id: string, newParentId: string) {
    let cursor: string | null = newParentId;
    while (cursor) {
      if (cursor === id) throw new BadRequestException("A category can't be nested under itself");
      const parent: { parentId: string | null } | null = await this.prisma.category.findUnique({
        where: { id: cursor },
        select: { parentId: true },
      });
      cursor = parent?.parentId ?? null;
    }
  }
}

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    parentId: row.parentId,
    productCount: row._count.products,
  };
}
