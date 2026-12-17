import { useState, useEffect, useRef } from "react";
import {
  Board,
  complete,
  ist,
  today,
  can,
} from "../../../api/src/services/desk";
import { Tools, money, Status } from "./DeskUi";
import {
  Calendar,
  ChevronRight,
  Clock,
  Truck,
  Package,
  MapPin,
  History,
  ClipboardList,
  RefreshCw,
  Radio,
  Bell,
  Mic,
  Network,
  List,
  FileText,
  Wallet,
} from "lucide-react";
import { Push } from "./Notices";
export function Worker({
  d,
  send,
  open,
  go,
  tab,
  who,
  menus,
}: Tools & {
  tab: string;
  who: string;
  go: (s: string) => void;
  menus: string[];
}) {
  const p = d.people.find((x) => x.id === who),
    w = d.workspace;
  const [period, pick] = useState(today().slice(0, 7)),
    [tracking, track] = useState(false),
    [status, info] = useState("");
  const pending = d.jobs.filter((x) => !complete(x.status)),
    current = pending[0];
  const latest = useRef(send);
  latest.current = send;
  const last = d.log.find((x) => x.lat != null);
  const slips = d.slips?.filter((x) => x.person === who) || [];
  const slip = slips.find((x) => x.month === period);
  const events = d.log
    .filter((x) => x.date.startsWith(period) && ["in", "out"].includes(x.kind))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const sessions: {
    date: string;
    start: string;
    end: string;
    minutes: number;
  }[] = [];
  for (const e of events) {
    if (e.kind === "in")
      sessions.push({ date: e.date, start: e.time, end: "", minutes: 0 });
    else {
      const s = sessions.at(-1);
      if (s && !s.end && s.date === e.date) {
        s.end = e.time;
        s.minutes = Math.max(
          0,
          (Date.parse(e.date + "T" + e.time + "Z") -
            Date.parse(e.date + "T" + s.start + "Z")) /
            60000,
        );
      }
    }
  }
  const labels: Record<string, [string, typeof Clock]> = {
    "My pay": ["My pay", Wallet],
    Hours: ["My hours", Clock],
    History: ["History", History],
    GPS: ["GPS while on duty", MapPin],
    Reports: ["Reports", ClipboardList],
    Fleet: ["Fleet operations", Truck],
    Radio: ["Radio", Radio],
    Queue: ["Queue", List],
    Hierarchy: ["Hierarchy", Network],
    Announcements: ["Announcements", Bell],
    Summary: ["Morning brief", Calendar],
    Updates: ["Software updates", RefreshCw],
    Chat: ["Chat", Mic],
  };
  useEffect(() => {
    if (!tracking || tab !== "GPS") return;
    let at = 0;
    const watch = navigator.geolocation.watchPosition(
      async (pos) => {
        if (Date.now() - at < 60000) return;
        at = Date.now();
        if (
          await latest.current({
            kind: "gps",
            as: who,
            text: "On duty",
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          })
        )
          info("Location shared · " + ist().slice(11));
      },
      () => {
        track(false);
        info("Location permission or signal unavailable");
      },
      { enableHighAccuracy: true, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [tracking, tab, who]);
  if (!p)
    return (
      <div className="sheet pad">
        Ask your company admin to link your login to a staff profile.
      </div>
    );
  if (tab === "Jobs")
    return (
      <div className="stack">
        {current ? (
          <section className="next stack">
            <div className="row">
              <b>CURRENT JOB · {current.time}</b>
              <span>{current.date}</span>
            </div>
            <h1>{current.title}</h1>
            <div className="cluster">
              <MapPin size={16} />
              {current.place} · {current.branch}
            </div>
            <div>
              <Status status={current.status} />
            </div>
            <div className="pair">
              <button className="control" onClick={() => open(current)}>
                Update job
              </button>
              {menus.includes("Reports") && (
                <button className="control" onClick={() => go("Reports")}>
                  <FileText size={16} />
                  Report
                </button>
              )}
            </div>
          </section>
        ) : (
          <div className="sheet pad">No pending jobs</div>
        )}
        <section className="sheet">
          <h2>Upcoming jobs</h2>
          {pending.slice(1).map((j) => (
            <button
              key={j.id}
              className="line w-full text-left"
              onClick={() => open(j)}
            >
              <Package className="ink" />
              <span>
                <strong>{j.title}</strong>
                <small>
                  {j.date} · {j.time} · {j.place}
                </small>
              </span>
              <ChevronRight className="ml-auto" size={16} />
            </button>
          ))}
          {pending.length < 2 && <p className="pad">You’re up to date.</p>}
        </section>
        {menus.includes("Chat") && (
          <button className="primary" onClick={() => go("Chat")}>
            <Mic size={18} />
            Voice chat
          </button>
        )}
      </div>
    );
  if (tab === "More")
    return (
      <section className="sheet">
        {menus
          .filter((x) => labels[x])
          .map((x) => {
            const [title, Icon] = labels[x];
            return (
              <button className="line w-full" key={x} onClick={() => go(x)}>
                <Icon className="ink" size={19} />
                <strong>{title}</strong>
                <ChevronRight className="ml-auto" size={16} />
              </button>
            );
          })}
      </section>
    );
  if (tab === "My pay" || tab === "Hours")
    return (
      <div className="stack">
        {tab === "My pay" && (
          <section className="sheet pad stack pay">
            <div className="row">
              <h2>{p.name}</h2>
              <Wallet />
            </div>
            <small>Current monthly pay</small>
            <h1>{money(w.personalPay ?? p.pay)}</h1>
            <small>Contract rate · excludes adjustments and deductions</small>
            <label>
              Pay history
              <select value={period} onChange={(e) => pick(e.target.value)}>
                {[...new Set([period, ...slips.map((x) => x.month)])]
                  .sort()
                  .reverse()
                  .map((s) => (
                    <option key={s}>{s}</option>
                  ))}
              </select>
            </label>
            {slip ? (
              <>
                <h2>Payslip · {period}</h2>
                <p>
                  Basic {money(slip.base)} · Extras {money(slip.extra)} ·
                  Deductions {money(slip.deductions)}
                </p>
                <strong>
                  Net pay {money(slip.base + slip.extra - slip.deductions)}
                </strong>
                <button className="primary" onClick={() => window.print()}>
                  Print or save statement
                </button>
              </>
            ) : (
              <small>No statement issued for this month.</small>
            )}
          </section>
        )}
        {menus.includes("Hours") && (
          <section className="sheet pad stack">
            <div className="row">
              <h2>My hours</h2>
              <input
                type="month"
                value={period}
                onChange={(e) => pick(e.target.value)}
              />
            </div>
            <h1>
              {(sessions.reduce((n, x) => n + x.minutes, 0) / 60).toFixed(1)} h
              recorded
            </h1>
            <small>
              Normal shift · {p.start} – {p.end} IST
            </small>
            {sessions.reverse().map((x, i) => (
              <div key={i} className="row">
                <b>{x.date}</b>
                <span>
                  {x.start} – {x.end || "Open"}
                </span>
              </div>
            ))}
          </section>
        )}
      </div>
    );
  if (tab === "History")
    return (
      <section className="sheet">
        {d.jobs
          .filter((j) => complete(j.status))
          .map((j) => (
            <div className="line" key={j.id}>
              {j.title} · {j.status}
            </div>
          ))}
        {d.log.map((e) => (
          <div className="line" key={e.id}>
            <small>
              {e.date} {e.time}
            </small>
            {e.text}
          </div>
        ))}
      </section>
    );
  if (tab === "GPS")
    return (
      <section className="sheet pad stack">
        <MapPin />
        <h2>{tracking ? "Sharing location" : "Location paused"}</h2>
        <p>
          Share your position with management while this screen is open. Leaving
          this screen stops tracking. Job updates include a separate GPS fix.
        </p>
        <button className="primary" onClick={() => track(!tracking)}>
          {tracking ? "Stop sharing" : "Start duty tracking"}
        </button>
        {last && (
          <small>
            Last shared · {last.date} {last.time} · {last.lat}, {last.lng}
          </small>
        )}
        <p>{status}</p>
      </section>
    );
  if (tab === "Updates")
    return (
      <div className="sheet pad stack">
        <h2>A1Ops Worker Lite</h2>
        <button
          className="control"
          onClick={async () => {
            try {
              const reg = await navigator.serviceWorker?.getRegistration();
              if (reg) await reg.update();
              info(
                reg?.installing
                  ? "Update downloading. Reload once complete."
                  : "Update check complete. Reload for the latest version.",
              );
            } catch {
              info("Unable to check for updates");
            }
          }}
        >
          Check for updates
        </button>
        {status}
        <button className="primary" onClick={() => location.reload()}>
          Reload app
        </button>
        <Push d={d} />
      </div>
    );
  return null;
}
export function Reports({
  d,
  send,
  who,
}: {
  d: Board;
  send: Tools["send"];
  who: string;
}) {
  return (
    <div className="stack">
      {who && (
        <form
          className="sheet pad stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await send({
                kind: "report",
                as: who,
                text: Object.values(Object.fromEntries(new FormData(f)))
                  .filter(Boolean)
                  .join(" · "),
              })
            )
              f.reset();
          }}
        >
          <select name="job">
            <option value="">General report</option>
            {d.jobs.map((j) => (
              <option key={j.id}>
                {j.title} · {j.date}
              </option>
            ))}
          </select>
          <textarea
            name="note"
            placeholder="Progress, delay or issue"
            maxLength={900}
            required
          />
          <button className="primary">Submit report</button>
        </form>
      )}
      <section className="sheet">
        <h2>Report history</h2>
        {d.log
          .filter((x) => ["report", "gps", "update"].includes(x.kind))
          .map((x) => (
            <div className="line" key={x.id}>
              <div>
                <strong>{d.people.find((p) => p.id === x.person)?.name}</strong>
                <p>{x.text}</p>
                {x.lat != null && (
                  <a
                    className="ink"
                    href={"https://maps.google.com/?q=" + x.lat + "," + x.lng}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View location ↗
                  </a>
                )}
              </div>
              <small className="ml-auto">
                {x.date} {x.time}
              </small>
            </div>
          ))}
      </section>
    </div>
  );
}
