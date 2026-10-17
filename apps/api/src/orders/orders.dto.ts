import {
  cancelOrderInput,
  orderListQuery,
  orderListSchema,
  orderSchema,
  placeOrderInput,
  sellerOrderListQuery,
  sellerOrderListSchema,
  sellerOrderSchema,
  updateFulfillmentInput,
} from "@medistore/validators";
import { createApiDto } from "../common/zod-dto";

export class PlaceOrderDto extends createApiDto(placeOrderInput) {}
export class CancelOrderDto extends createApiDto(cancelOrderInput) {}
export class UpdateFulfillmentDto extends createApiDto(updateFulfillmentInput) {}
export class OrderListQueryDto extends createApiDto(orderListQuery) {}
export class SellerOrderListQueryDto extends createApiDto(sellerOrderListQuery) {}
export class OrderDto extends createApiDto(orderSchema, { codec: true }) {}
export class OrderListDto extends createApiDto(orderListSchema, { codec: true }) {}
export class SellerOrderDto extends createApiDto(sellerOrderSchema, { codec: true }) {}
export class SellerOrderListDto extends createApiDto(sellerOrderListSchema, { codec: true }) {}
