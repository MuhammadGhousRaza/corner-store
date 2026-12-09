import assert from "node:assert/strict";
import test from "node:test";
import { orderCreateSchema, productCreateSchema, productUpdateSchema } from "../src/validation.js";

test("product input trims fields and applies optional defaults", () => {
  assert.deepEqual(productCreateSchema.parse({ name: "  Mug ", price: "4.50" }), {
    name: "Mug",
    description: "",
    price: 4.5,
    imageUrl: ""
  });
});

test("product input rejects invalid prices and unknown fields", () => {
  assert.equal(productCreateSchema.safeParse({ name: "Mug", price: -1 }).success, false);
  assert.equal(productCreateSchema.safeParse({ name: "Mug", price: 2, ownerId: "forged" }).success, false);
  assert.equal(productCreateSchema.safeParse({ name: "Mug", price: 2, imageUrl: "javascript:alert(1)" }).success, false);
  assert.equal(productCreateSchema.safeParse({ name: "Mug", price: 2, imageUrl: "https://images.example/mug.png" }).success, true);
});

test("product updates must contain at least one valid field", () => {
  assert.equal(productUpdateSchema.safeParse({}).success, false);
  assert.equal(productUpdateSchema.safeParse({ name: "New name" }).success, true);
});

test("order input requires valid product IDs and bounded integer quantities", () => {
  const productId = "e03b4ad7-5e86-4917-8cb9-798b30c5deab";
  assert.equal(orderCreateSchema.safeParse({ items: [{ productId, quantity: 2 }] }).success, true);
  assert.equal(orderCreateSchema.safeParse({ items: [{ productId, quantity: 0 }] }).success, false);
  assert.equal(orderCreateSchema.safeParse({ items: [{ productId: "not-a-uuid", quantity: 2 }] }).success, false);
});
