import { Capacitor } from "@capacitor/core";
import { set, del, entries } from "idb-keyval";
export const demo = (import.meta as any).env.MODE === "demo";
export const mediaUrl = (id: string) =>
  demo ? id : base + "/api/company/media/" + id;
export const native = Capacitor.isNativePlatform();
export const base = native
  ? (import.meta as any).env.VITE_API_ORIGIN || ""
  : "";
export async function api(
  path: string,
  body?: unknown,
  key = crypto.randomUUID() as string,
) {
  if (demo && path !== "pricing")
    return (await import("./demo")).preview(path, body as any, key);
  const response = await fetch(base + "/api/" + path, {
    credentials: "include",
    method: body ? "POST" : "GET",
    headers: body
      ? {
          "Content-Type": body instanceof Blob ? body.type : "application/json",
          "Idempotency-Key": key,
        }
      : {},
    body: body instanceof Blob ? body : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Object.assign(Error(result?.message || "API unavailable"), {
      status: response.status,
    });
  return result;
}
let db: Promise<any> | undefined;
async function open() {
  const { SQLiteConnection, CapacitorSQLite } =
    await import("@capacitor-community/sqlite");
  const conn = await new SQLiteConnection(CapacitorSQLite).createConnection(
    "field",
    false,
    "no-encryption",
    1,
    false,
  );
  await conn.open();
  await conn.execute(
    "create table if not exists pending (id text primary key, payload text)",
  );
  return conn;
}
const sql = () => (db ??= open());
async function drop(id: string) {
  if (native) await (await sql()).run("delete from pending where id=?", [id]);
  else await del(id);
}
async function send(id: string, payload: any) {
  try {
    const result = await api("company/action", payload, id);
    await drop(id);
    return result;
  } catch (e: any) {
    if (e.status >= 400 && e.status < 500) {
      await drop(id);
      throw e;
    }
    throw Error("Saved offline. Reconnect to sync.");
  }
}
export async function act(user: string, payload: unknown) {
  const id = user + "/" + crypto.randomUUID();
  if (native)
    await (
      await sql()
    ).run("insert into pending values(?,?)", [id, JSON.stringify(payload)]);
  else await set(id, payload);
  return send(id, payload);
}
export async function flush(user: string) {
  const rows = native
    ? (
        await (await sql()).query("select * from pending order by rowid")
      ).values.map((r: any) => [r.id, JSON.parse(r.payload)])
    : await entries();
  for (const [id, payload] of rows)
    if (String(id).startsWith(user + "/")) await send(id, payload);
}
