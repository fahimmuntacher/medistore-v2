import type { SellerApplicationInput, SellerProfile, SellerStatus } from "@medistore/validators";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const withUser = { user: { select: { name: true, email: true } } } as const;

@Injectable()
export class SellersService {
  constructor(private readonly prisma: PrismaService) {}

  /** A customer applies to sell. Re-applying after a rejection resets the application. */
  async apply(userId: string, role: string, input: SellerApplicationInput): Promise<SellerProfile> {
    if (role !== "customer")
      throw new BadRequestException("Only customer accounts can apply to sell");
    const existing = await this.prisma.sellerProfile.findUnique({ where: { userId } });
    if (existing && existing.status !== "rejected") {
      throw new ConflictException("You have already applied");
    }
    const data = {
      shopName: input.shopName,
      licenseNo: input.licenseNo,
      phone: input.phone ?? null,
    };
    return this.prisma.sellerProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: { ...data, status: "pending", reviewedAt: null },
      include: withUser,
    });
  }

  async mine(userId: string): Promise<SellerProfile> {
    const profile = await this.prisma.sellerProfile.findUnique({
      where: { userId },
      include: withUser,
    });
    if (!profile) throw new NotFoundException("No seller application");
    return profile;
  }

  async list(status?: SellerStatus): Promise<SellerProfile[]> {
    return this.prisma.sellerProfile.findMany({
      where: status ? { status } : {},
      include: withUser,
      orderBy: { createdAt: "asc" },
    });
  }

  /** Approving promotes the user to `seller`; their next request carries the new role. */
  async review(id: string, decision: "approved" | "rejected"): Promise<SellerProfile> {
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.sellerProfile.findUnique({ where: { id } });
      if (!profile) throw new NotFoundException("Seller application not found");
      const user = await tx.user.findUniqueOrThrow({ where: { id: profile.userId } });
      if (decision === "approved" && user.role === "customer") {
        await tx.user.update({ where: { id: user.id }, data: { role: "seller" } });
      }
      if (decision === "rejected" && user.role === "seller") {
        await tx.user.update({ where: { id: user.id }, data: { role: "customer" } });
      }
      return tx.sellerProfile.update({
        where: { id },
        data: { status: decision, reviewedAt: new Date() },
        include: withUser,
      });
    });
  }
}
