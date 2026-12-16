import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { readFileSync } from "node:fs";
import { calculateMeteredPrice } from "./services/pricingService.js";
export const testing =
  process.env.NODE_ENV !== "production" &&
  (process.env.AUTH_ENFORCE ?? "false") === "false";
if (testing && process.env.DATABASE_URL)
  throw Error(
    "Testing requires isolated local data. Set AUTH_ENFORCE=true for Postgres.",
  );
export type Query = (sql: string, args?: unknown[]) => Promise<any[]>;
const pool = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
  : null;
const local = pool
  ? null
  : new PGlite(process.env.LOCAL_DB || (testing ? "./.local-db" : "memory://"));
export const query: Query = async (sql, args = []) =>
  pool
    ? (await pool.query(sql, args)).rows
    : (await local!.query(sql, args)).rows;
export async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  if (local)
    return local.transaction((tx) =>
      fn(async (s, a) => (await tx.query(s, a)).rows),
    );
  const client = await pool!.connect();
  try {
    await client.query("begin");
    const result = await fn(async (s, a) => (await client.query(s, a)).rows);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}
export const demo = "11111111-1111-4111-8111-111111111111";
export const tester = "22222222-2222-4222-8222-222222222222";
export async function init() {
  if (!local) return;
  if (!(await query("select to_regclass('public.tenants') as name"))[0].name) {
    await local.transaction(async (tx) => {
      for (const name of ["0001_initial_schema", "0002_operations"])
        await tx.exec(
          readFileSync(
            "../../supabase/migrations/" + name + ".sql",
            "utf8",
          ).replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ""),
        );
    });
  }
  if (!testing || (await query("select id from tenants limit 1")).length)
    return;
  await transaction(async (q) => {
    const features = {
      gps_lock_fleet: true,
      walkie_talkie_audio: true,
      whatsapp_cloud_api: true,
      ai_voice_assistant: true,
      gst_nil_filing: true,
    };
    for (const [i, name] of [
      "Heavy Parts & Fleet Co.",
      "Metro Service Hub",
      "Solo Contractor Studio",
      "Northstar Logistics",
      "Apex Earthmovers",
      "Valley Auto Works",
    ].entries()) {
      const maxStaff = [42, 18, 2, 32, 26, 12][i],
        maxBranches = [4, 2, 1, 3, 3, 2][i],
        billingCycle = (["monthly", "yearly", "weekly"] as const)[i % 3];
      const slug = i
        ? name.toLowerCase().replaceAll(" ", "-")
        : "heavy-parts-co";
      await q(
        "insert into tenants(id,slug,company_name,owner_email,max_staff,max_branches,billing_cycle,plan_status,enabled_features,computed_price_inr,pinned_release_id) select $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,id from release_versions where channel=$11",
        [
          i ? crypto.randomUUID() : demo,
          slug,
          name,
          "ops@" + slug + ".example",
          maxStaff,
          maxBranches,
          billingCycle,
          i === 2 ? "trial" : "active",
          JSON.stringify(features),
          calculateMeteredPrice({
            maxStaff,
            maxBranches,
            billingCycle,
            features,
          }).cycleTotalInr,
          i === 2 ? "beta" : "stable",
        ],
      );
    }
    await q(
      "insert into users(id,tenant_id,full_name,role) values($1,$2,'Local operator','company_owner')",
      [tester, demo],
    );
    const [part] = await q(
      "insert into parts_catalog(tenant_id,sku_code,category,part_name,unit_price_inr,qr_payload) values($1,'BT-210','Excavator','Bucket Teeth',1250,'BT-210') returning id",
      [demo],
    );
    for (const [i, name] of [
      "Vic Avenue Hub",
      "Airport Road Store",
      "Bypass Workshop",
      "West Depot",
    ].entries()) {
      const [b] = await q(
        "insert into branches(tenant_id,branch_number,branch_name) values($1,$2,$3) returning id",
        [demo, i + 1, name],
      );
      await q(
        "insert into branch_inventory(tenant_id,branch_id,part_id,bin_location,qty_on_hand) values($1,$2,$3,'A-12',$4)",
        [demo, b.id, part.id, 24 - i * 4],
      );
      await q(
        "insert into operations(tenant_id,kind,data) values($1,'task',$2)",
        [
          demo,
          JSON.stringify({
            branch: b.id,
            title: [
              "Deliver hydraulic seal kits",
              "Inspect loader linkage",
              "Repair boom cylinder",
              "Collect replacement filters",
            ][i],
            staff: ["A. Singh", "M. Devi", "J. Roy", "P. Das"][i],
            time: "1" + i + ":30",
            date: new Date().toISOString().slice(0, 10),
            km: 5 + i * 3,
            status: i === 0 ? "In transit" : "Pending",
          }),
        ],
      );
    }
  });
}
