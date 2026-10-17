import type { Prisma } from "@medistore/db";
import type { Menu, MenuItem, MenuPosition } from "@medistore/validators";
import {
  menuInput,
  menuItemInput,
  updateMenuInput,
  updateMenuItemInput,
} from "@medistore/validators";
import { Injectable, NotFoundException } from "@nestjs/common";
import type { z } from "zod";
import { PrismaService } from "../prisma/prisma.service";

const withItems = {
  items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.MenuInclude;

type MenuRow = Prisma.MenuGetPayload<{ include: typeof withItems }>;

@Injectable()
export class MenusService {
  constructor(private readonly prisma: PrismaService) {}

  async list(position?: MenuPosition): Promise<Menu[]> {
    const rows = await this.prisma.menu.findMany({
      where: position ? { position } : {},
      include: withItems,
      orderBy: [{ position: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return rows.map(toMenu);
  }

  async create(input: z.output<typeof menuInput>): Promise<Menu> {
    return toMenu(await this.prisma.menu.create({ data: input, include: withItems }));
  }

  async update(id: string, input: z.output<typeof updateMenuInput>): Promise<Menu> {
    return toMenu(
      await this.prisma.menu.update({ where: { id }, data: input, include: withItems }),
    );
  }

  async remove(id: string): Promise<void> {
    await this.prisma.menu.delete({ where: { id } });
  }

  async addItem(menuId: string, input: z.output<typeof menuItemInput>): Promise<MenuItem> {
    const menu = await this.prisma.menu.findUnique({ where: { id: menuId }, select: { id: true } });
    if (!menu) throw new NotFoundException("Menu not found");
    return toItem(await this.prisma.menuItem.create({ data: { ...input, menuId } }));
  }

  async updateItem(id: string, input: z.output<typeof updateMenuItemInput>): Promise<MenuItem> {
    return toItem(await this.prisma.menuItem.update({ where: { id }, data: input }));
  }

  async removeItem(id: string): Promise<void> {
    await this.prisma.menuItem.delete({ where: { id } });
  }
}

function toItem(row: MenuRow["items"][number]): MenuItem {
  return {
    id: row.id,
    label: row.label,
    url: row.url,
    sortOrder: row.sortOrder,
    allowedRoles: row.allowedRoles,
  };
}

function toMenu(row: MenuRow): Menu {
  return {
    id: row.id,
    name: row.name,
    position: row.position,
    sortOrder: row.sortOrder,
    items: row.items.map(toItem),
  };
}
