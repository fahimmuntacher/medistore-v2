import type { components } from "@medistore/api-client";

// Wire types from the generated API client (dates are ISO strings here).
type Schemas = components["schemas"];

export type Cart = Schemas["CartDto_Output"];
export type CartLine = Schemas["CartLine_Output"];
export type Address = Schemas["AddressDto_Output"];
export type Order = Schemas["OrderDto"];
export type OrderItem = Schemas["OrderItem"];
export type OrderSummary = Schemas["OrderSummary"];
export type OrderList = Schemas["OrderListDto"];
export type SellerOrder = Schemas["SellerOrderDto"];
export type Scan = Schemas["ScanDto"];
export type ScanSummary = Schemas["ScanListDto"]["items"][number];
export type SiteSettings = Schemas["SiteSettingsDto_Output"];
export type Menu = Schemas["MenuDto_Output"];
export type MenuItem = Schemas["MenuItemDto_Output"];
export type ProductReviews = Schemas["ProductReviewsDto"];
export type AdminOverview = Schemas["AdminOverviewDto"];
export type SellerOverview = Schemas["SellerOverviewDto_Output"];
