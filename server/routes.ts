import express from "express";
import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import passport from "passport";
import { z } from "zod";
import multer from "multer";
import path from "path";
import { mkdirSync } from "fs";
import { storage } from "./storage";
import { sendOrderConfirmation } from "./email";
import { insertConfigurationSchema, updateConfigurationSchema } from "@shared/schema";
import type { BuildState, User, OrderStatus } from "@shared/schema";

// ─── Multer setup ─────────────────────────────────────────────────────────────

const VALID_ENTITIES = ['frames', 'doors', 'handles', 'interiors'] as const;
type CatalogEntity = (typeof VALID_ENTITIES)[number];

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const entity = (_req.params as { entity: string }).entity as CatalogEntity;
    const dir = path.join(process.cwd(), 'public', 'uploads', entity);
    mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const id = (_req.params as { id: string }).id;
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${id}${ext}`);
  },
});

const upload = multer({
  storage: diskStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

// ─── Auth middleware ──────────────────────────────────────────────────────────

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Not authenticated" } });
  }
  if (!(req.user as User).isAdmin) {
    return res.status(403).json({ error: { code: "FORBIDDEN", message: "Admin access required" } });
  }
  next();
}

// ─── Validation schemas ───────────────────────────────────────────────────────

const loginSchema = z.object({ username: z.string().min(1), password: z.string().min(1) });

const catalogFrameSchema = z.object({
  widthCm: z.number().positive(),
  heightCm: z.number().positive(),
  depthCm: z.number().positive(),
  priceEur: z.number().nonnegative(),
  frameType: z.string().min(1),
  stockQty: z.number().int().min(0).optional(),
});

const catalogDoorSchema = z.object({
  style: z.string().min(1),
  colorId: z.string().min(1),
  panelWidthCm: z.number().positive(),
  priceEur: z.number().nonnegative(),
  stockQty: z.number().int().min(0).optional(),
});

const catalogHandleSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  lengthMm: z.number().positive().optional(),
  availableColors: z.array(z.string()),
  price: z.number().nonnegative(),
  stockQty: z.number().int().min(0).optional(),
});

const catalogInteriorSchema = z.object({
  itemType: z.string().min(1),
  priceEur: z.number().nonnegative(),
  stockQty: z.number().int().min(0).optional(),
});

const catalogColorSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  priceModifier: z.number(),
  appliesTo: z.array(z.string()),
});

// ─── Helper ───────────────────────────────────────────────────────────────────

function validateBody<T>(schema: z.ZodType<T>, req: Request, res: Response): T | null {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid request body", details: parsed.error.flatten() } });
    return null;
  }
  return parsed.data;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // ─── Admin auth ─────────────────────────────────────────────────────────────

  app.post("/api/admin/login", (req, res, next) => {
    const body = validateBody(loginSchema, req, res);
    if (!body) return;
    passport.authenticate("local", (err: unknown, user: User | false) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid credentials" } });
      if (!user.isAdmin) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Admin access required" } });
      req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);
        return res.json({ data: { id: user.id, username: user.username } });
      });
    })(req, res, next);
  });

  app.post("/api/admin/logout", (req, res) => {
    req.logout(() => res.json({ data: { ok: true } }));
  });

  app.get("/api/admin/session", requireAdmin, (req, res) => {
    const user = req.user as User;
    res.json({ data: { id: user.id, username: user.username } });
  });

  // ─── Orders ─────────────────────────────────────────────────────────────────

  const orderSchema = z.object({
    configurationId: z.string().optional(),
    totalEur: z.number().positive(),
    customerEmail: z.string().email(),
    shippingAddress: z.object({
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      address: z.string().min(1),
      city: z.string().min(1),
      postcode: z.string().min(1),
      country: z.string().min(1),
    }),
  });

  app.post("/api/orders", async (req, res) => {
    const body = validateBody(orderSchema, req, res);
    if (!body) return;

    let stripePaymentIntentId: string | undefined;
    let clientSecret: string | undefined;

    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (stripeSecretKey) {
      try {
        const Stripe = (await import("stripe")).default;
        const stripe = new Stripe(stripeSecretKey);
        const intent = await stripe.paymentIntents.create({
          amount: Math.round(body.totalEur * 100),
          currency: "eur",
          receipt_email: body.customerEmail,
          metadata: { configurationId: body.configurationId ?? "" },
        });
        stripePaymentIntentId = intent.id;
        clientSecret = intent.client_secret ?? undefined;
      } catch (err) {
        return res.status(502).json({ error: { code: "PAYMENT_ERROR", message: "Failed to create payment intent" } });
      }
    }

    const order = await storage.createOrder({
      ...body,
      stripePaymentIntentId,
    });
    return res.status(201).json({ data: { orderId: order.id, clientSecret: clientSecret ?? null } });
  });

  app.get("/api/orders/:id", async (req, res) => {
    const order = await storage.getOrder(req.params.id);
    if (!order) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Order not found" } });
    return res.json({ data: order });
  });

  // Stripe webhook — must be raw body; express.raw() applied inline so express.json() (in index.ts) doesn't parse it first
  app.post("/api/stripe/webhook", express.raw({ type: 'application/json' }), async (req, res) => {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!stripeSecretKey) return res.status(501).json({ error: { code: "NOT_CONFIGURED", message: "Stripe not configured" } });

    try {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeSecretKey);
      let event: import("stripe").Stripe.Event;

      if (webhookSecret) {
        const sig = req.headers["stripe-signature"] as string;
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
      } else {
        event = req.body as import("stripe").Stripe.Event;
      }

      if (event.type === "payment_intent.succeeded") {
        const intent = event.data.object as import("stripe").Stripe.PaymentIntent;
        const orders = await storage.listOrders();
        const order = orders.find(o => o.stripePaymentIntentId === intent.id);
        if (order) {
          const updated = await storage.updateOrderStatus(order.id, "paid");
          if (updated) {
            await sendOrderConfirmation(updated);
          }
        }
      }
      return res.json({ received: true });
    } catch (err) {
      return res.status(400).json({ error: { code: "WEBHOOK_ERROR", message: String(err) } });
    }
  });

  // ─── Configurations ─────────────────────────────────────────────────────────

  app.post("/api/configurations", async (req, res) => {
    const parsed = insertConfigurationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid request body", details: parsed.error.flatten() } });
    }
    const config = await storage.createConfiguration({
      buildState: parsed.data.buildState as BuildState,
      name: parsed.data.name,
      userId: parsed.data.userId,
    });
    return res.status(201).json({ data: config });
  });

  app.get("/api/configurations", async (req, res) => {
    const userId = typeof req.query.userId === "string" ? req.query.userId : undefined;
    const configs = await storage.listConfigurations(userId);
    return res.json({ data: configs, meta: { total: configs.length } });
  });

  app.get("/api/configurations/:id", async (req, res) => {
    const config = await storage.getConfiguration(req.params.id);
    if (!config) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Configuration not found" } });
    return res.json({ data: config });
  });

  app.put("/api/configurations/:id", async (req, res) => {
    const parsed = updateConfigurationSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid request body", details: parsed.error.flatten() } });
    }
    const updated = await storage.updateConfiguration(req.params.id, {
      ...(parsed.data.buildState !== undefined ? { buildState: parsed.data.buildState as BuildState } : {}),
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
    });
    if (!updated) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Configuration not found" } });
    return res.json({ data: updated });
  });

  app.delete("/api/configurations/:id", async (req, res) => {
    const deleted = await storage.deleteConfiguration(req.params.id);
    if (!deleted) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Configuration not found" } });
    return res.status(204).send();
  });

  // ─── Public catalog routes ──────────────────────────────────────────────────

  app.get("/api/catalog/frames", async (_req, res) => {
    const data = await storage.getCatalogFrames(false);
    return res.json({ data, meta: { total: data.length } });
  });

  app.get("/api/catalog/doors", async (_req, res) => {
    const data = await storage.getCatalogDoors(false);
    return res.json({ data, meta: { total: data.length } });
  });

  app.get("/api/catalog/handles", async (_req, res) => {
    const data = await storage.getCatalogHandles(false);
    return res.json({ data, meta: { total: data.length } });
  });

  app.get("/api/catalog/interiors", async (_req, res) => {
    const data = await storage.getCatalogInteriors(false);
    return res.json({ data, meta: { total: data.length } });
  });

  app.get("/api/catalog/colors", async (_req, res) => {
    const data = await storage.getCatalogColors(false);
    return res.json({ data, meta: { total: data.length } });
  });

  // ─── Admin catalog: Frames ──────────────────────────────────────────────────

  app.get("/api/admin/catalog/frames", requireAdmin, async (_req, res) => {
    const data = await storage.getCatalogFrames(true);
    return res.json({ data, meta: { total: data.length } });
  });

  app.post("/api/admin/catalog/frames", requireAdmin, async (req, res) => {
    const body = validateBody(catalogFrameSchema, req, res);
    if (!body) return;
    const entry = await storage.createCatalogFrame({ ...body, stockQty: body.stockQty ?? 0 });
    return res.status(201).json({ data: entry });
  });

  app.put("/api/admin/catalog/frames/:id", requireAdmin, async (req, res) => {
    const body = validateBody(catalogFrameSchema.partial(), req, res);
    if (!body) return;
    const entry = await storage.updateCatalogFrame(req.params.id, body);
    if (!entry) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Frame not found" } });
    return res.json({ data: entry });
  });

  app.delete("/api/admin/catalog/frames/:id", requireAdmin, async (req, res) => {
    const ok = await storage.deleteCatalogFrame(req.params.id);
    if (!ok) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Frame not found" } });
    return res.status(204).send();
  });

  // ─── Admin catalog: Doors ───────────────────────────────────────────────────

  app.get("/api/admin/catalog/doors", requireAdmin, async (_req, res) => {
    const data = await storage.getCatalogDoors(true);
    return res.json({ data, meta: { total: data.length } });
  });

  app.post("/api/admin/catalog/doors", requireAdmin, async (req, res) => {
    const body = validateBody(catalogDoorSchema, req, res);
    if (!body) return;
    const entry = await storage.createCatalogDoor({ ...body, stockQty: body.stockQty ?? 0 });
    return res.status(201).json({ data: entry });
  });

  app.put("/api/admin/catalog/doors/:id", requireAdmin, async (req, res) => {
    const body = validateBody(catalogDoorSchema.partial(), req, res);
    if (!body) return;
    const entry = await storage.updateCatalogDoor(req.params.id, body);
    if (!entry) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Door not found" } });
    return res.json({ data: entry });
  });

  app.delete("/api/admin/catalog/doors/:id", requireAdmin, async (req, res) => {
    const ok = await storage.deleteCatalogDoor(req.params.id);
    if (!ok) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Door not found" } });
    return res.status(204).send();
  });

  // ─── Admin catalog: Handles ─────────────────────────────────────────────────

  app.get("/api/admin/catalog/handles", requireAdmin, async (_req, res) => {
    const data = await storage.getCatalogHandles(true);
    return res.json({ data, meta: { total: data.length } });
  });

  app.post("/api/admin/catalog/handles", requireAdmin, async (req, res) => {
    const body = validateBody(catalogHandleSchema, req, res);
    if (!body) return;
    const entry = await storage.createCatalogHandle({ ...body, stockQty: body.stockQty ?? 0 });
    return res.status(201).json({ data: entry });
  });

  app.put("/api/admin/catalog/handles/:id", requireAdmin, async (req, res) => {
    const body = validateBody(catalogHandleSchema.partial(), req, res);
    if (!body) return;
    const entry = await storage.updateCatalogHandle(req.params.id, body);
    if (!entry) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Handle not found" } });
    return res.json({ data: entry });
  });

  app.delete("/api/admin/catalog/handles/:id", requireAdmin, async (req, res) => {
    const ok = await storage.deleteCatalogHandle(req.params.id);
    if (!ok) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Handle not found" } });
    return res.status(204).send();
  });

  // ─── Admin catalog: Interiors ───────────────────────────────────────────────

  app.get("/api/admin/catalog/interiors", requireAdmin, async (_req, res) => {
    const data = await storage.getCatalogInteriors(true);
    return res.json({ data, meta: { total: data.length } });
  });

  app.post("/api/admin/catalog/interiors", requireAdmin, async (req, res) => {
    const body = validateBody(catalogInteriorSchema, req, res);
    if (!body) return;
    const entry = await storage.createCatalogInterior({ ...body, stockQty: body.stockQty ?? 0 });
    return res.status(201).json({ data: entry });
  });

  app.put("/api/admin/catalog/interiors/:id", requireAdmin, async (req, res) => {
    const body = validateBody(catalogInteriorSchema.partial(), req, res);
    if (!body) return;
    const entry = await storage.updateCatalogInterior(req.params.id, body);
    if (!entry) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Interior item not found" } });
    return res.json({ data: entry });
  });

  app.delete("/api/admin/catalog/interiors/:id", requireAdmin, async (req, res) => {
    const ok = await storage.deleteCatalogInterior(req.params.id);
    if (!ok) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Interior item not found" } });
    return res.status(204).send();
  });

  // ─── Admin catalog: Colors ──────────────────────────────────────────────────

  app.get("/api/admin/catalog/colors", requireAdmin, async (_req, res) => {
    const data = await storage.getCatalogColors(true);
    return res.json({ data, meta: { total: data.length } });
  });

  app.post("/api/admin/catalog/colors", requireAdmin, async (req, res) => {
    const body = validateBody(catalogColorSchema, req, res);
    if (!body) return;
    const entry = await storage.createCatalogColor(body);
    return res.status(201).json({ data: entry });
  });

  app.put("/api/admin/catalog/colors/:id", requireAdmin, async (req, res) => {
    const body = validateBody(catalogColorSchema.partial(), req, res);
    if (!body) return;
    const entry = await storage.updateCatalogColor(req.params.id, body);
    if (!entry) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Color not found" } });
    return res.json({ data: entry });
  });

  app.delete("/api/admin/catalog/colors/:id", requireAdmin, async (req, res) => {
    const ok = await storage.deleteCatalogColor(req.params.id);
    if (!ok) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Color not found" } });
    return res.status(204).send();
  });

  // ─── Admin: Orders ───────────────────────────────────────────────────────────

  const orderStatusSchema = z.object({
    status: z.enum(["pending", "paid", "cancelled", "fulfilled"]),
  });

  app.get("/api/admin/orders", requireAdmin, async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status as OrderStatus : undefined;
    const orders = await storage.listOrders(status ? { status } : undefined);
    return res.json({ data: orders, meta: { total: orders.length } });
  });

  app.put("/api/admin/orders/:id/status", requireAdmin, async (req, res) => {
    const body = validateBody(orderStatusSchema, req, res);
    if (!body) return;
    const order = await storage.updateOrderStatus(req.params.id, body.status);
    if (!order) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Order not found" } });
    return res.json({ data: order });
  });

  // ─── Admin: Analytics ───────────────────────────────────────────────────────

  app.get("/api/admin/analytics", requireAdmin, async (_req, res) => {
    const orders = await storage.listOrders();

    // Monthly revenue: group by "Mon YYYY" from createdAt
    const monthMap = new Map<string, { revenue: number; orders: number; sortKey: string }>();
    for (const order of orders) {
      const d = new Date(order.createdAt);
      const key = d.toLocaleString('en-US', { month: 'short' }) + ' ' + d.getFullYear();
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const existing = monthMap.get(key) ?? { revenue: 0, orders: 0, sortKey };
      monthMap.set(key, { revenue: existing.revenue + order.totalEur, orders: existing.orders + 1, sortKey });
    }
    const monthly = Array.from(monthMap.entries())
      .sort((a, b) => a[1].sortKey.localeCompare(b[1].sortKey))
      .map(([month, v]) => ({ month, revenue: Math.round(v.revenue * 100) / 100, orders: v.orders }));

    // Top configurations by order count
    const configMap = new Map<string, { name: string; orders: number; revenue: number }>();
    for (const order of orders) {
      const key = order.configurationId ?? '__none__';
      const label = order.configurationId ?? 'No configuration';
      const existing = configMap.get(key) ?? { name: label, orders: 0, revenue: 0 };
      configMap.set(key, { name: existing.name, orders: existing.orders + 1, revenue: existing.revenue + order.totalEur });
    }
    const topConfigurations = Array.from(configMap.values())
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 5)
      .map(c => ({ name: c.name, orders: c.orders, revenue: `€${c.revenue.toFixed(2)}` }));

    return res.json({ data: { monthly, topConfigurations } });
  });

  // ─── Admin catalog: Image upload ─────────────────────────────────────────────

  app.post("/api/admin/catalog/:entity/:id/image", requireAdmin, (req, res, next) => {
    const entity = req.params.entity;
    if (!VALID_ENTITIES.includes(entity as CatalogEntity)) {
      return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid entity type" } });
    }
    upload.single("image")(req, res, async (err) => {
      if (err) return res.status(400).json({ error: { code: "UPLOAD_ERROR", message: err.message } });
      if (!req.file) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "No file uploaded" } });
      const imageUrl = `/uploads/${entity}/${req.file.filename}`;
      const ok = await storage.setCatalogImage(entity as CatalogEntity, req.params.id, imageUrl);
      if (!ok) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Catalog entry not found" } });
      return res.json({ data: { imageUrl } });
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}
