import { subscription, deliverDesk } from "./services/delivery.js";
import { desk } from "./routes/desk.js";
import { requireAuth } from "./middleware/auth.js";
import { hooks, deliver } from "./routes/hooks.js";
import { backup } from "./backup.js";
import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { authRouter } from "./routes/auth.routes.js";
import { devAdminRouter } from "./routes/devAdmin.routes.js";
import { companyAdminRouter } from "./routes/companyAdmin.routes.js";
import { apkRouter } from "./routes/apk.routes.js";

import { init, query, testing } from "./db.js";
import { handle } from "./http.js";
import { CreateTenantSchema } from "./schemas/validation.js";
import { calculateMeteredPrice } from "./services/pricingService.js";
import { ZodError } from "zod";
if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL)
  throw Error("DATABASE_URL required");
await init();
const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";

// Request ID correlation
app.use((_req, res, next) => {
  res.locals.requestId = crypto.randomUUID();
  next();
});

// Baseline Security Headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  }),
);

// Strict CORS allowlist (never wildcard with credentials)
app.use(
  cors({
    origin: CORS_ORIGIN.split(","),
    credentials: true,
  }),
);

app.use((req, res, next) => {
  const origin = req.get("origin");
  if (
    (origin && !CORS_ORIGIN.split(",").includes(origin)) ||
    (testing && !["localhost", "127.0.0.1", "[::1]"].includes(req.hostname))
  )
    return res.sendStatus(403);
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api/hooks", hooks);
if (!testing && process.env.WORKER === "true") {
  setInterval(
    () => deliver().catch(() => console.error("Delivery worker unavailable")),
    15000,
  ).unref();
  setInterval(
    () => backup().catch(() => console.error("Backup failed")),
    3600000,
  ).unref();
}
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// Rate limits for auth & APK handshake
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) => (req.path === "/me" ? 600 : 30),
  standardHeaders: true,
  legacyHeaders: false,
});

// Shallow health endpoint (no secret leakage)
app.get(
  "/health",
  handle(async (_, res) => {
    try {
      await query("select 1");
      res.json({ status: "ok" });
    } catch {
      res.sendStatus(503);
    }
  }),
);
app.post(
  "/api/pricing",
  handle(async (req, res) =>
    res.json(
      calculateMeteredPrice(
        CreateTenantSchema.pick({
          maxStaff: true,
          maxBranches: true,
          billingCycle: true,
          features: true,
          branding: true,
        }).parse(req.body),
      ),
    ),
  ),
);

app.use("/api/auth", authLimiter, authRouter);
app.use("/api/dev-admin", devAdminRouter);
app.route("/api/company/desk").get(requireAuth, desk).post(requireAuth, desk);
app.post("/api/company/push", requireAuth, subscription);
if (
  process.env.NODE_ENV !== "test" &&
  (testing || process.env.WORKER === "true")
)
  setInterval(
    () => deliverDesk().catch(() => console.error("Report worker unavailable")),
    15000,
  ).unref();
app.use("/api/company", companyAdminRouter);
app.use("/api/apk", authLimiter, apkRouter);

// Consistent error handler
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const e = err as any;
    const status = e.public
      ? e.status
      : err instanceof ZodError || e.type === "entity.parse.failed"
        ? 400
        : e.code === "23505"
          ? 409
          : e.status === 413
            ? 413
            : 500;
    if (status === 500) console.error(res.locals.requestId, e.code || err.name);
    res.status(status).json({
      message: e.public
        ? err.message
        : status === 409
          ? "Already exists"
          : status === 400
            ? "Check your inputs"
            : "Request failed",
      requestId: res.locals.requestId,
    });
  },
);

export const server = app.listen(
  PORT,
  testing || process.env.NODE_ENV === "test" ? "127.0.0.1" : "0.0.0.0",
  () => {
    console.log(`A1Ops API listening on http://localhost:${PORT}`);
  },
);
