import { z } from "zod";
import { label, uuid, check } from "../http.js";
const branch = uuid,
  qty = z.number().int().positive().max(100000);
export const action = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("branch"), name: label }),
  z.object({
    kind: z.literal("part"),
    branch,
    sku: label,
    name: label,
    category: label,
    bin: label,
    price: z.number().positive().max(99999),
    rate: z.number().min(0).max(28),
    qty,
  }),
  z.object({
    kind: z.literal("audit"),
    branch,
    part: uuid,
    count: z.number().int().nonnegative(),
  }),
  z.object({
    kind: z.literal("transfer"),
    branch,
    part: uuid,
    to: uuid,
    staff: label,
    qty,
  }),
  z.object({ kind: z.literal("receive"), id: uuid }),
  z.object({
    kind: z.literal("reserve"),
    branch,
    part: uuid,
    customer: label,
    qty,
  }),
  z.object({ kind: z.literal("complete"), id: uuid }),
  z.object({
    kind: z.literal("pay"),
    id: uuid,
    method: z.enum(["cash", "upi", "credit"]),
    interstate: z.boolean(),
  }),
  z.object({
    kind: z.literal("task"),
    branch,
    title: label,
    date: z.iso.date(),
    time: label,
    staff: label,
    km: z.number().nonnegative(),
  }),
  z.object({
    kind: z.literal("advance"),
    id: uuid,
    proof: uuid.optional(),
    signature: label.optional(),
  }),
  z.object({
    kind: z.literal("gps"),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    speed: z.number().nonnegative(),
  }),
  z.object({ kind: z.literal("alert") }),
  z.object({ kind: z.literal("custom") }),
  z.object({
    kind: z.literal("nil"),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  }),
  z.object({
    kind: z.literal("broadcast"),
    media: uuid,
    targets: z.array(label).min(1).max(20),
    text: z.string().max(2000),
  }),
  z.object({ kind: z.literal("read"), id: uuid }),
  z.object({ kind: z.literal("attach"), id: uuid, media: uuid }),
  z.object({
    kind: z.literal("draft"),
    channel: z.enum(["Email", "WhatsApp", "Missed call"]),
    recipient: label,
    text: z.string().min(1).max(4000),
  }),
  z.object({
    kind: z.literal("review"),
    id: uuid,
    approve: z.boolean(),
    text: z.string().min(1).max(4000),
  }),
]);
export type Action = z.infer<typeof action>;
const roles: Partial<Record<Action["kind"], string[]>> = {
  branch: ["company_owner"],
  custom: ["company_owner"],
  task: ["ops_manager"],
  part: ["stock_tech", "branch_lead", "ops_manager"],
  transfer: ["ops_manager", "branch_lead", "stock_tech"],
  audit: ["stock_tech", "branch_lead", "ops_manager"],
  receive: ["driver", "branch_lead", "stock_tech"],
  reserve: ["mechanic", "branch_lead", "pos_cashier"],
  complete: ["mechanic", "branch_lead", "pos_cashier"],
  pay: ["branch_lead", "pos_cashier"],
  nil: ["company_owner", "accountant"],
  review: ["company_owner", "ops_manager"],
  draft: [
    "company_owner",
    "ops_manager",
    "pos_cashier",
    "branch_lead",
    "accountant",
  ],
  advance: ["driver", "mechanic", "ops_manager", "branch_lead"],
  attach: ["mechanic", "branch_lead"],
};
export function authorize(
  kind: Action["kind"],
  role: string,
  testing: boolean,
) {
  if (testing) return;
  const allowed = roles[kind];
  check(
    !allowed ||
      allowed.includes(role) ||
      (role === "company_owner" && kind !== "pay"),
  );
}
const transitions = {
  intake: "in_progress",
  in_progress: "completed_pending_pos",
  completed_pending_pos: "paid_stock_deducted",
  draft: "paid",
  paid: "gst_filed",
};
export function next(current: string, expected: keyof typeof transitions) {
  check(current === expected, "State changed. Refresh before continuing.", 409);
  return transitions[expected];
}
