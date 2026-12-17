import {
  Staff,
  Board,
  Job,
  complete,
  today,
  initial,
} from "../../../api/src/services/desk";
import {
  ClipboardList,
  Truck,
  Users,
  CheckCircle2,
  X,
  ArrowUpRight,
} from "lucide-react";
import { ReactNode, useRef, useEffect } from "react";
export type Send = (a: Record<string, unknown>) => Promise<boolean>;
export type Tools = {
  d: Board;
  send: Send;
  assign: (
    person?: string,
    date?: string,
    time?: string,
    activity?: string,
  ) => void;
  open: (j: Job) => void;
};
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export function Photo({ set }: { set: (s: string) => void }) {
  return (
    <input
      type="file"
      accept="image/*"
      onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const img = await createImageBitmap(file),
            c = document.createElement("canvas"),
            g = c.getContext("2d")!;
          c.width = c.height = 216;
          g.fillStyle = "white";
          g.fillRect(0, 0, 216, 216);
          const k = 216 / Math.max(img.width, img.height);
          g.drawImage(
            img,
            (216 - img.width * k) / 2,
            (216 - img.height * k) / 2,
            img.width * k,
            img.height * k,
          );
          img.close();
          set(c.toDataURL("image/jpeg", 0.85));
        } catch {
          alert("Choose a supported image");
        }
      }}
    />
  );
}
export function Avatar({ p }: { p?: Staff }) {
  if (!p) return null;
  return p.photo ? (
    <img className="face" src={p.photo} alt="" />
  ) : (
    <span className={"face tone" + (p.name.charCodeAt(0) % 4)}>
      {p.name
        .split(" ")
        .map((x) => x[0])
        .join("")
        .slice(0, 2)}
    </span>
  );
}
export function Modal({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Status({ status: s }: { status: string }) {
  return (
    <span
      className={
        "badge tone" +
        (complete(s) ? 3 : s === "Scheduled" ? 0 : s === "In progress" ? 2 : 1)
      }
    >
      {s}
    </span>
  );
}
export function Feed({ d }: { d: Board }) {
  const rows = d.log.filter((e) => e.kind === "update");
  return (
    <section className="sheet">
      <h2>Team updates</h2>
      {!rows.length && <small>Updates appear here as staff report in.</small>}
      {rows.slice(0, 40).map((e) => {
        const p = d.people.find((p) => p.id === e.person);
        return (
          <div className="line" key={e.id}>
            <Avatar p={p} />
            <div>
              <strong>{p?.name}</strong>
              <small>
                {e.status && e.status !== e.text ? e.status + " · " : ""}
                {e.text}
              </small>
              {e.lat != null && (
                <a
                  className="ink"
                  target="_blank"
                  rel="noreferrer"
                  href={"https://maps.google.com/?q=" + e.lat + "," + e.lng}
                >
                  {e.lat.toFixed(5)}, {e.lng?.toFixed(5)} ↗
                </a>
              )}
            </div>
            <small className="ml-auto">
              {e.date !== today() && e.date} {e.time}
            </small>
          </div>
        );
      })}
    </section>
  );
}
export function Table({
  d,
  jobs,
  open,
}: {
  d: Board;
  jobs: Job[];
  open: (j: Job) => void;
}) {
  return !jobs.length ? (
    <p className="p-6 text-secondary">No jobs scheduled here.</p>
  ) : (
    <div className="scroll">
      <table className="jobs">
        <thead>
          <tr>
            {["Time", "Job / Location", "Assigned to", "Status", ""].map(
              (x) => (
                <th key={x}>{x}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => {
            const p = d.people.find((p) => p.id === j.person);
            return (
              <tr
                style={{
                  borderLeft: "4px solid " + (p?.tint || "transparent"),
                }}
                key={j.id}
                onClick={() => open(j)}
              >
                <td>
                  {j.time}
                  {j.date !== today() && <small>{j.date}</small>}
                </td>
                <td>
                  <button>
                    <strong>
                      {j.activity && j.activity !== "Job"
                        ? j.activity + " · "
                        : ""}
                      {j.title}
                    </strong>
                  </button>
                  <small>{j.place}</small>
                </td>
                <td>
                  <span className="cluster">
                    <Avatar p={p} />
                    {p?.name || "Unassigned"}
                  </span>
                </td>
                <td>
                  <Status status={j.status} />
                </td>
                <td>
                  <ArrowUpRight size={16} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function Overview({
  d,
  open,
  go,
}: {
  d: Board;
  open: (j: Job) => void;
  go: (s: string) => void;
}) {
  const jobs = d.jobs.filter((j) => j.date === today()),
    staff = d.people.filter((p) => p.kind === "person"),
    active = jobs.filter(
      (j) => !complete(j.status) && j.status !== "Scheduled",
    ),
    done = jobs.filter((j) => complete(j.status)).length;
  const on = staff.filter(
      (p) =>
        d.log.find(
          (e) =>
            e.date === today() &&
            e.person === p.id &&
            ["in", "out"].includes(e.kind),
        )?.kind === "in",
    ),
    busy = on.filter((p) => active.some((j) => j.person === p.id)).length;
  const pc = (n: number) => (100 * n) / (staff.length || 1);
  return (
    <>
      <div className="metrics">
        {["Today's jobs", "In progress", "On duty", "Completed"].map((s, i) => {
          const Icon = [ClipboardList, Truck, Users, CheckCircle2][i],
            count = [jobs.length, active.length, on.length, done][i];
          const points = Array.from({ length: 12 }, (_, h) => {
            const by = (time: string) => parseInt(time) <= 7 + h;
            const n =
              i === 2
                ? on.filter((p) =>
                    d.log.some(
                      (e) =>
                        e.person === p.id &&
                        e.date === today() &&
                        e.kind === "in" &&
                        by(e.time),
                    ),
                  ).length
                : (i === 1 ? active : jobs).filter(
                    (j) => by(j.time) && (i !== 3 || complete(j.status)),
                  ).length;
            return h * 10 + "," + (40 - (36 * n) / (count || 1));
          }).join(" ");
          return (
            <button key={s} onClick={() => go(i === 2 ? "Staff" : "Jobs")}>
              <span className="cluster">
                <Icon size={19} />
                {s}
              </span>
              <b>{count}</b>
              <span>
                {
                  [
                    jobs.length - active.length - done + " scheduled",
                    "Across " +
                      new Set(active.map((j) => j.branch)).size +
                      " branches",
                    staff.length + " staff total",
                    Math.round((done * 100) / (jobs.length || 1)) +
                      "% of today’s jobs",
                  ][i]
                }
              </span>
              <svg viewBox="0 0 110 46" aria-hidden>
                <polygon
                  points={"0,46 " + points + " 110,46"}
                  fill="#ffffff18"
                />
                <polyline
                  points={points}
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                />
              </svg>
            </button>
          );
        })}
      </div>
      <div className="split">
        <section className="sheet">
          <div className="row">
            <h2>Today’s jobs</h2>
            <button className="ink" onClick={() => go("Jobs")}>
              View all jobs →
            </button>
          </div>
          <Table d={d} jobs={jobs.slice(0, 8)} open={open} />
        </section>
        <div className="stack">
          <section className="sheet">
            <h2>Team availability</h2>
            <div className="availability">
              <div
                className="ring"
                style={{
                  background:
                    "conic-gradient(#0cab89 " +
                    pc(on.length - busy) +
                    "%,#7653df 0 " +
                    pc(on.length) +
                    "%,#abb6cf 0)",
                }}
              >
                <div>
                  <b>{staff.length}</b>
                  <small>Staff</small>
                </div>
              </div>
              <div>
                {["Available", "On a job", "Off duty"].map((s, i) => (
                  <div key={s} className="cluster">
                    <i
                      className="dot"
                      style={{
                        background: ["#0cab89", "#7653df", "#abb6cf"][i],
                      }}
                    />
                    {s}
                    <b className="ml-auto">
                      {[on.length - busy, busy, staff.length - on.length][i]}
                    </b>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <Feed d={d} />
        </div>
      </div>
    </>
  );
}
export function Preview() {
  const d = { ...initial(true), workspace: {} as Board["workspace"] };
  return (
    <div
      className="mini"
      aria-hidden="true"
      ref={(el) => {
        if (el) el.inert = true;
      }}
    >
      <div>
        <h1>Operations overview</h1>
        <Overview d={d} open={() => {}} go={() => {}} />
      </div>
    </div>
  );
}
