import assert from "node:assert/strict";
import { once } from "node:events";
Object.assign(process.env, {
  PORT: "0",
  NODE_ENV: "test",
  LOCAL_DB: "memory://",
  AUTH_ENFORCE: String(process.argv.includes("--secure")),
  DATABASE_URL: "",
  SUPABASE_ANON_KEY: "",
  CORS_ORIGIN: "http://localhost:5173",
});
const { server } = await import("../src/index.ts");
if (!server.listening) await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const request = async (path, body, key = crypto.randomUUID(), status = 200) => {
  const r = await fetch(base + "/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": key,
      Cookie:
        "a1ops_session=" +
        Buffer.from(JSON.stringify({ role: "developer_super_admin" })).toString(
          "base64url",
        ),
    },
    body: JSON.stringify(body),
  });
  const result = await r.json();
  assert.equal(
    r.status,
    status,
    path + " " + JSON.stringify(result).slice(0, 140),
  );
  return result;
};
try {
  const health = await fetch(base + "/health");
  assert.equal(health.status, 200);
  for (const k of [
    "content-security-policy",
    "strict-transport-security",
    "referrer-policy",
    "x-content-type-options",
  ])
    assert(health.headers.has(k));
  if (process.argv.includes("--secure")) {
    for (const path of [
      "company/desk",
      "dev-admin/tenants",
      "company/state",
      "auth/me",
    ])
      await request(path, undefined, "k", 401);
    await request(
      "auth/login",
      { email: "test@example.com", password: "password" },
      "k",
      503,
    );
    console.log("Auth enforcement, forged cookie rejection and headers passed");
  } else {
    const state = () => request("company/state");
    {
      const desk = await request("company/desk");
      assert.equal(desk.people.length, 42);
      assert(!(await state()).events.some((e) => e.kind === "desk"));
      await request(
        "company/desk",
        { version: 0, kind: "save", node: { ...desk.people[0], parent: "p1" } },
        "cycle",
        409,
      );
      const move = {
        version: 0,
        kind: "move",
        points: [{ id: "root", x: -1350, y: 5000 }],
      };
      await request("company/desk", move);
      assert.equal((await request("company/desk")).people[0].x, -1350);
      await request("company/desk", move, "stale", 409);
      const { scope, change } = await import("../src/services/desk.ts");
      const worker = {
        ...desk.workspace,
        full: false,
        manage: false,
        me: "p1",
      };
      assert.equal(scope(desk, worker).people.length, 1);
      assert.equal(scope(desk, worker).people[0].pay, 0);
      assert.throws(() => change(desk, worker, move));
      const update = {
        version: 0,
        kind: "update",
        person: "p1",
        job: "j1",
        status: "Completed",
        text: "Done",
      };
      assert.throws(() => change(desk, worker, update));
      change(desk, worker, { ...update, lat: 24.8, lng: 93.9 });
      assert.equal(desk.log[0].lat, 24.8);
      console.log("Hierarchy, conflicts, scope and GPS passed");
      const endpoint = "company/desk";
      let current = await request(endpoint);
      const apply = async (a) =>
        (current = await request(endpoint, { ...a, version: current.version }));
      const node = (id) => current.people.find((p) => p.id === id);
      await apply({ kind: "save", node: { ...node("g0"), color: "#125444" } });
      assert.equal(node("p0").tint, "#125444");
      await apply({ kind: "save", node: { ...node("p0"), color: "#ff0055" } });
      await apply({ kind: "save", node: { ...node("g0"), color: "#225599" } });
      assert.equal(node("p0").tint, "#ff0055");
      await apply({ kind: "save", node: node("g0"), apply: true });
      assert.equal(node("p0").tint, "#225599");
      await apply({
        kind: "reminder",
        title: "Private",
        date: "2026-12-17",
        time: "09:30",
        repeat: "Weekly",
      });
      assert.equal(
        scope(current, { ...worker, user: "other" }).reminders.length,
        0,
      );
      await apply({ kind: "brand", name: "New brand" });
      const branchId = current.workspace.locations[0].id;
      await apply({ kind: "link", branch: branchId, brand: "New brand" });
      assert.equal(current.mapping[branchId], "New brand");
      await request(
        endpoint,
        {
          version: current.version,
          kind: "location",
          name: "Excess",
          brand: "New brand",
        },
        "limit",
        409,
      );
      console.log("Inherited colors, reminders, brands and limits passed");
      const { applyAccess, daily, brief } =
        await import("../src/services/desk.ts");
      await apply({
        kind: "access",
        person: "p1",
        manager: false,
        modules: ["Jobs", "Chat", "My pay"],
      });
      for (const person of ["l1", "l2"])
        await apply({
          kind: "access",
          person,
          manager: true,
          modules: ["Jobs", "Chat", "Announcements"],
        });
      await request(
        endpoint,
        {
          version: current.version,
          kind: "access",
          person: "p2",
          manager: true,
          modules: ["Jobs"],
        },
        "managerlimit",
        409,
      );
      await apply({
        kind: "announcement",
        mode: "Both",
        text: "Shift change",
        target: "p1",
        color: "#123456",
        start: "2026-01-01T08:00",
        end: "2099-01-01T08:00",
      });
      await apply({
        kind: "slip",
        person: "p1",
        month: "2026-11",
        extra: 100,
        deductions: 0,
      });
      await apply({ kind: "chat", to: "p1", text: "Private" });
      await apply({
        kind: "assign",
        person: "",
        title: "Needs driver",
        place: "Imphal",
        date: "2026-11-15",
        time: "11:00",
        detail: "",
        branch: "",
      });
      const first = { ...worker, testing: false },
        other = { ...first, me: "p2" };
      applyAccess(current, first);
      assert.equal(scope(current, first).slips.length, 1);
      assert.equal(scope(current, other).slips.length, 0);
      assert.equal(scope(current, other).messages.length, 0);
      assert.equal(scope(current, other).bulletins.length, 0);
      assert.equal(scope(current, first).messages[0].text, "Private");
      assert.equal(scope(current, first).people.length, 1);
      assert.throws(() =>
        change(current, first, {
          kind: "report",
          text: "Denied",
          version: current.version,
        }),
      );
      assert.equal(daily(current)[3][1].length, 1);
      assert.equal(daily(scope(current, first))[3][1].length, 0);
      const { saveReports } = await import("../src/services/delivery.ts");
      const { mkdtemp, readFile } = await import("node:fs/promises");
      const { tmpdir } = await import("node:os");
      const root = await mkdtemp(tmpdir() + "/a1ops-test-");
      await saveReports("test", "Example", current, root);
      const report = JSON.parse(
        await readFile(root + "/test/latest.json", "utf8"),
      );
      assert.equal(report.summary, brief(current));
      assert(!report.messages && !report.slips && !report.staff[0].account);
      console.log(
        "Manager seats, personal pay, targeted notices, private chat, unassigned work and disk archive passed",
      );
    }
    const run = (...args) => request("company/action", ...args);
    const s = await state(),
      p = s.parts[0],
      branch = p.branch_id;
    const stock = async () =>
      (await state()).parts.find(
        (x) => x.branch_id === branch && x.id === p.id,
      );
    const a = { kind: "reserve", branch, part: p.id, customer: "Test", qty: 2 };
    const { id } = await run(a);
    assert.equal((await stock()).qty_reserved, 2);
    assert.equal((await stock()).qty_on_hand, p.qty_on_hand);
    const pay = { kind: "pay", id, method: "upi", interstate: false };
    await run(pay, "early", 409);
    await run({ kind: "complete", id });
    assert.equal((await stock()).qty_on_hand, p.qty_on_hand);
    const [first, second] = await Promise.all([
      run(pay, "pay"),
      run(pay, "pay"),
    ]);
    assert.equal(first.id, second.id);
    assert.equal(+first.total_payable_inr, 2950);
    await run(pay, "again", 409);
    await run({ ...pay, method: "credit" }, "pay", 409);
    assert.equal((await stock()).qty_on_hand, p.qty_on_hand - 2);
    assert.equal((await stock()).qty_reserved, 0);
    const month = new Date()
      .toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" })
      .slice(0, 7);
    await run({ kind: "nil", month }, "nil", 409);
    assert.equal(
      (await request("company/month", { month, itc: 100 }))["Net payable"],
      350,
    );
    const move = await run({
      kind: "transfer",
      part: p.id,
      branch,
      to: s.branches.find((b) => b.id !== branch).id,
      qty: 1,
      staff: "A",
    });
    await run({ kind: "receive", id: move.id });
    await run({ kind: "receive", id: move.id }, "duplicate", 409);
    assert.equal((await stock()).qty_on_hand, p.qty_on_hand - 3);
    const { tenants } = await request("dev-admin/tenants");
    const tenant = tenants.find((t) => t.slug === s.tenant.slug);
    const handshake = () =>
      request("apk/handshake", {
        tenantSlug: tenant.slug,
        installedVersion: "1.0.2",
        gpsEnabled: true,
        deviceUuid: crypto.randomUUID(),
      });
    assert((await handshake()).decision.allowed);
    await request("dev-admin/tenants", { ...tenant, apkLoginEnabled: false });
    assert.equal((await handshake()).decision.allowed, false);
    await request("dev-admin/tenants", {
      ...tenant,
      id: undefined,
      slug: "example-co",
      planStatus: "trial",
    });
    console.log(
      "Database, payments, idempotency, transfers, GST, provisioning and APK controls passed",
    );
  }
} finally {
  server.close();
}
