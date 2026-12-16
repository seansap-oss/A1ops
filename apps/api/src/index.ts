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
  })
);

// Strict CORS allowlist (never wildcard with credentials)
app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// Rate limits for auth & APK handshake
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

// Shallow health endpoint (no secret leakage)
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "a1ops-api", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authLimiter, authRouter);
app.use("/api/dev-admin", devAdminRouter);
app.use("/api/company", companyAdminRouter);
app.use("/api/apk", authLimiter, apkRouter);

// Consistent error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(`[${res.locals.requestId}] Unhandled error:`, err.message);
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred",
    requestId: res.locals.requestId,
  });
});

app.listen(PORT, () => {
  console.log(`A1Ops API listening on http://localhost:${PORT}`);
});
