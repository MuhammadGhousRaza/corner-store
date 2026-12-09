import { z } from "zod";

const productName = z.string().trim().min(1).max(120);
const productDescription = z.string().trim().max(2000);
const productPrice = z.coerce.number().finite().min(0).max(99_999_999.99);
const productImageUrl = z.string().trim().max(2048).refine((value) => {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}, "Image URL must use HTTP or HTTPS.");

export const productCreateSchema = z.object({
  name: productName,
  description: productDescription.default(""),
  price: productPrice,
  imageUrl: productImageUrl.default("")
}).strict();

export const productUpdateSchema = z.object({
  name: productName.optional(),
  description: productDescription.optional(),
  price: productPrice.optional(),
  imageUrl: productImageUrl.optional()
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one product field is required." }
);

export const orderCreateSchema = z.object({
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(99)
  }).strict()).min(1).max(100)
}).strict();
