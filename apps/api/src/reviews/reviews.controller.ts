import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AllowAnonymous, Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import type { UserSession } from "../auth/session";
import {
  CreateReviewDto,
  ProductReviewsDto,
  ReviewDto,
  ReviewListQueryDto,
  UpdateReviewDto,
} from "./reviews.dto";
import { ReviewsService } from "./reviews.service";

@ApiTags("reviews")
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get("products/:slug/reviews")
  @AllowAnonymous()
  @ZodResponse({ status: 200, type: ProductReviewsDto })
  list(@Param("slug") slug: string, @Query() query: ReviewListQueryDto) {
    return this.reviews.forProduct(slug, query.page, query.limit);
  }

  @Post("reviews")
  @ZodResponse({ status: 201, type: ReviewDto })
  create(@Session() session: UserSession, @Body() body: CreateReviewDto) {
    return this.reviews.create(session.user.id, body);
  }

  @Put("reviews/:id")
  @ZodResponse({ status: 200, type: ReviewDto })
  update(
    @Session() session: UserSession,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateReviewDto,
  ) {
    return this.reviews.update(session.user.id, id, body);
  }

  @Delete("reviews/:id")
  @HttpCode(204)
  async remove(@Session() session: UserSession, @Param("id", ParseUUIDPipe) id: string) {
    await this.reviews.remove(session.user.id, id);
  }
}
