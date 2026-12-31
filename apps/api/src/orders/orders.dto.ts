import {
  cancelOrderInput,
  orderListQuery,
  orderListSchema,
  orderSchema,
  placeOrderInput,
  prescriptionListQuery,
  prescriptionReviewItemSchema,
  prescriptionReviewListSchema,
  presignPrescriptionInput,
  privateUploadSchema,
  reviewPrescriptionInput,
  sellerOrderListQuery,
  sellerOrderListSchema,
  sellerOrderSchema,
  submitPrescriptionInput,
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

export class PresignPrescriptionDto extends createApiDto(presignPrescriptionInput) {}
export class PrivateUploadDto extends createApiDto(privateUploadSchema) {}
export class SubmitPrescriptionDto extends createApiDto(submitPrescriptionInput) {}
export class ReviewPrescriptionDto extends createApiDto(reviewPrescriptionInput) {}
export class PrescriptionListQueryDto extends createApiDto(prescriptionListQuery) {}
export class PrescriptionReviewItemDto extends createApiDto(prescriptionReviewItemSchema, {
  codec: true,
}) {}
export class PrescriptionReviewListDto extends createApiDto(prescriptionReviewListSchema, {
  codec: true,
}) {}
