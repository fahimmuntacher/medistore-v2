import { Prisma } from "@medistore/db";
import {
  ArgumentsHost,
  Catch,
  ConflictException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";

/** Turns the Prisma errors a client can cause into proper 4xx responses. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  override catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    super.catch(toHttpException(error) ?? error, host);
  }
}

function toHttpException(error: Prisma.PrismaClientKnownRequestError): HttpException | undefined {
  switch (error.code) {
    case "P2002": {
      const fields = uniqueFields(error);
      return new ConflictException(
        fields ? `A record with this ${fields} already exists` : "Record already exists",
      );
    }
    case "P2003":
      return new ConflictException("This record is still referenced by other records");
    case "P2025":
      return new NotFoundException("Record not found");
    default:
      return undefined;
  }
}

function uniqueFields(error: Prisma.PrismaClientKnownRequestError): string | undefined {
  const meta = error.meta as
    | { target?: unknown; driverAdapterError?: { cause?: { constraint?: { fields?: unknown } } } }
    | undefined;
  const fields = meta?.driverAdapterError?.cause?.constraint?.fields ?? meta?.target;
  return Array.isArray(fields) ? fields.join(", ") : undefined;
}
