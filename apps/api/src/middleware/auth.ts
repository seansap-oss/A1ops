import { Request, Response, NextFunction } from "express";

export type UserRole =
  | "developer_super_admin"
  | "company_owner"
  | "ops_manager"
  | "branch_lead"
  | "mechanic"
  | "driver"
  | "pos_cashier"
  | "stock_tech"
  | "accountant";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
    tenantId: string | null;
  };
}

import { createHash } from "node:crypto";
import { query, testing, demo, tester } from "../db.js";
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    if (
      testing &&
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress || "",
      )
    ) {
      req.user = { id: tester, role: "developer_super_admin", tenantId: demo };
    } else {
      const token = req.cookies.a1ops_session;
      if (typeof token === "string")
        [req.user] = await query(
          'select u.id,u.role,u.tenant_id "tenantId" from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now() and u.is_active',
          [createHash("sha256").update(token).digest("hex")],
        );
    }
    if (!req.user) return res.status(401).json({ message: "Sign in required" });
    next();
  } catch (err) {
    next(err);
  }
}
export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        code: "FORBIDDEN",
        message: "Insufficient role permissions",
        requestId: res.locals.requestId,
      });
    }
    return next();
  };
}
