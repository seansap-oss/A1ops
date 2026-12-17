import { mkdir, rename, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import * as push from "web-push";
import { z } from "zod";
import { query, testing, transaction } from "../db.js";
import { check, handle } from "../http.js";
import {
  Desk,
  Workspace,
  applyAccess,
  scope,
  snapshot,
  defaults,
  brief,
  today,
  ist,
} from "./desk.js";
const env = process.env;
export const subscription = handle(async (req, res) => {
  const u = req.user!;
  check(
    u.tenantId && !testing && env.VAPID_PRIVATE_KEY && env.VAPID_PUBLIC_KEY,
    "Web Push is not configured",
    409,
  );
  const input = z
    .object({
      endpoint: z.string().url().max(3000),
      keys: z.object({
        auth: z.string().max(180),
        p256dh: z.string().max(240),
      }),
      remove: z.boolean().optional(),
    })
    .parse(req.body);
  const url = new URL(input.endpoint);
  check(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
      ].includes(url.hostname),
  );
  await transaction(async (q) => {
    await q("select id from tenants where id=$1 for update", [u.tenantId]);
    await q(
      "delete from operations where kind='webpush' and tenant_id=$1 and data->'sub'->>'endpoint'=$2",
      [u.tenantId, input.endpoint],
    );
    if (!input.remove)
      await q(
        "insert into operations(tenant_id,kind,data) values($1,'webpush',$2)",
        [u.tenantId, JSON.stringify({ user: u.id, sub: input, sent: [] })],
      );
  });
  res.json({ ok: true });
});
async function notify(id: string, d: Desk, enabled: boolean) {
  if (
    testing ||
    !env.VAPID_PUBLIC_KEY ||
    !env.VAPID_PRIVATE_KEY ||
    !env.VAPID_SUBJECT
  )
    return;
  const rows = await query(
    "select o.id,o.data,u.role from operations o join users u on u.id::text=o.data->>'user' and u.tenant_id=o.tenant_id and u.is_active where o.tenant_id=$1 and o.kind='webpush'",
    [id],
  );
  for (const row of rows) {
    const { user, sub, sent } = row.data,
      me = d.people.find((x) => x.account === user)?.id || "";
    const full = ["company_owner", "developer_super_admin"].includes(row.role);
    const w: Workspace = {
      id,
      user,
      me,
      full,
      manage: full || (row.role === "ops_manager" && enabled),
      managersEnabled: enabled,
      testing: false,
      name: "",
      logo: "",
      accent: "",
      radio: false,
      cap: 0,
    };
    applyAccess(d, w);
    if (!full && !me) continue;
    const view = scope(d, w);
    const pending = (view.bulletins || [])
      .filter(
        (b) =>
          b.start <= ist() &&
          b.end > ist() &&
          (!b.target ||
            b.target === "all" ||
            b.target === me ||
            (b.target === "managers" && w.manage) ||
            b.target ===
              "dept:" + d.people.find((p) => p.id === me)?.department),
      )
      .map((b) => ({
        id: b.id,
        text: b.text,
        until: b.end,
        tab: "Announcements",
      }));
    if (ist().slice(11) >= (d.storage || defaults).morning)
      pending.push({
        id: "morning-" + today(),
        text: brief(view),
        until: today() + "T23:59",
        tab: "Summary",
      });
    for (const msg of pending) {
      if (sent.includes(msg.id)) continue;
      try {
        await push.sendNotification(
          sub,
          JSON.stringify({
            text: msg.text,
            url: (w.manage ? "/company" : "/app") + "#" + msg.tab,
            tag: msg.id,
          }),
          {
            TTL: Math.max(
              0,
              Math.min(
                86400,
                Math.floor(
                  (Date.parse(msg.until + ":00+05:30") - Date.now()) / 1000,
                ),
              ),
            ),
            timeout: 10000,
            vapidDetails: {
              publicKey: env.VAPID_PUBLIC_KEY,
              privateKey: env.VAPID_PRIVATE_KEY,
              subject: env.VAPID_SUBJECT,
            },
          },
        );
        sent.push(msg.id);
        await query("update operations set data=$1 where id=$2", [
          JSON.stringify({ user, sub, sent: sent.slice(-300) }),
          row.id,
        ]);
      } catch (e: any) {
        if ([404, 410].includes(e.statusCode))
          await query("delete from operations where id=$1", [row.id]);
        break;
      }
    }
  }
}
type Sync = {
  last?: number;
  version?: number;
  google?: number;
  microsoft?: number;
};
export const statuses = new Map<string, string>();
const root =
  env.REPORT_DIR ||
  (testing
    ? join(process.cwd(), ".checks", "reports")
    : join(homedir(), "A1Ops Reports"));
async function atomic(path: string, value: string) {
  await writeFile(path + ".tmp", value, { mode: 0o600 });
  await rename(path + ".tmp", path);
}
export async function saveReports(
  id: string,
  name: string,
  d: Desk,
  base = root,
) {
  const dir = join(base, id),
    plan = d.storage || defaults;
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "sync.json");
  const state: Sync = JSON.parse(
    await readFile(file, "utf8").catch(() => "{}"),
  );
  const body = JSON.stringify(snapshot(d, name), null, 2);
  const now = Date.now();
  if (
    state.version !== d.version ||
    !state.last ||
    now - state.last >= plan.minutes * 60000
  ) {
    await atomic(join(dir, "latest.json"), body);
    state.version = d.version;
  }
  if (!state.last || now - state.last >= plan.minutes * 60000) {
    await atomic(join(dir, today() + ".json"), body);
    state.last = now;
  }
  const status = [
    "Local copy saved · " + ist(new Date(state.last)).replace("T", " "),
  ];
  for (const key of ["google", "microsoft"] as const) {
    const link = plan[key];
    if (!link) continue;
    const google = key === "google",
      label = google ? "Google Drive" : "OneDrive";
    const token = google ? env.REPORT_GOOGLE_TOKEN : env.REPORT_MICROSOFT_TOKEN;
    if (testing || env.REPORT_TENANT !== id || !token) {
      status.push(label + " needs authorization");
      continue;
    }
    if (state[key] && now - state[key]! < plan.minutes * 60000) {
      status.push(label + " · " + ist(new Date(state[key]!)));
      continue;
    }
    try {
      const filename = "A1Ops-" + id + "-" + today() + ".json";
      let response: Response;
      if (google) {
        const folder = new URL(link).pathname.match(/\/folders\/([\w-]+)/)?.[1];
        if (!folder || folder !== env.REPORT_GOOGLE_FOLDER) throw Error();
        const boundary = crypto.randomUUID();
        const metadata = JSON.stringify({ name: filename, parents: [folder] });
        response = await fetch(
          "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "multipart/related; boundary=" + boundary,
            },
            body: [
              "--" + boundary,
              "Content-Type: application/json",
              "",
              "" + metadata,
              "--" + boundary,
              "Content-Type: application/json",
              "",
              body,
              "--" + boundary + "--",
              "",
            ].join("\r\n"),
            signal: AbortSignal.timeout(30000),
          },
        );
      } else {
        if (link !== env.REPORT_ONEDRIVE_LINK || !env.REPORT_ONEDRIVE_FOLDER)
          throw Error();
        response = await fetch(
          "https://graph.microsoft.com/v1.0/me/drive/items/" +
            encodeURIComponent(env.REPORT_ONEDRIVE_FOLDER) +
            ":/" +
            filename +
            ":/content",
          {
            method: "PUT",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body,
            signal: AbortSignal.timeout(30000),
          },
        );
      }
      if (!response.ok) throw Error();
      state[key] = now;
      status.push(label + " synced");
    } catch {
      status.push(label + " pending retry");
    }
  }
  await atomic(file, JSON.stringify(state));
  statuses.set(id, status.join(" · "));
}
let running = false;
export async function deliverDesk() {
  if (running) return;
  running = true;
  try {
    const rows = await query(
      "select o.tenant_id id,o.data,t.company_name,t.enabled_features from operations o join tenants t on t.id=o.tenant_id where o.kind='desk' and t.plan_status in ('active','trial') and (subscription_expires_at is null or subscription_expires_at>now())",
    );
    for (const row of rows) {
      await saveReports(row.id, row.company_name, row.data).catch(() =>
        statuses.set(row.id, "Local write failed · check REPORT_DIR"),
      );
      await notify(
        row.id,
        row.data,
        row.enabled_features.branding?.manager !== false,
      ).catch(() => console.error("Push delivery pending"));
    }
  } finally {
    running = false;
  }
}
