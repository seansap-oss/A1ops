import { ist, initial, scope, change, Desk } from "../../api/src/services/desk";
// The hosted walkthrough has no connection to a real tenant or session.
// Keep demo data in this tab and keep microphone and GPS data in memory.
import { INITIAL_TENANTS, INITIAL_APK_RELEASES } from "./data/mockSeed";
import { calculateMeteredPrice } from "../../api/src/services/pricingService";
import { calculateGst } from "../../api/src/services/gstService";
type Row = Record<string, any>;
const storeKey = "a1ops-demo-v2";
const branches = [
  "Vic Avenue Hub",
  "Airport Road Store",
  "Bypass Workshop",
  "West Depot",
].map((branch_name, i) => ({
  id: String(i + 1),
  branch_name,
  branch_number: i + 1,
}));
const now = () => new Date().toISOString();
const seed = {
  tenants: INITIAL_TENANTS.map((t) => ({
    ...t,
    price: calculateMeteredPrice(t).cycleTotalInr,
  })),
  releases: INITIAL_APK_RELEASES.map((r) => ({
    ...r,
    tag: r.channel,
    downloadUrl: "",
  })),
  devices: [],
  tenant: {
    company_name: INITIAL_TENANTS[0].companyName,
    enabled_features: INITIAL_TENANTS[0].features,
  },
  user: "demo",
  branches,
  parts: branches.map((b) => ({
    id: "teeth",
    branch_id: b.id,
    sku_code: "BT-210",
    part_name: "Bucket Teeth",
    bin_location: "A-12",
    category: "Excavator",
    qty_on_hand: 24,
    qty_reserved: 0,
    unit_price_inr: 1250,
    gst_rate_pct: 18,
  })),
  jobs: [],
  invoices: branches
    .flatMap((b, i) =>
      Array.from({ length: 14 }, (_, day) => {
        const g = calculateGst(
          1250 * (1 + ((day * 3 + i * 2) % 9)),
          18,
          false,
          false,
        );
        return {
          id: "sample-" + i + "-" + day,
          branch_id: b.id,
          payment_method: "Demo POS",
          created_at: new Date(Date.now() - day * 86400000).toISOString(),
          total_payable_inr: g.totalPayableInr,
          ...g,
        };
      }),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  filings: [],
  events: branches.map((b, i) => ({
    id: b.id,
    kind: "task",
    created_at: now(),
    data: {
      branch: b.id,
      title: [
        "Deliver hydraulic seal kits",
        "Inspect loader linkage",
        "Repair boom cylinder",
        "Collect replacement filters",
      ][i],
      staff: ["A. Singh", "M. Devi", "J. Roy", "P. Das"][i],
      time: "1" + i + ":30",
      date: now().slice(0, 10),
      km: 5 + i * 3,
      status: i ? "Pending" : "In transit",
    },
  })),
};
const data: Row =
  JSON.parse(sessionStorage.getItem(storeKey) || "null") || seed;
const audio: Row[] = [],
  gps: Row[] = [];
const fixes = new Map<string, { lat: number; lng: number }>();
const processed = new Map<string, Row>();
function check(
  ok: unknown,
  message = "Unavailable in the web demo",
): asserts ok {
  if (!ok) throw Object.assign(Error(message), { status: 400 });
}
function action(a: Row, id: string) {
  const job = data.jobs.find((j: Row) => j.id === a.id);
  const part = data.parts.find(
    (p: Row) =>
      p.id === (job?.part_id || a.part) &&
      p.branch_id === (job?.branch_id || a.branch),
  );
  const event = data.events.find((e: Row) => e.id === a.id);
  const record = (d: Row) =>
    data.events.unshift({ kind: a.kind, id, created_at: now(), data: d });
  switch (a.kind) {
    case "branch":
      check(
        a.name &&
          data.branches.length <
            data.tenants.find((t: Row) => t.id === "ten_1").maxBranches,
      );
      data.branches.push({
        id,
        branch_number: data.branches.length + 1,
        branch_name: a.name,
      });
      break;
    case "custom":
      data.tenant.custom_build_requested = true;
      data.tenants[0].requested = true;
      break;
    case "task":
      record({ ...a, status: "Pending" });
      break;
    case "advance":
      check(event);
      event.data.status =
        event.data.status === "Pending" ? "In transit" : "Completed";
      break;
    case "part":
      check(!data.parts.some((p: Row) => p.sku_code === a.sku), "SKU exists");
      data.parts.unshift({
        id,
        branch_id: a.branch,
        sku_code: a.sku,
        part_name: a.name,
        category: a.category,
        qty_on_hand: a.qty,
        qty_reserved: 0,
        bin_location: a.bin,
        unit_price_inr: a.price,
        gst_rate_pct: a.rate,
      });
      break;
    case "audit":
      record({ ...a, difference: a.count - part.qty_on_hand });
      break;
    case "transfer":
    case "reserve":
      check(
        part &&
          Number.isInteger(a.qty) &&
          a.qty > 0 &&
          a.qty <= part.qty_on_hand - part.qty_reserved,
        "Check stock and quantity",
      );
      part.qty_reserved += a.qty;
      if (a.kind === "transfer") record({ ...a, status: "In transit" });
      else
        data.jobs.unshift({
          id,
          branch_id: a.branch,
          part_id: a.part,
          quantity: a.qty,
          customer_name: a.customer,
          job_code: id.slice(0, 8),
          status: "in_progress",
        });
      break;
    case "receive": {
      check(event?.data.status === "In transit");
      const d = event.data,
        source = data.parts.find(
          (p: Row) => p.id === d.part && p.branch_id === d.branch,
        ),
        dest = data.parts.find(
          (p: Row) => p.id === d.part && p.branch_id === d.to,
        );
      source.qty_reserved -= d.qty;
      source.qty_on_hand -= d.qty;
      if (dest) dest.qty_on_hand += d.qty;
      else
        data.parts.push({
          ...source,
          branch_id: d.to,
          qty_reserved: 0,
          qty_on_hand: d.qty,
        });
      d.status = "Received";
      break;
    }
    case "complete":
      check(job?.status === "in_progress");
      job.status = "completed_pending_pos";
      break;
    case "pay": {
      check(job?.status === "completed_pending_pos");
      const g = calculateGst(
        part.unit_price_inr * job.quantity,
        part.gst_rate_pct,
        a.interstate,
        false,
      );
      part.qty_on_hand -= job.quantity;
      part.qty_reserved -= job.quantity;
      job.status = "paid_stock_deducted";
      const invoice = {
        id,
        branch_id: job.branch_id,
        workshop_job_id: job.id,
        payment_method: a.method,
        total_payable_inr: g.totalPayableInr,
        created_at: now(),
        ...g,
      };
      data.invoices.unshift(invoice);
      data.filings = data.filings.filter(
        (f: Row) => f.filing_month !== now().slice(0, 7),
      );
      return invoice;
    }
    case "nil":
      check(!data.invoices.some((i: Row) => i.created_at.startsWith(a.month)));
      data.filings.push({ filing_month: a.month, is_nil_filing: true });
      break;
    case "draft":
      record({ ...a, status: "Review" });
      break;
    case "review":
      event.data = {
        ...event.data,
        text: a.text,
        status: a.approve ? "Approved in demo" : "Dismissed",
      };
      break;
    case "broadcast":
      audio.unshift({
        id,
        created_at: now(),
        sender: "demo",
        target_scope: a.targets,
        english_transcript: a.text,
        opus_storage_key: a.media,
        read_receipts: {},
      });
      break;
    case "read":
      audio.find((m) => m.id === a.id)!.read_receipts.demo = true;
      break;
    case "gps":
      gps[0] = {
        id,
        latitude: a.lat,
        longitude: a.lng,
        speed_kmh: a.speed,
        recorded_at: now(),
      };
      break;
    case "alert":
      record({ status: "GPS unavailable" });
      break;
    case "attach":
      check(job);
      break;
    default:
      check(false);
  }
  return { id };
}
export function preview(path: string, a: Row | undefined, key: string) {
  if (path.startsWith("company/desk")) {
    const id =
        new URL(path, location.origin).searchParams.get("tenant") || "ten_1",
      t = data.tenants.find((t: Row) => t.id === id);
    check(
      t && ["active", "trial"].includes(t.planStatus),
      "Workspace inactive",
    );
    const d: Desk =
      JSON.parse(sessionStorage.getItem("org:" + id) || "null") ||
      initial(id === "ten_1", t.companyName);
    const rows: Row[] =
      id === "ten_1" ? data.branches : (data["locations" + id] ??= []);
    const locations = rows.map((b) => ({ id: b.id, name: b.branch_name }));
    const w = {
      user: "demo",
      managerLimit: t.branding?.managers ?? 2,
      managersEnabled: t.branding?.manager !== false,
      locations,
      limit: t.maxBranches,
      sales:
        id === "ten_1"
          ? data.invoices.map((i: Row) => ({
              id: i.id,
              branch: i.branch_id,
              date: ist(new Date(i.created_at)).slice(0, 10),
              amount: i.total_payable_inr,
              kind: "POS",
              department: "Sales",
              note: i.payment_method,
            }))
          : [],
      id,
      name: t.companyName,
      cap: t.maxStaff,
      logo: t.branding?.logo || "",
      accent: t.branding?.accent || "#3259e8",
      radio: t.features.walkie_talkie_audio,
      manage: true,
      full: true,
      me: "",
      testing: true,
    };
    if (id === "ten_1" && !d.slips && d.people.some((p) => p.id === "p1"))
      d.slips = [
        {
          person: "p1",
          month: ist().slice(0, 7),
          base: 24500,
          extra: 3900,
          deductions: 0,
        },
      ];
    if (a?.kind === "location") {
      check(
        rows.length < t.maxBranches &&
          a.name?.trim() &&
          !rows.some(
            (x) => x.branch_name.toLowerCase() === a.name.trim().toLowerCase(),
          ),
        "Check location name or subscription limit",
      );
      const branch = crypto.randomUUID();
      locations.push({ id: branch, name: a.name.trim() });
      change(d, w, { ...a, kind: "link", branch });
      rows.push({
        id: branch,
        branch_name: a.name.trim(),
        branch_number: rows.length + 1,
      });
      sessionStorage.setItem(storeKey, JSON.stringify(data));
    } else if (a) {
      change(d, w, a);
      if (a.kind === "capacity") {
        t.capacity = d.request;
        sessionStorage.setItem(storeKey, JSON.stringify(data));
      }
    }
    for (const row of d.log) {
      if (row.lat != null && row.lng != null)
        fixes.set(row.id, { lat: row.lat, lng: row.lng });
      else Object.assign(row, fixes.get(row.id));
    }
    sessionStorage.setItem(
      "org:" + id,
      JSON.stringify(d, (key, v) =>
        key === "lat" || key === "lng" ? undefined : v,
      ),
    );
    return scope(d, w);
  }
  if (path === "auth/me")
    return { testing: true, role: "developer_super_admin" };
  if (path === "company/media") {
    check(a instanceof Blob);
    return { id: URL.createObjectURL(a) };
  }
  if (!a) return structuredClone({ ...data, audio, gps });
  if (path === "company/month") {
    const rows = data.invoices.filter((i: Row) =>
      i.created_at.startsWith(a.today ? now().slice(0, 10) : a.month),
    );
    const sum = (k: string) =>
      Number(rows.reduce((s: number, i: Row) => s + i[k], 0).toFixed(2));
    return {
      Taxable: sum("taxableAmountInr"),
      CGST: sum("cgstInr"),
      SGST: sum("sgstInr"),
      IGST: sum("igstInr"),
      Output: sum("totalGstInr"),
      "Net payable": Math.max(0, sum("totalGstInr") - a.itc),
    };
  }
  if (processed.has(key)) return processed.get(key);
  const id = crypto.randomUUID();
  let result: Row = { id };
  if (path === "dev-admin/tenants") {
    check(
      a.companyName &&
        a.ownerEmail &&
        a.slug &&
        a.maxStaff > 0 &&
        a.maxBranches > 0,
      "Check workspace details",
    );
    const t = {
      ...a,
      id: a.id || id,
      price: calculateMeteredPrice(a as (typeof INITIAL_TENANTS)[number])
        .cycleTotalInr,
    };
    const org =
      JSON.parse(sessionStorage.getItem("org:" + t.id) || "null") ||
      initial(t.id === "ten_1");
    check(
      org.people.filter((p: Row) => p.kind === "person").length <= a.maxStaff,
      "Staff exceeds seat limit",
    );
    check(
      (t.id === "ten_1" ? data.branches : data["locations" + t.id] || [])
        .length <= a.maxBranches,
      "Location limit below active locations",
    );
    check(
      (org.grants || []).filter((g: Row) => g.manager).length <=
        (a.branding?.managers ?? 2),
      "Reduce assigned managers first",
    );
    if (t.id === "ten_1") data.tenant.enabled_features = a.features;
    data.tenants = [...data.tenants.filter((x: Row) => x.id !== t.id), t];
  } else if (path === "company/action") result = action(a, id);
  else check(false);
  sessionStorage.setItem(storeKey, JSON.stringify(data));
  processed.set(key, result);
  return result;
}
