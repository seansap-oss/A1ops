import type { RequestHandler, Response } from "express";
import type { AuthenticatedRequest } from "./middleware/auth.js";
import { z } from "zod";
export function check(
  condition: unknown,
  message = "Access denied",
  status = 403,
): asserts condition {
  if (!condition) throw Object.assign(Error(message), { status, public: true });
}
export const handle =
  (
    fn: (req: AuthenticatedRequest, res: Response) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    fn(req, res).catch(next);
  };
export const uuid = z.string().uuid();
export const label = z.string().trim().min(1).max(160);
