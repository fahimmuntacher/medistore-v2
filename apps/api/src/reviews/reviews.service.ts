import type { Review as ReviewRow } from "@medistore/db";
import type { ProductReviews, Review } from "@medistore/validators";
import { reviewerName } from "@medistore/validators";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async forProduct(slug: string, page: number, limit: number): Promise<ProductReviews> {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    if (!product) throw new NotFoundException("Product not found");
    const where = { productId: product.id };

    const [rows, groups] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.review.groupBy({ by: ["rating"], where, _count: { _all: true } }),
    ]);

    const distribution = [0, 0, 0, 0, 0];
    let count = 0;
    let sum = 0;
    for (const group of groups) {
      distribution[group.rating - 1] = group._count._all;
      count += group._count._all;
      sum += group.rating * group._count._all;
    }

    return {
      items: rows.map((row) => toReview(row, row.user.name)),
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit),
      summary: {
        average: count ? Math.round((sum / count) * 10) / 10 : null,
        count,
        distribution,
      },
    };
  }

  /** Verified purchases only: the item must be the user's and delivered. */
  async create(
    userId: string,
    input: { orderItemId: string; rating: number; comment?: string | undefined },
  ): Promise<Review> {
    const item = await this.prisma.orderItem.findFirst({
      where: { id: input.orderItemId, order: { customerId: userId } },
      select: { productId: true, fulfillmentStatus: true, review: { select: { id: true } } },
    });
    if (!item) throw new NotFoundException("Order item not found");
    if (item.fulfillmentStatus !== "delivered") {
      throw new BadRequestException("You can review an item once it has been delivered");
    }
    if (!item.productId) throw new BadRequestException("This product is no longer sold");
    if (item.review) throw new ConflictException("You have already reviewed this item");

    const row = await this.prisma.review.create({
      data: {
        orderItemId: input.orderItemId,
        productId: item.productId,
        userId,
        rating: input.rating,
        comment: input.comment ?? null,
      },
      include: { user: { select: { name: true } } },
    });
    return toReview(row, row.user.name);
  }

  async update(
    userId: string,
    id: string,
    input: { rating: number; comment?: string | undefined },
  ): Promise<Review> {
    await this.assertOwn(userId, id);
    const row = await this.prisma.review.update({
      where: { id },
      data: { rating: input.rating, comment: input.comment ?? null },
      include: { user: { select: { name: true } } },
    });
    return toReview(row, row.user.name);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwn(userId, id);
    await this.prisma.review.delete({ where: { id } });
  }

  private async assertOwn(userId: string, id: string) {
    const found = await this.prisma.review.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException("Review not found");
  }
}

function toReview(row: ReviewRow, authorName: string): Review {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    authorName: reviewerName(authorName),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
