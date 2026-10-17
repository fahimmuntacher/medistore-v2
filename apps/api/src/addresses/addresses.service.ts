import type { Address as AddressRow, Prisma } from "@medistore/db";
import type { Address, AddressInputParsed } from "@medistore/validators";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

/** Enough for anyone; keeps a runaway client from filling the table. */
const MAX_ADDRESSES = 10;

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Address[]> {
    const rows = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
    return rows.map(toAddress);
  }

  async get(userId: string, id: string): Promise<AddressRow> {
    const row = await this.prisma.address.findFirst({ where: { id, userId } });
    if (!row) throw new NotFoundException("Address not found");
    return row;
  }

  /** The first address a user saves becomes their default. */
  async create(userId: string, input: AddressInputParsed): Promise<Address> {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.address.count({ where: { userId } });
      if (count >= MAX_ADDRESSES) {
        throw new BadRequestException(`You can save up to ${MAX_ADDRESSES} addresses`);
      }
      const isDefault = input.isDefault || count === 0;
      if (isDefault) await clearDefault(tx, userId);
      const row = await tx.address.create({ data: { ...fields(input), isDefault, userId } });
      return toAddress(row);
    });
  }

  async update(userId: string, id: string, input: AddressInputParsed): Promise<Address> {
    await this.get(userId, id);
    return this.prisma.$transaction(async (tx) => {
      // The default can't be unset directly: making another address the default does that.
      if (input.isDefault) await clearDefault(tx, userId);
      const row = await tx.address.update({
        where: { id },
        data: { ...fields(input), ...(input.isDefault ? { isDefault: true } : {}) },
      });
      return toAddress(row);
    });
  }

  /** Deleting the default promotes the oldest remaining address. */
  async remove(userId: string, id: string): Promise<void> {
    const current = await this.get(userId, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id } });
      if (!current.isDefault) return;
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    });
  }
}

async function clearDefault(tx: Prisma.TransactionClient, userId: string) {
  await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
}

/** Blank optional fields arrive as undefined; store them as null. */
function fields(input: AddressInputParsed) {
  return {
    label: input.label ?? null,
    recipient: input.recipient,
    phone: input.phone,
    line1: input.line1,
    line2: input.line2 ?? null,
    area: input.area,
    city: input.city,
    postalCode: input.postalCode ?? null,
  };
}

export function toAddress(row: AddressRow): Address {
  return {
    id: row.id,
    label: row.label,
    recipient: row.recipient,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    area: row.area,
    city: row.city,
    postalCode: row.postalCode,
    isDefault: row.isDefault,
  };
}
