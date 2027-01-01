import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Redirect } from "@nestjs/common";
import { ApiFoundResponse, ApiTags } from "@nestjs/swagger";
import { Session } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import type { UserSession } from "../auth/session";
import { PrivateUploadDto } from "../orders/orders.dto";
import { CreateScanDto, PresignScanDto, ScanDto, ScanListDto } from "./scans.dto";
import { ScansService } from "./scans.service";

/** The signed-in customer's own scans; every route is scoped to them. */
@ApiTags("prescription-scans")
@Controller("prescription-scans")
export class ScansController {
  constructor(private readonly scans: ScansService) {}

  /** Presigned upload URL for a prescription; then create the scan with POST. */
  @Post("upload-url")
  @ZodResponse({ status: 201, type: PrivateUploadDto })
  presign(@Session() session: UserSession, @Body() body: PresignScanDto) {
    return this.scans.presign(session.user.id, body);
  }

  /** Starts reading an uploaded prescription. Poll GET /:id until it's ready or failed. */
  @Post()
  @ZodResponse({ status: 201, type: ScanDto })
  create(@Session() session: UserSession, @Body() body: CreateScanDto) {
    return this.scans.create(session.user.id, body);
  }

  /** The newest scans, without their lines. */
  @Get()
  @ZodResponse({ status: 200, type: ScanListDto })
  list(@Session() session: UserSession) {
    return this.scans.list(session.user.id);
  }

  @Get(":id")
  @ZodResponse({ status: 200, type: ScanDto })
  get(@Session() session: UserSession, @Param("id", ParseUUIDPipe) id: string) {
    return this.scans.get(session.user.id, id);
  }

  /** Redirects to a short-lived link to the scanned file. */
  @Get(":id/file")
  @Redirect()
  @ApiFoundResponse({ description: "Redirect to the file" })
  async file(@Session() session: UserSession, @Param("id", ParseUUIDPipe) id: string) {
    return { url: await this.scans.fileUrl(session.user.id, id) };
  }
}
