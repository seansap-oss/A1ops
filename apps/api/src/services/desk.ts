export type Reminder = {
  id: string;
  owner: string;
  title: string;
  date: string;
  time: string;
  repeat: string;
  done: boolean;
};
export type Sale = {
  id: string;
  branch: string;
  date: string;
  kind: string;
  amount: number;
  note: string;
  department: string;
};
export type LocationRow = { id: string; name: string };
export function occurs(r: Reminder, date: string) {
  if (r.done || date < r.date) return false;
  if (r.repeat === "Daily") return true;
  if (r.repeat === "Weekly")
    return (Date.parse(date) - Date.parse(r.date)) % 604800000 === 0;
  if (r.repeat === "Monthly") return date.slice(8) === r.date.slice(8);
  if (r.repeat === "Yearly") return date.slice(5) === r.date.slice(5);
  return date === r.date;
}
export type Staff = {
  color?: string;
  tint?: string;
  id: string;
  kind: "person" | "group";
  name: string;
  title: string;
  brand: string;
  department: string;
  category: string;
  phone: string;
  email: string;
  photo: string;
  parent: string;
  x: number;
  y: number;
  pay: number;
  start: string;
  end: string;
  account: string;
  days: number[];
};
export type Job = {
  activity?: string;
  until?: string;
  id: string;
  person: string;
  title: string;
  place: string;
  date: string;
  time: string;
  status: string;
  branch: string;
  detail: string;
};
export type Entry = {
  id: string;
  person: string;
  kind: string;
  date: string;
  time: string;
  text: string;
  job?: string;
  status?: string;
  bonus?: number;
  lat?: number;
  lng?: number;
};
export type Desk = {
  reminders?: Reminder[];
  brands?: string[];
  mapping?: Record<string, string>;
  ledger?: Sale[];
  request?: number;
  people: Staff[];
  jobs: Job[];
  log: Entry[];
  alerts: number[];
  version: number;
};
export type Workspace = {
  user?: string;
  locations?: LocationRow[];
  limit?: number;
  sales?: Sale[];
  id: string;
  name: string;
  cap: number;
  logo: string;
  accent: string;
  radio: boolean;
  manage: boolean;
  full: boolean;
  me: string;
  testing: boolean;
};
export type Board = Desk & { workspace: Workspace };
export const ist = (d = new Date()) =>
  new Date(+d + 19800000).toISOString().slice(0, 16);
export const today = () => ist().slice(0, 10);
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const stages = [
  "Scheduled",
  "Going",
  "On the way",
  "Arrived early",
  "In progress",
  "Waiting",
  "Completed",
  "Heading to next job",
  "Waiting for assignment",
];
export const complete = (s: string) => stages.slice(6).includes(s);
export const blank = (kind: Staff["kind"] = "person"): Staff => ({
  color: "",
  id: crypto.randomUUID(),
  name: "",
  title: "",
  category: "",
  brand: "",
  phone: "",
  account: "",
  email: "",
  photo: "",
  department: "",
  parent: "",
  kind,
  pay: 0,
  start: "09:00",
  end: "18:00",
  days: [1, 2, 3, 4, 5],
  x: 0,
  y: 0,
});
export function initial(sample = false, name = "Eastern Motors"): Desk {
  const d: Desk = {
    people: [],
    jobs: [],
    log: [],
    alerts: [30, 15, 5],
    version: 0,
  };
  if (!sample) return d;
  const date = today(),
    units = ["Workshop", "Logistics", "Field service", "Inventory"];
  const names = [
    "Anil Singh",
    "Rina Devi",
    "Thoi Singh",
    "Sana Devi",
    "Bikram Roy",
    "Raj Singh",
    "Ningol Devi",
    "P. Singh",
    "Ibomcha Roy",
    "Bina Devi",
    "James Haokip",
    "Tombi Singh",
    "Rita Devi",
    "Lina Roy",
    "Milan Singh",
    "Biren Singh",
    "Ranjit Devi",
    "Nana Roy",
    "Khuman Singh",
    "Ellen Devi",
    "Arun Roy",
    "Mina Devi",
    "Ronald Singh",
    "Rose Devi",
    "Anita Roy",
    "Joy Singh",
    "Eliza Devi",
    "Chandra Roy",
    "Rani Devi",
    "Bala Singh",
    "Nirmal Roy",
    "Nina Devi",
    "Amit Singh",
  ];
  const pos = [0, 0, 0, 0];
  function add(
    id: string,
    n: string,
    title: string,
    parent: string,
    k: number,
    x: number,
    y: number,
    kind: Staff["kind"] = "person",
  ) {
    d.people.push({
      ...blank(kind),
      color:
        kind === "group" ? ["#d44752", "#3262da", "#07866d", "#d17b11"][k] : "",
      id,
      name: n,
      title,
      parent,
      brand: name,
      category:
        kind === "group"
          ? "Department"
          : title.includes("Lead") || !parent
            ? "Management"
            : "Operations",
      department: units[k] || "Management",
      x,
      y,
      pay: kind === "group" ? 0 : parent ? 24500 : 54000,
      days: [1, 2, 3, 4, 5, 6],
    });
  }
  add("root", "Arun Singh", "Operations manager", "", -1, 456, 0);
  units.forEach((u, i) => {
    add("g" + i, u, "Department", "root", i, i * 304, 140, "group");
    add(
      "l" + i,
      ["Tomba Singh", "Maya Devi", "Ajoy Roy", "Bibi Devi"][i],
      "Team Lead",
      "g" + i,
      i,
      i * 304 + 22,
      252,
    );
  });
  names.forEach((n, i) => {
    const k = [0, 1, 2, 1, 3, 0, 0, 1, 2, 2][i] ?? i % 4;
    add(
      "p" + i,
      n,
      ["Technician", "Delivery driver", "Site technician", "Stock technician"][
        k
      ],
      "l" + k,
      k,
      k * 304 + 42,
      362 + pos[k]++ * 102,
    );
  });
  const rows = [
    "Fleet inspection",
    "Parts delivery",
    "Site repair",
    "Vehicle pickup",
    "Stock audit",
    "Pump service",
    "Collect filters",
    "Deliver seal kits",
  ];
  for (let i = 0; i < 24; i++) {
    const t = [
      "09:00",
      "10:15",
      "10:45",
      "11:30",
      "12:00",
      "13:30",
      "14:30",
      "15:00",
    ][i % 8];
    d.jobs.push({
      id: "j" + i,
      title: rows[i % 8],
      place: [
        "Vic Avenue Hub",
        "Lamphel",
        "Porompat",
        "Singjamei",
        "West Depot",
        "Imphal East",
        "Airport Road",
        "Bazar",
      ][i % 8],
      branch: [
        "Vic Avenue Hub",
        "Airport Road Store",
        "Bypass Workshop",
        "West Depot",
      ][i % 4],
      time:
        i < 6
          ? t
          : "1" +
            (4 + Math.floor((i - 6) / 4)) +
            ":" +
            ["00", "15", "30", "45"][i % 4],
      date,
      person: "p" + i,
      status:
        i === 0 || i > 10
          ? "Completed"
          : i === 2
            ? "In progress"
            : i >= 3 && i <= 6
              ? "Scheduled"
              : "On the way",
      detail: "",
    });
  }
  d.jobs.push({
    ...d.jobs[6],
    id: "next",
    person: "p1",
    date: shift(date, 1),
    status: "Scheduled",
  });
  d.people
    .filter((p) => p.kind === "person")
    .slice(0, 32)
    .forEach((p, i) =>
      d.log.push({
        id: "a" + i,
        person: p.id,
        kind: "in",
        date,
        time: i === 8 ? "09:08" : "08:" + String(40 + (i % 19)),
        text: ["QR scan", "Biometric", "Manual"][i % 3],
      }),
    );
  [
    "On the way to Lamphel",
    "Repair in progress at Porompat",
    "Inspection complete. Ready for next job.",
  ].forEach((text, i) =>
    d.log.push({
      id: "s" + i,
      person: ["p1", "p2", "p0"][i],
      kind: "update",
      job: ["j1", "j2", "j0"][i],
      text,
      date,
      time: ["10:21", "10:15", "10:05"][i],
    }),
  );
  d.log.push({
    id: "review",
    person: "p1",
    kind: "review",
    text: "Helped two new drivers finish their first route early.",
    date: shift(date, -1),
    time: "16:00",
    bonus: 2500,
  });
  return d;
}
export function ensure(ok: unknown, message = "Not permitted"): asserts ok {
  if (!ok)
    throw Object.assign(new Error(message), { public: true, status: 409 });
}
export const isPhoto = (s: unknown) =>
  typeof s === "string" &&
  (!s ||
    (s.length < 130000 &&
      /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(s)));
export const validTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const idOk = (s: string) => typeof s === "string" && /^[\w-]{1,80}$/.test(s);
const validDate = (s: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  shift(s, 0) === s;
const point = (p: Staff) => Number.isFinite(p.x) && Number.isFinite(p.y);
export function colors(people: Staff[]) {
  const nodes = new Map(people.map((p) => [p.id, p]));
  const memo = new Map<string, string>();
  function resolve(p?: Staff): string {
    if (!p) return "#50658f";
    if (memo.has(p.id)) return memo.get(p.id)!;
    const preset =
      p.color === undefined && p.kind === "group"
        ? ["#d44752", "#3262da", "#07866d", "#d17b11"][
            ["Workshop", "Logistics", "Field service", "Inventory"].indexOf(
              p.name,
            )
          ]
        : "";
    const color = p.color || preset || resolve(nodes.get(p.parent));
    memo.set(p.id, color);
    return color;
  }
  return people.map((p) => ({ ...p, tint: resolve(p) }));
}
export function scope(d: Desk, w: Workspace): Board {
  const me = d.people.find((p) => p.id === w.me);
  const people = w.full
    ? d.people
    : d.people
        .filter((p) => p.id === w.me || (w.manage && p.brand === me?.brand))
        .map((p) => ({ ...p, pay: 0, account: "" }));
  const ids = new Set(people.map((p) => p.id));
  return {
    ...d,
    workspace: w,
    people: colors(people),
    reminders: d.reminders?.filter((r) => r.owner === w.user),
    brands: w.full ? d.brands : undefined,
    mapping: w.full ? d.mapping : undefined,
    ledger: w.full ? d.ledger : undefined,
    request: w.full ? d.request : undefined,
    jobs: d.jobs.filter((j) => ids.has(j.person)),
    log: d.log
      .filter(
        (e) => ids.has(e.person) && (w.full || w.manage || e.kind !== "review"),
      )
      .map((e) => (!w.full && e.kind === "review" ? { ...e, bonus: 0 } : e)),
  };
}
export function change(d: Desk, w: Workspace, a: any) {
  ensure(
    a && typeof a === "object" && a.version === d.version,
    "This workspace changed. Refresh and try again.",
  );
  const view = scope(d, w),
    members = w.full ? d.people : view.people,
    find = (id: string) => members.find((p) => p.id === id);
  const p = find(a.person),
    j = view.jobs.find((j) => j.id === a.job);
  const timestamp = ist(),
    date = timestamp.slice(0, 10),
    time = timestamp.slice(11);
  const log = (fields: Partial<Entry>) =>
    d.log.unshift({
      id: crypto.randomUUID(),
      date,
      time,
      kind: a.kind,
      person: a.person,
      text: "",
      ...fields,
    });
  if (a.kind === "reminder") {
    ensure(w.user);
    const items = (d.reminders ??= []);
    const existing = items.find((r) => r.id === a.id && r.owner === w.user);
    ensure(!a.id || existing);
    if (a.remove) {
      ensure(existing);
      d.reminders = items.filter((r) => r !== existing);
    } else {
      ensure(
        validDate(a.date) &&
          validTime(a.time) &&
          typeof a.title === "string" &&
          a.title.trim() &&
          a.title.length <= 200 &&
          ["Once", "Daily", "Weekly", "Monthly", "Yearly"].includes(a.repeat),
        "Check reminder",
      );
      const reminder = {
        id: existing?.id || crypto.randomUUID(),
        owner: w.user,
        title: a.title,
        date: a.date,
        time: a.time,
        repeat: a.repeat,
        done: a.done === true,
      };
      if (existing) Object.assign(existing, reminder);
      else items.push(reminder);
    }
  } else if (a.kind === "update") {
    ensure(j && j.person === a.person && (w.manage || w.me === j.person));
    ensure(
      stages.includes(a.status) &&
        (!complete(j.status) || stages.slice(7).includes(a.status)),
      "Choose your next step",
    );
    ensure(typeof a.text === "string" && a.text.length < 1000);
    if (!w.manage || a.lat != null || a.lng != null)
      ensure(
        Number.isFinite(a.lat) &&
          Number.isFinite(a.lng) &&
          Math.abs(a.lat) <= 90 &&
          Math.abs(a.lng) <= 180,
        "Share your location to update this job",
      );
    j.status = a.status;
    log({
      job: j.id,
      status: a.status,
      text: a.text || a.status,
      lat: a.lat,
      lng: a.lng,
    });
  } else {
    ensure(w.manage);
    switch (a.kind) {
      case "brand": {
        ensure(
          w.full &&
            typeof a.name === "string" &&
            a.name.trim() &&
            a.name.length < 100,
          "Choose a brand name",
        );
        const brands = (d.brands ??= [w.name]);
        ensure(
          !brands.some((x) => x.toLowerCase() === a.name.trim().toLowerCase()),
          "Brand already exists",
        );
        brands.push(a.name.trim());
        break;
      }
      case "link": {
        ensure(
          w.full &&
            w.locations?.some((b) => b.id === a.branch) &&
            (d.brands || [w.name]).includes(a.brand),
        );
        d.mapping = { ...d.mapping, [a.branch]: a.brand };
        break;
      }
      case "capacity":
        ensure(w.full && w.limit && w.limit < 100);
        d.request = w.limit + 1;
        break;
      case "entry": {
        ensure(
          w.full &&
            w.locations?.some((b) => b.id === a.branch) &&
            ["Receipt", "Expense", "Outstanding"].includes(a.type) &&
            validDate(a.date) &&
            a.date <= date &&
            typeof a.note === "string" &&
            a.note.trim() &&
            a.note.length <= 200 &&
            typeof a.department === "string" &&
            a.department.length <= 140 &&
            Number.isFinite(a.amount) &&
            a.amount >= 0.01 &&
            a.amount <= 1e10,
          "Check entry amount, date and location",
        );
        (d.ledger ??= []).unshift({
          id: crypto.randomUUID(),
          branch: a.branch,
          kind: a.type,
          date: a.date,
          note: a.note,
          department: a.department,
          amount: Math.round(a.amount * 100) / 100,
        });
        break;
      }
      case "settle": {
        const item = d.ledger?.find((x) => x.id === a.id);
        ensure(w.full && item?.kind === "Outstanding");
        item.kind = "Receipt";
        item.date = date;
        break;
      }
      case "save": {
        const n: Staff = a.node;
        ensure(
          w.full &&
            n &&
            idOk(n.id) &&
            point(n) &&
            ["group", "person"].includes(n.kind) &&
            isPhoto(n.photo),
          "Invalid profile",
        );
        for (const k of [
          "name",
          "title",
          "phone",
          "email",
          "brand",
          "department",
          "category",
          "account",
          "parent",
        ] as const)
          ensure(
            typeof n[k] === "string" && n[k].length <= 140,
            "Check profile fields",
          );
        ensure(
          n.name.trim() &&
            Number.isFinite(n.pay) &&
            n.pay >= 0 &&
            validTime(n.start) &&
            validTime(n.end) &&
            Array.isArray(n.days) &&
            n.days.every((x) => Number.isInteger(x) && x >= 0 && x < 7),
          "Check name, pay and shift",
        );
        const prev = find(n.id);
        ensure(!prev || prev.kind === n.kind);
        ensure(
          !n.account ||
            !members.some((m) => m.account === n.account && m.id !== n.id),
          "Login already assigned",
        );
        ensure(
          prev ||
            n.kind === "group" ||
            members.filter((m) => m.kind === "person").length < w.cap,
          "Staff limit reached. Increase seats in Super Admin.",
        );
        for (let id = n.parent; id;) {
          const parent = find(id);
          ensure(parent && id !== n.id, "A reporting line cannot form a loop");
          id = parent.parent;
        }
        const clean = Object.fromEntries(
          Object.keys(blank()).map((k) => [k, n[k as keyof Staff]]),
        ) as Staff;
        ensure(
          !n.color ||
            (typeof n.color === "string" && /^#[a-f0-9]{6}$/i.test(n.color)),
        );
        clean.color = n.color ?? prev?.color;
        if (
          prev &&
          prev.parent !== n.parent &&
          n.parent &&
          prev.department === n.department
        ) {
          const parent = find(n.parent)!;
          clean.department =
            parent.kind === "group" ? parent.name : parent.department;
          clean.brand = parent.brand;
        }
        if (prev && prev.kind === "group" && prev.name !== clean.name) {
          if (clean.department === prev.name) clean.department = clean.name;
          for (const child of members) {
            let up = child.parent;
            while (up && up !== prev.id) up = find(up)?.parent || "";
            if (up && child.department === prev.name)
              child.department = clean.name;
          }
        }
        if (
          prev &&
          prev.parent !== clean.parent &&
          prev.department !== clean.department
        ) {
          for (const child of members) {
            let up = child.parent;
            while (up && up !== n.id) up = find(up)?.parent || "";
            if (up && child.department === prev.department) {
              child.department = clean.department;
              if (child.brand === prev.brand) child.brand = clean.brand;
            }
          }
        }
        if (a.apply) {
          for (const child of members) {
            let up = child.parent;
            while (up && up !== n.id) up = find(up)?.parent || "";
            if (up) child.color = "";
          }
        }
        if (prev) Object.assign(prev, clean);
        else d.people.push(clean);
        break;
      }
      case "move":
        ensure(w.full && Array.isArray(a.points));
        for (const v of a.points) {
          const node = find(v.id);
          ensure(node && point(v));
          node.x = v.x;
          node.y = v.y;
        }
        break;
      case "remove":
        ensure(
          w.full &&
            p &&
            !members.some((m) => m.parent === p.id) &&
            !d.jobs.some((j) => j.person === p.id) &&
            !d.log.some((e) => e.person === p.id),
          "Reassign direct reports first. Staff with history must be retained.",
        );
        d.people = d.people.filter((m) => m.id !== p.id);
        break;
      case "assign": {
        ensure(
          p?.kind === "person" && validTime(a.time) && validDate(a.date),
          "Choose a staff member, date and time",
        );
        for (const k of ["title", "place", "branch", "detail"])
          ensure(
            typeof a[k] === "string" && a[k].length <= 500,
            "Check job fields",
          );
        ensure(a.title.trim() && a.place.trim(), "Add a job and destination");
        const activity = a.activity || "Job";
        ensure(
          ["Job", "Meeting", "Appointment", "Shift"].includes(activity) &&
            (!a.until || validTime(a.until)) &&
            (activity !== "Shift" || a.until),
          "Check activity and end time",
        );
        if (activity === "Shift")
          ensure(
            !d.jobs.some(
              (x) =>
                x.activity === "Shift" &&
                x.id !== a.job &&
                x.person === p.id &&
                x.date === a.date,
            ),
            "Edit the existing shift for this date",
          );
        const item = {
          activity,
          until: a.until || "",
          person: p.id,
          date: a.date,
          time: a.time,
          title: a.title,
          place: a.place,
          branch: a.branch,
          detail: a.detail,
        };
        if (a.job) {
          ensure(j && !complete(j.status));
          Object.assign(j, item);
        } else
          d.jobs.push({
            ...item,
            id: crypto.randomUUID(),
            status: "Scheduled",
          });
        break;
      }
      case "in":
      case "out":
        ensure(
          p?.kind === "person" &&
            validDate(a.date) &&
            validTime(a.time) &&
            ["QR scan", "Manual", "Biometric"].includes(a.text),
        );
        log({ date: a.date, time: a.time, text: a.text });
        break;
      case "review":
        ensure(
          p?.kind === "person" &&
            typeof a.text === "string" &&
            a.text.trim() &&
            a.text.length <= 1000 &&
            Number.isFinite(a.bonus) &&
            a.bonus >= 0 &&
            (w.full || !a.bonus),
        );
        log({ text: a.text, bonus: a.bonus });
        break;
      case "alerts":
        ensure(
          w.full &&
            Array.isArray(a.alerts) &&
            a.alerts.every((n: number) => [5, 15, 30].includes(n)),
        );
        d.alerts = [...new Set<number>(a.alerts)];
        break;
      default:
        ensure(false);
    }
  }
  d.version++;
}
