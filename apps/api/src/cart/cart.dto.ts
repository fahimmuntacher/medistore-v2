import { cartLineInput, cartLinesInput, cartSchema, setCartItemInput } from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class CartDto extends createApiDto(cartSchema) {}
export class CartLineDto extends createApiDto(cartLineInput) {}
export class CartLinesDto extends createApiDto(cartLinesInput) {}
export class SetCartItemDto extends createApiDto(setCartItemInput) {}
