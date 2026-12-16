import { Router, Response, Request } from "express";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { query, testing } from "../db.js";
import { handle, check, label } from "../http.js";
import { requireAuth } from "../middleware/auth.js";
export const authRouter = Router();
const options = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};
const provider = (req: Request, res: Response) => {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = process.env;
  check(url && key, "Identity provider unavailable", 503);
  return createClient(url, key, {
    auth: {
      flowType: "pkce",
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (k) =>
          k.endsWith("code-verifier") ? req.cookies.verifier : null,
        setItem: (k, v) => {
          if (k.endsWith("code-verifier"))
            res.cookie("verifier", v, { ...options, maxAge: 300000 });
        },
        removeItem: (k) => {
          if (k.endsWith("code-verifier")) res.clearCookie("verifier", options);
        },
      },
    },
  });
};
async function issue(res: Response, subject?: string) {
  check(subject, "Invalid credentials", 401);
  const token = randomBytes(32).toString("hex");
  const rows = await query(
    "insert into sessions(user_id,token_hash,expires_at) select id,$1,now()+interval '8 hours' from users where auth_id=$2 and is_active returning id",
    [createHash("sha256").update(token).digest("hex"), subject],
  );
  check(rows.length, "Account not provisioned");
  res.cookie("a1ops_session", token, { ...options, maxAge: 28800000 });
}
authRouter.get(
  "/me",
  requireAuth,
  handle(async (req, res) => res.json({ ...req.user, testing })),
);
authRouter.post(
  "/login",
  handle(async (req, res) => {
    const { email, password } = z
      .object({ email: label, password: z.string().min(8).max(256) })
      .parse(req.body);
    const address = email.includes("@")
      ? email
      : (await query("select email from users where username=$1", [email]))[0]
          ?.email;
    check(address, "Invalid credentials", 401);
    const { data } = await provider(req, res).auth.signInWithPassword({
      email: address,
      password,
    });
    await issue(res, data.user?.id);
    res.json({ ok: true });
  }),
);
const contact = (identifier: unknown) => {
  const value = z
    .union([z.email(), z.string().regex(/^\+[1-9]\d{7,14}$/)])
    .parse(identifier);
  return value.includes("@") ? { email: value } : { phone: value };
};
authRouter.post(
  "/otp/request",
  handle(async (req, res) => {
    const { error } = await provider(req, res).auth.signInWithOtp({
      ...contact(req.body.identifier),
      options: { shouldCreateUser: false },
    });
    check(!error, "Unable to request code", 400);
    res.json({ ok: true });
  }),
);
authRouter.post(
  "/otp/verify",
  handle(async (req, res) => {
    const c = contact(req.body.identifier),
      token = z
        .string()
        .regex(/^\d{6}$/)
        .parse(req.body.token);
    const { data } = await provider(req, res).auth.verifyOtp(
      c.email
        ? { email: c.email, token, type: "email" }
        : { phone: c.phone!, token, type: "sms" },
    );
    await issue(res, data.user?.id);
    res.json({ ok: true });
  }),
);
authRouter.get(
  "/google",
  handle(async (req, res) => {
    const { data } = await provider(req, res).auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo:
          (process.env.CORS_ORIGIN || "http://localhost:5173").split(",")[0] +
          "/api/auth/callback",
      },
    });
    check(data.url, "Google unavailable", 503);
    res.redirect(data.url);
  }),
);
authRouter.get(
  "/callback",
  handle(async (req, res) => {
    const { data } = await provider(req, res).auth.exchangeCodeForSession(
      z.string().parse(req.query.code),
    );
    await issue(res, data.user?.id);
    res.redirect("/");
  }),
);
authRouter.post(
  "/logout",
  handle(async (req, res) => {
    await query("delete from sessions where token_hash=$1", [
      createHash("sha256")
        .update(req.cookies.a1ops_session || "")
        .digest("hex"),
    ]);
    res.clearCookie("a1ops_session", options).json({ ok: true });
  }),
);
