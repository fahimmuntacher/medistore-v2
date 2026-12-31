import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Redirect,
} from "@nestjs/common";
import { ApiFoundResponse, ApiTags } from "@nestjs/swagger";
import { Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { Roles, type UserSession } from "../auth/session";
import {
  OrderDto,
  PrescriptionListQueryDto,
  PrescriptionReviewItemDto,
  PrescriptionReviewListDto,
  PresignPrescriptionDto,
  PrivateUploadDto,
  ReviewPrescriptionDto,
  SubmitPrescriptionDto,
} from "./orders.dto";
import { PrescriptionsService } from "./prescriptions.service";

@ApiTags("orders")
@Controller("orders")
export class OrderPrescriptionController {
  constructor(private readonly prescriptions: PrescriptionsService) {}

  /** Presigned upload URL for the order's prescription; confirm it with POST …/prescription. */
  @Post(":number/prescription/upload-url")
  @ZodResponse({ status: 201, type: PrivateUploadDto })
  presign(
    @Session() session: UserSession,
    @Param("number") number: string,
    @Body() body: PresignPrescriptionDto,
  ) {
    return this.prescriptions.presign(session.user.id, number, body);
  }

  /** Attaches an uploaded file as the order's prescription and sends it for review. */
  @Post(":number/prescription")
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OrderDto })
  submit(
    @Session() session: UserSession,
    @Param("number") number: string,
    @Body() body: SubmitPrescriptionDto,
  ) {
    return this.prescriptions.submit(session.user.id, number, body);
  }

  /** Redirects to a short-lived link to the customer's newest prescription file. */
  @Get(":number/prescription/file")
  @Redirect()
  @ApiFoundResponse({ description: "Redirect to the file" })
  async file(@Session() session: UserSession, @Param("number") number: string) {
    return { url: await this.prescriptions.customerFileUrl(session.user.id, number) };
  }
}

@ApiTags("prescriptions")
@Roles(["pharmacist", "admin"])
@Controller("prescriptions")
export class PrescriptionReviewController {
  constructor(private readonly prescriptions: PrescriptionsService) {}

  /** The review queue: pending prescriptions oldest first, or past decisions. */
  @Get()
  @ZodResponse({ status: 200, type: PrescriptionReviewListDto })
  list(@Query() query: PrescriptionListQueryDto) {
    return this.prescriptions.list(query);
  }

  /** Redirects to a short-lived link to the prescription file. */
  @Get(":id/file")
  @Redirect()
  @ApiFoundResponse({ description: "Redirect to the file" })
  async file(@Param("id", ParseUUIDPipe) id: string) {
    return { url: await this.prescriptions.fileUrl(id) };
  }

  @Post(":id/review")
  @HttpCode(200)
  @ZodResponse({ status: 200, type: PrescriptionReviewItemDto })
  review(
    @Session() session: UserSession,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: ReviewPrescriptionDto,
  ) {
    return this.prescriptions.review(session.user.id, id, body);
  }
}
