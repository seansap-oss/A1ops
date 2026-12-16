import { Router } from "express";
import { LoginPasswordSchema, OtpRequestSchema } from "../schemas/validation.js";

export const authRouter = Router();

// 1. Username/Email + Password Login -> issues HttpOnly, Secure, SameSite cookie
authRouter.post("/login", (req, res) => {
  const parsed = LoginPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Invalid credentials format",
      requestId: res.locals.requestId,
    });
  }

  // Scaffold: verify Argon2id/bcrypt password hash against Supabase `users` table
  const demoPayload = Buffer.from(
    JSON.stringify({
      id: "usr_dev_001",
      role: "developer_super_admin",
      tenantId: null,
    })
  ).toString("base64url");

  res.cookie("a1ops_session", demoPayload, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.json({ status: "authenticated", authMethod: "password" });
});

// 2. Email / Mobile OTP Request (rate-limited at edge)
authRouter.post("/otp/request", (req, res) => {
  const parsed = OtpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Valid email or mobile number required",
      requestId: res.locals.requestId,
    });
  }
  return res.json({ status: "otp_dispatched", ttlSeconds: 300 });
});

// 3. Logout
authRouter.post("/logout", (_req, res) => {
  res.clearCookie("a1ops_session");
  return res.json({ status: "logged_out" });
});
