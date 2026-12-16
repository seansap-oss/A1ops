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

/**
 * Verifies HttpOnly session cookie.
 * In production, replace demo header fallback with Supabase session lookup.
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const sessionCookie = req.cookies?.a1ops_session;
  if (!sessionCookie) {
    return res.status(401).json({
      code: "UNAUTHORIZED",
      message: "Authentication required",
      requestId: res.locals.requestId,
    });
  }

  // Scaffold decoder: wire to hashed DB session lookup in Supabase
  try {
    const parsed = JSON.parse(Buffer.from(sessionCookie, "base64url").toString("utf8"));
    req.user = {
      id: parsed.id,
      role: parsed.role,
      tenantId: parsed.tenantId ?? null,
    };
    return next();
  } catch {
    return res.status(401).json({
      code: "INVALID_SESSION",
      message: "Session expired or invalid",
      requestId: res.locals.requestId,
    });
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
