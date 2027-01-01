import {
  createScanInput,
  presignScanInput,
  scanListSchema,
  scanSchema,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class PresignScanDto extends createApiDto(presignScanInput) {}
export class CreateScanDto extends createApiDto(createScanInput) {}
export class ScanDto extends createApiDto(scanSchema, { codec: true }) {}
export class ScanListDto extends createApiDto(scanListSchema, { codec: true }) {}
