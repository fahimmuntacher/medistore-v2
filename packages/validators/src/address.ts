import { z } from "zod";
import { idSchema } from "./common.js";

/** Bangladeshi mobile number, e.g. 01711-000000 or +880 1711 000000. Stored as 01XXXXXXXXX. */
export const bdPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/, "Enter a valid mobile number"))
  .transform((value) => value.replace(/^\+?88/, ""));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined);

export const addressInput = z.object({
  label: optionalText(40),
  recipient: z.string().trim().min(2, "Enter the recipient's name").max(100),
  phone: bdPhoneSchema,
  line1: z.string().trim().min(3, "Enter the house and street").max(200),
  line2: optionalText(200),
  area: z.string().trim().min(2, "Enter the area or thana").max(100),
  city: z.string().trim().min(2, "Enter the city or district").max(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Postal codes have 4 digits")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  isDefault: z.boolean().default(false),
});
export type AddressInput = z.input<typeof addressInput>;
export type AddressInputParsed = z.output<typeof addressInput>;

/** The address as it was at checkout; stored on the order. */
export const orderAddressSchema = z
  .object({
    recipient: z.string(),
    phone: z.string(),
    line1: z.string(),
    line2: z.string().nullable(),
    area: z.string(),
    city: z.string(),
    postalCode: z.string().nullable(),
  })
  .meta({ id: "OrderAddress" });
export type OrderAddress = z.infer<typeof orderAddressSchema>;

export const addressSchema = orderAddressSchema.extend({
  id: idSchema,
  label: z.string().nullable(),
  isDefault: z.boolean(),
});
export type Address = z.infer<typeof addressSchema>;

export const addressListSchema = z.object({ items: z.array(addressSchema) });
