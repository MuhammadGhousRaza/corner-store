import cors from "cors";
import express from "express";
import { orderCreateSchema, productCreateSchema, productUpdateSchema } from "./validation.js";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireValid(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpError(400, result.error.issues.map((issue) => issue.message).join("; "));
  }
  return result.data;
}

function assertDatabaseResult(result) {
  if (result.error) {
    console.error("Supabase request failed:", result.error.message);
    throw new HttpError(502, "The database request could not be completed.");
  }
  return result.data;
}

export function createApp({ authClient, createUserClient, clientUrl }) {
  const app = express();
  app.use(cors({ origin: clientUrl }));
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/products", async (_req, res) => {
    const supabase = createUserClient();
    const data = assertDatabaseResult(await supabase
      .from("products")
      .select("id, owner_id, name, description, price, image_url, created_at")
      .order("created_at", { ascending: false }));
    res.json(data);
  });

  app.use("/api", async (req, _res, next) => {
    const authorization = req.get("authorization") ?? "";
    const match = /^Bearer\s+(.+)$/i.exec(authorization);
    if (!match) {
      return next(new HttpError(401, "Please sign in to continue."));
    }

    const { data, error } = await authClient.auth.getUser(match[1]);
    if (error || !data.user) {
      return next(new HttpError(401, "Your session is invalid or expired."));
    }

    req.user = data.user;
    req.supabase = createUserClient(match[1]);
    next();
  });

  app.post("/api/products", async (req, res) => {
    const product = requireValid(productCreateSchema, req.body);
    const data = assertDatabaseResult(await req.supabase
      .from("products")
      .insert({
        owner_id: req.user.id,
        name: product.name,
        description: product.description,
        price: product.price,
        image_url: product.imageUrl
      })
      .select("id, owner_id, name, description, price, image_url, created_at")
      .single());
    res.status(201).json(data);
  });

  app.put("/api/products/:id", async (req, res) => {
    const product = requireValid(productUpdateSchema, req.body);
    const updates = {
      ...(product.name !== undefined && { name: product.name }),
      ...(product.description !== undefined && { description: product.description }),
      ...(product.price !== undefined && { price: product.price }),
      ...(product.imageUrl !== undefined && { image_url: product.imageUrl })
    };
    const data = assertDatabaseResult(await req.supabase
      .from("products")
      .update(updates)
      .eq("id", req.params.id)
      .select("id, owner_id, name, description, price, image_url, created_at")
      .maybeSingle());
    if (!data) {
      throw new HttpError(404, "Product not found or you do not own it.");
    }
    res.json(data);
  });

  app.delete("/api/products/:id", async (req, res) => {
    const data = assertDatabaseResult(await req.supabase
      .from("products")
      .delete()
      .eq("id", req.params.id)
      .select("id")
      .maybeSingle());
    if (!data) {
      throw new HttpError(404, "Product not found or you do not own it.");
    }
    res.status(204).end();
  });

  app.get("/api/orders", async (req, res) => {
    const data = assertDatabaseResult(await req.supabase
      .from("orders")
      .select("id, total, created_at, order_items(id, product_name, quantity, unit_price)")
      .order("created_at", { ascending: false }));
    res.json(data);
  });

  app.post("/api/orders", async (req, res) => {
    const { items } = requireValid(orderCreateSchema, req.body);
    const id = assertDatabaseResult(await req.supabase.rpc("create_order", {
      p_items: items.map(({ productId, quantity }) => ({ productId, quantity }))
    }));
    res.status(201).json({ id });
  });

  app.use((error, _req, res, _next) => {
    const status = Number.isInteger(error.status) ? error.status : 500;
    if (status >= 500) {
      console.error("API request failed:", error);
    }
    res.status(status).json({
      error: status >= 500 ? "An unexpected server error occurred." : error.message
    });
  });

  return app;
}
