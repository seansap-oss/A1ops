import { Planner } from "./Planner";
import { occurs } from "../../../api/src/services/desk";
import { useEffect, useState } from "react";
import { api, demo } from "../client";
import {
  Board,
  Job,
  complete,
  today,
  stages,
  ist,
} from "../../../api/src/services/desk";
import { ThemeSwitcher, ThemeMode } from "./ThemeSwitcher";
import { BrandMark } from "./BrandMark";
import { Hierarchy } from "./Hierarchy";
import { Schedule, holidays } from "./Schedule";
import { Overview, Modal, Avatar, Send, Status, Feed, Table } from "./DeskUi";
import { MobilePttApp } from "./MobilePttApp";
import { CompanyAdminConsole } from "./CompanyAdminConsole";
import {
  Menu,
  Plus,
  ChevronDown,
  Radio,
  Home,
  ClipboardList,
  List,
  Truck,
  Calendar,
  Bell,
} from "lucide-react";
const tenant = new URLSearchParams(location.search).get("tenant");
const suffix = tenant ? "?tenant=" + encodeURIComponent(tenant) : "";
const path = "company/desk" + suffix;
type Props = {
  theme: ThemeMode;
  onThemeChange: (s: ThemeMode) => void;
  onNavigate: (s: string) => void;
  field?: boolean;
  dev: boolean;
};
export function Workspace(props: Props) {
  const [data, set] = useState<Board>(),
    [error, report] = useState("");
  const load = () =>
    api(path)
      .then((d: Board) => {
        set((old) =>
          old &&
          (old.version > d.version ||
            (old.version === d.version &&
              JSON.stringify(old.workspace) === JSON.stringify(d.workspace)))
            ? old
            : d,
        );
        report("");
      })
      .catch((e) => report(e.message));
  useEffect(() => {
    load();
    window.addEventListener("erprefresh", load);
    if (!demo) {
      const timer = setInterval(() => {
        if (!document.hidden) load();
      }, 12000);
      return () => {
        clearInterval(timer);
        window.removeEventListener("erprefresh", load);
      };
    }
    return () => window.removeEventListener("erprefresh", load);
  }, []);
  const send: Send = async (a) => {
    try {
      set(await api(path, { ...a, version: data?.version }));
      return true;
    } catch (e: any) {
      alert(e.message);
      await load();
      return false;
    }
  };
  return data && !error ? (
    <Desk {...props} d={data} send={send} />
  ) : (
    <main className="pad">
      {error || "Opening workspace…"} <a href="/admin">Super Admin</a>
    </main>
  );
}
function Desk({ d: source, send, ...props }: Props & { d: Board; send: Send }) {
  const w = source.workspace,
    field = props.field || !w.manage;
  const [requested, set] = useState(location.hash.slice(1) || "Dashboard"),
    [menu, show] = useState(false),
    [job, openJob] = useState<Job>(),
    [draft, edit] = useState<Partial<Job>>(),
    [branch, filter] = useState(""),
    [who, choose] = useState(
      source.people.find((p) => p.id === "p1")?.id ||
        source.people.find((p) => p.kind === "person")?.id ||
        "",
    ),
    [notice, warn] = useState(""),
    [alerts, settings] = useState(false);
  useEffect(() => {
    const sync = () => set(location.hash.slice(1) || "Dashboard");
    addEventListener("hashchange", sync);
    return () => removeEventListener("hashchange", sync);
  }, []);
  const go = (s: string) => {
    set(s);
    show(false);
    history.replaceState(null, "", "#" + s);
    window.scrollTo(0, 0);
  };
  const staff = source.people.filter((p) => p.kind === "person"),
    me = w.testing && field ? who : w.me;
  const d = {
    ...source,
    people: source.people.filter((p) => !field || p.id === me),
    jobs: source.jobs
      .filter(
        (j) => (!field || j.person === me) && (!branch || branch === j.branch),
      )
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    log: source.log.filter((e) => !field || e.person === me),
  };
  const branches = [
    ...new Set([
      ...(w.locations || []).map((b) => b.name),
      ...source.jobs.map((j) => j.branch),
    ]),
  ].filter(Boolean);
  const assign = (
    person = "",
    date = today(),
    time = "09:00",
    activity = "Job",
  ) =>
    staff.length === 0
      ? go("Staff")
      : edit({ person, branch, date, time, activity });
  const tools = { d, send, assign, open: openJob };
  const fieldTabs = [
    "Dashboard",
    "Jobs",
    ...(w.radio && !tenant ? ["Radio", "Queue"] : []),
    "Fleet",
  ];
  const tabs = field
    ? [...fieldTabs, "Calendar"]
    : [
        "Dashboard",
        "Jobs",
        "Calendar",
        "Staff",
        w.full ? "Payroll" : "Attendance",
        "Fleet",
        "ERP",
      ];
  const tab =
    tabs.includes(requested) || (requested === "ERP" && !field && !tenant)
      ? requested
      : "Dashboard";
  const radio =
    ["Radio", "Queue", "Fleet"].includes(tab) &&
    !tenant &&
    (w.radio || tab === "Fleet");
  const current = d.jobs.find((j) => !complete(j.status));
  const active = d.jobs.find((j) => j.id === job?.id);
  useEffect(() => {
    function tick() {
      for (const r of source.reminders || []) {
        const key = "reminder-" + r.id + today() + r.time;
        if (
          occurs(r, today()) &&
          ist().slice(11) === r.time &&
          !sessionStorage[key]
        ) {
          sessionStorage[key] = "1";
          warn(r.title);
          if (
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            if (navigator.serviceWorker?.controller)
              navigator.serviceWorker.ready.then((reg) =>
                reg.showNotification(r.title),
              );
            else
              try {
                new Notification(r.title);
              } catch {}
          }
        }
      }
      for (const j of d.jobs) {
        if (complete(j.status)) continue;
        const mins = Math.ceil(
          (Date.parse(j.date + "T" + j.time + ":00+05:30") - Date.now()) /
            60000,
        );
        const key = [w.id, j.id, j.date, j.time, mins].join("-");
        if (d.alerts.includes(mins) && !sessionStorage[key]) {
          sessionStorage[key] = "1";
          const msg = j.title + " in " + mins + " min · " + j.place;
          warn(msg);
          if ("Notification" in window && Notification.permission === "granted")
            navigator.serviceWorker?.controller
              ? navigator.serviceWorker.ready.then((r) =>
                  r.showNotification(msg),
                )
              : new Notification(msg);
        }
      }
    }
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, [source, who, branch]);
  return (
    <div
      className={"desk " + (field ? "field" : "")}
      style={{ "--accent-brand": w.accent } as React.CSSProperties}
    >
      <header className="top">
        <div className="bar">
          <button
            className="burger"
            aria-label="Menu"
            onClick={() => show(!menu)}
          >
            <Menu />
          </button>
          <a href="/landing">
            {w.logo ? (
              <img src={w.logo} className="face" alt={w.name} />
            ) : (
              <BrandMark />
            )}
          </a>
          <button className="orgname cluster" onClick={() => show(!menu)}>
            {w.name}
            <ChevronDown size={14} />
          </button>
          <nav>
            {tabs.map((s) => (
              <button
                key={s}
                className={tab === s ? "current" : ""}
                onClick={() => go(s)}
              >
                {s}
              </button>
            ))}
            <button className="cluster" onClick={() => show(!menu)}>
              More <ChevronDown size={14} />
            </button>
          </nav>
          <button aria-label="Reminders" onClick={() => settings(true)}>
            <Bell size={19} />
          </button>
          <ThemeSwitcher theme={props.theme} onChange={props.onThemeChange} />
          <button
            aria-label="Workspace menu"
            className="profile"
            onClick={() => show(!menu)}
          >
            <Avatar p={staff.find((p) => p.id === me) || staff[0]} />
          </button>
        </div>
      </header>
      {menu && (
        <>
          <button
            className="veil"
            aria-label="Close menu"
            onClick={() => show(false)}
          />
          <div className="sheet drawer">
            <small>Operations</small>
            {tabs.map((s) => (
              <button key={s} onClick={() => go(s)}>
                {s}
              </button>
            ))}
            {!field && !tenant && (
              <>
                <small>Company ERP</small>
                <button onClick={() => go("ERP")}>
                  Inventory, POS &amp; finance
                </button>
              </>
            )}
            <small>Workspace</small>
            {w.manage && (
              <a href={(field ? "/company" : "/app") + suffix}>
                {field ? "Manager desk" : "Field app"}
              </a>
            )}
            {props.dev && <a href="/admin">Super Admin</a>}
            <a href="/landing">Landing page</a>
          </div>
        </>
      )}
      <main
        className={
          "space " + (tab === "Calendar" || tab === "ERP" ? "dense" : "")
        }
      >
        {!field && !staff.length && (
          <button className="control" onClick={() => go("Staff")}>
            Start by adding staff and departments →
          </button>
        )}
        {!["Calendar", "ERP"].includes(tab) && (
          <div className="row heading">
            <div>
              <h1>
                {tab === "Dashboard"
                  ? field
                    ? "My day"
                    : "Operations overview"
                  : tab === "Staff"
                    ? "Staff directory"
                    : tab === "Calendar"
                      ? "Calendar & roster"
                      : tab === "Payroll"
                        ? "Payroll & attendance"
                        : tab}
              </h1>
              <small>
                {new Date(today()).toLocaleDateString("en-IN", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                })}{" "}
                · IST
              </small>
            </div>
            <div className="cluster wrap">
              {field && w.testing && (
                <select
                  aria-label="View as staff"
                  value={who}
                  onChange={(e) => choose(e.target.value)}
                >
                  {staff.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              )}
              {!field && (
                <>
                  <select
                    aria-label="Branch"
                    value={branch}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">All branches</option>
                    {branches.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                  {["Dashboard", "Jobs"].includes(tab) && (
                    <button className="primary" onClick={() => assign()}>
                      <Plus size={17} />
                      Assign job
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        {notice && (
          <button className="control" onClick={() => warn("")}>
            {notice} ×
          </button>
        )}
        {tab === "Dashboard" &&
          (field ? (
            <div className="stack">
              {current ? (
                <section className="next stack">
                  <span>
                    UP NEXT · {current.time} · {current.date}
                  </span>
                  <h1>{current.title}</h1>
                  <p>
                    {current.place} · {current.branch}
                  </p>
                  <button className="control" onClick={() => openJob(current)}>
                    Job details &amp; update →
                  </button>
                </section>
              ) : (
                <p>No pending jobs.</p>
              )}
              <div className="pair">
                <button className="control" onClick={() => go("Calendar")}>
                  <Calendar size={18} />
                  My roster
                </button>
                {w.radio && !tenant && (
                  <button className="primary" onClick={() => go("Radio")}>
                    <Radio size={18} />
                    Push to talk
                  </button>
                )}
              </div>
              <section className="sheet">
                <h2>My jobs</h2>
                <Table d={d} jobs={d.jobs} open={openJob} />
              </section>
              <Feed d={d} />
            </div>
          ) : (
            <Overview {...tools} go={go} />
          ))}
        {tab === "Staff" && !field && <Hierarchy {...tools} />}
        {tab === "Calendar" && (
          <Planner
            {...tools}
            field={!!field}
            {...{ branch, branches, filter, holidays }}
          />
        )}
        {(tab === "Jobs" ||
          (!field && ["Payroll", "Attendance"].includes(tab))) && (
          <Schedule key={tab} {...tools} tab={tab} />
        )}
        {tab === "ERP" && !field && (
          <CompanyAdminConsole
            {...props}
            d={source}
            send={send}
            scoped={!!tenant}
          />
        )}
        {tab === "Fleet" && <Feed d={d} />}
        {radio && (
          <MobilePttApp
            {...props}
            key={tab}
            tab={tab === "Fleet" ? "ops" : tab === "Radio" ? "radio" : "queue"}
            onOpenAdmin={() => location.assign("/company")}
          />
        )}
      </main>
      <nav className="dock">
        {(field ? fieldTabs : tabs.slice(0, 4)).map((s) => {
          const Icon = (
            {
              Dashboard: Home,
              Jobs: ClipboardList,
              Radio,
              Queue: List,
              Fleet: Truck,
              Calendar,
              Staff: List,
            } as Record<string, typeof Home>
          )[s];
          return (
            <button
              key={s}
              className={tab === s ? "current" : ""}
              onClick={() => go(s)}
            >
              <Icon size={20} />
              {s === "Dashboard" ? "Home" : s}
            </button>
          );
        })}
      </nav>
      {alerts && (
        <Modal title="Job reminders" close={() => settings(false)}>
          <div className="stack">
            <p>Keep the workspace open for reminders.</p>
            {[30, 15, 5].map((n) => (
              <label key={n}>
                <input
                  type="checkbox"
                  disabled={!w.full || field}
                  checked={d.alerts.includes(n)}
                  onChange={(e) =>
                    send({
                      kind: "alerts",
                      alerts: e.target.checked
                        ? [...d.alerts, n]
                        : d.alerts.filter((x) => x !== n),
                    })
                  }
                />{" "}
                {n} minutes before
              </label>
            ))}
            {"Notification" in window && (
              <button
                className="control"
                onClick={() => Notification.requestPermission()}
              >
                Enable notifications
              </button>
            )}
          </div>
        </Modal>
      )}
      {draft && !field && (
        <Modal
          title={draft.id ? "Reschedule job" : "Assign job"}
          close={() => edit(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await send({
                  kind: "assign",
                  job: draft.id,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                })
              ) {
                edit(undefined);
                if (tab !== "Calendar") {
                  filter("");
                  go("Jobs");
                } else if (branch && draft.branch !== branch) filter("");
              }
            }}
          >
            <div className="pair">
              <label>
                Activity
                <select
                  name="activity"
                  value={draft.activity || "Job"}
                  onChange={(e) => edit({ ...draft, activity: e.target.value })}
                >
                  {["Job", "Meeting", "Appointment", "Shift"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                End time
                <input
                  type="time"
                  name="until"
                  defaultValue={draft.until}
                  required={draft.activity === "Shift"}
                />
              </label>
            </div>
            <label>
              Staff member
              <select name="person" required defaultValue={draft.person}>
                <option value="">Choose staff</option>
                {staff.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.department}
                  </option>
                ))}
              </select>
            </label>
            {(
              ["title", "place", "branch", "date", "time", "detail"] as const
            ).map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  type={["date", "time"].includes(k) ? k : "text"}
                  required={k !== "detail" && k !== "branch"}
                  defaultValue={draft[k]}
                  list={k === "branch" ? "branches" : undefined}
                />
              </label>
            ))}
            <datalist id="branches">
              {branches.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </datalist>
            <button className="primary">Save job</button>
          </form>
        </Modal>
      )}
      {active && (
        <Modal title={active.title} close={() => openJob(undefined)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const a: Record<string, unknown> = {
                kind: "update",
                person: active.person,
                job: active.id,
                ...Object.fromEntries(new FormData(e.currentTarget)),
              };
              let coord = {};
              if (field)
                try {
                  const { coords } = await new Promise<GeolocationPosition>(
                    (resolve, reject) =>
                      navigator.geolocation.getCurrentPosition(
                        resolve,
                        reject,
                        { timeout: 12000, enableHighAccuracy: true },
                      ),
                  );
                  coord = { lat: coords.latitude, lng: coords.longitude };
                } catch {
                  return alert(
                    "Location is required. Allow GPS access and try again.",
                  );
                }
              if ((await send({ ...a, ...coord })) && a.status !== "Completed")
                openJob(undefined);
            }}
          >
            <p>
              {active.date} · {active.time} IST · {active.place}
            </p>
            <p>
              {staff.find((p) => p.id === active.person)?.name} ·{" "}
              {active.detail}
            </p>
            <Status status={active.status} />
            {!field && !complete(active.status) && (
              <button
                type="button"
                className="control"
                onClick={() => {
                  edit(active);
                  openJob(undefined);
                }}
              >
                Edit assignment
              </button>
            )}
            <label>
              {complete(active.status) ? "Next step" : "Job update"}
              <select
                name="status"
                key={active.status}
                defaultValue={
                  complete(active.status) ? stages[7] : active.status
                }
              >
                {stages
                  .slice(
                    complete(active.status) ? 7 : 0,
                    complete(active.status) ? 9 : 7,
                  )
                  .map((s) => (
                    <option key={s}>{s}</option>
                  ))}
              </select>
            </label>
            <textarea
              name="text"
              key={active.status + "note"}
              placeholder="Message for manager"
            />
            <button className="primary">
              {field ? "Send update with GPS" : "Record update"}
            </button>
            {d.log
              .filter((e) => e.job === active.id)
              .map((e) => (
                <small key={e.id}>
                  {e.date} · {e.time} · {e.text}
                </small>
              ))}
          </form>
        </Modal>
      )}
    </div>
  );
}
