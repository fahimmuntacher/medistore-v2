import { addressInput, addressListSchema, addressSchema } from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class AddressInputDto extends createApiDto(addressInput) {}
export class AddressDto extends createApiDto(addressSchema) {}
export class AddressListDto extends createApiDto(addressListSchema) {}
