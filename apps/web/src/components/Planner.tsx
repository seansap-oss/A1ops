import { useState } from "react";
import {
  today,
  shift,
  Reminder,
  occurs,
  ist,
} from "../../../api/src/services/desk";
import { Modal, Table, Tools } from "./DeskUi";
import { ChevronLeft, ChevronRight, Plus, Bell } from "lucide-react";
const day = (s: string) => new Date(s).getUTCDay();
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const format = (s: string, options: Intl.DateTimeFormatOptions) =>
  new Date(s).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
function step(date: string, n: number) {
  const d = new Date(date),
    num = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const end = new Date(d);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(num, end.getUTCDate()));
  return d.toISOString().slice(0, 10);
}
function grid(s: string) {
  const first = s.slice(0, 7) + "-01",
    offset = (day(first) + 6) % 7;
  const count = Number(shift(step(first, 1), -1).slice(8));
  return Array.from({ length: 7 * Math.ceil((offset + count) / 7) }, (_, i) =>
    shift(first, i - offset),
  );
}
type Props = Tools & {
  branch: string;
  branches: string[];
  filter: (s: string) => void;
  field: boolean;
  holidays: Record<string, string>;
};
export function Planner({
  d,
  send,
  open,
  assign,
  field,
  branch,
  branches,
  filter,
  holidays,
}: Props) {
  const [date, pick] = useState(today()),
    [mode, view] = useState(innerWidth < 600 ? "Day" : "Week"),
    [name, find] = useState(""),
    [dept, choose] = useState(""),
    [draft, edit] = useState<Partial<Reminder>>(),
    [slot, create] = useState<{ date: string; time: string; person: string }>();
  const staff = d.people.filter((x) => x.kind === "person"),
    people = staff.filter(
      (x) =>
        (!dept || dept === x.department) &&
        x.name.toLowerCase().includes(name.toLowerCase()),
    ),
    jobs = d.jobs.filter((j) => people.some((p) => p.id === j.person)),
    reminders = d.reminders || [];
  const week = Array.from({ length: 7 }, (_, i) =>
    shift(date, i - ((day(date) + 6) % 7)),
  );
  const navigate = (n: number) =>
    pick(
      mode === "Day"
        ? shift(date, n)
        : mode === "Month"
          ? step(date, n)
          : mode === "Year"
            ? step(date, 12 * n)
            : shift(date, n * 7),
    );
  function add(
    s = date,
    person = people.length === 1 ? people[0].id : "",
    time = "09:00",
  ) {
    if (field) edit({ date: s, time });
    else create({ date: s, time, person });
  }
  const on = (s: string) => reminders.filter((r) => occurs(r, s));
  function notes(s: string, h = "") {
    return on(s)
      .filter((r) => r.time.startsWith(h))
      .map((r) => (
        <button className="event personal" key={r.id} onClick={() => edit(r)}>
          <Bell size={12} />
          {r.time} {r.title}
        </button>
      ));
  }
  function hours(s: string, p: (typeof people)[number]) {
    const custom = jobs.find(
      (j) => j.activity === "Shift" && j.person === p.id && j.date === s,
    );
    return custom
      ? custom.time + " – " + custom.until
      : p.days.includes(day(s))
        ? p.start + " – " + p.end
        : "Off";
  }
  function events(s: string, person = "", hour = "") {
    return jobs
      .filter(
        (j) =>
          j.date === s &&
          (!person || j.person === person) &&
          j.time.startsWith(hour),
      )
      .map((j) => (
        <button
          key={j.id}
          className="event"
          style={{ borderColor: people.find((p) => p.id === j.person)?.tint }}
          onClick={() => open(j)}
          title={j.title + " · " + j.status}
        >
          {j.time}{" "}
          {j.activity && j.activity !== "Job" ? j.activity + " · " : ""}
          {j.title}
        </button>
      ));
  }
  const title =
    mode === "Year"
      ? date.slice(0, 4)
      : mode === "Week" || mode === "List"
        ? format(week[0], { day: "numeric", month: "short" }) +
          " – " +
          format(week[6], { day: "numeric", month: "short", year: "numeric" })
        : format(date, {
            day: mode === "Day" ? "numeric" : undefined,
            month: "long",
            year: "numeric",
          });
  function summary(s: string) {
    const items = [...notes(s), ...events(s)];
    if (!items.length) return null;
    return (
      <>
        <div className="previewEvents">
          {items.slice(0, 2)}
          {items.length > 2 && (
            <button className="ink" onClick={() => showDay(s)}>
              +{items.length - 2} more
            </button>
          )}
        </div>
        <button className="mobileCount" onClick={() => showDay(s)}>
          {items.length}
        </button>
      </>
    );
  }
  const showDay = (s: string) => {
    pick(s);
    view("Day");
  };
  return (
    <section className="planner stack">
      <div className="row wrap">
        <div className="cluster wrap">
          <h1>Calendar &amp; roster</h1>
          <button className="control" onClick={() => pick(today())}>
            Today
          </button>
          <button aria-label="Previous period" onClick={() => navigate(-1)}>
            <ChevronLeft size={18} />
          </button>
          <b>{title}</b>
          <button aria-label="Next period" onClick={() => navigate(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="cluster wrap">
          {["Week", "List", "Day"].includes(mode) && (
            <button
              aria-label="Previous month"
              title="Previous month"
              onClick={() => pick(step(date, -1))}
            >
              «
            </button>
          )}
          <input
            aria-label="Date"
            type="date"
            value={date}
            onChange={(e) => e.target.value && pick(e.target.value)}
          />
          {["Week", "List", "Day"].includes(mode) && (
            <button
              aria-label="Next month"
              title="Next month"
              onClick={() => pick(step(date, 1))}
            >
              »
            </button>
          )}
          <button
            className="primary"
            onClick={() =>
              mode === "Reminders"
                ? edit({ date, time: ist().slice(11) })
                : add()
            }
          >
            <Plus size={16} />
            Create
          </button>
        </div>
      </div>
      <div className="row wrap">
        <div className="cluster wrap">
          {!field && (
            <>
              <input
                placeholder="Search by name"
                type="search"
                value={name}
                onChange={(e) => find(e.target.value)}
              />
              <select
                aria-label="Department"
                value={dept}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">All departments</option>
                {[...new Set(staff.map((x) => x.department))]
                  .filter(Boolean)
                  .map((k) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
            </>
          )}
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
        </div>
        <div className="switcher">
          {["Day", "Week", "Month", "Year", "List", "Reminders"].map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => view(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="sheet">
        {mode === "Week" && (
          <div className="scroll roster">
            <table>
              <thead>
                <tr>
                  <th>Weekly roster · IST</th>
                  {week.map((s) => (
                    <th key={s}>
                      <button
                        className={s === today() ? "ink" : ""}
                        onClick={() => showDay(s)}
                      >
                        {format(s, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </button>
                      <small className="holiday">{holidays[s]}</small>
                      {notes(s)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <td style={{ borderLeft: "4px solid " + p.tint }}>
                      <strong>{p.name}</strong>
                      <small>{p.department}</small>
                    </td>
                    {week.map((s) => (
                      <td key={s}>
                        <button
                          className="slot"
                          title="Create"
                          onClick={() => add(s, p.id, p.start)}
                        >
                          {hours(s, p)}
                        </button>
                        {events(s, p.id)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!people.length && <p className="pad">No matching staff</p>}
          </div>
        )}
        {mode === "Month" && (
          <div className="month">
            {weekdays.map((x) => (
              <strong key={x}>{x}</strong>
            ))}
            {grid(date).map((s) => (
              <div
                key={s}
                className={
                  (date === s ? "chosen " : "") +
                  (s.slice(5, 7) !== date.slice(5, 7) ? "muted" : "")
                }
                onClick={(e) => {
                  if (e.target === e.currentTarget) add(s);
                }}
              >
                <button
                  className={today() === s ? "ink" : ""}
                  onClick={() => showDay(s)}
                >
                  {+s.slice(8)}
                </button>
                <button
                  aria-label={"Create on " + s}
                  className="float-right"
                  onClick={() => add(s)}
                >
                  +
                </button>
                <small className="holiday">{holidays[s]}</small>
                {summary(s)}
              </div>
            ))}
          </div>
        )}
        {mode === "Year" && (
          <div className="year">
            {Array.from({ length: 12 }, (_, i) => {
              const start = step(date.slice(0, 4) + "-01-01", i);
              return (
                <section key={start}>
                  <button
                    className="ink"
                    onClick={() => {
                      pick(start);
                      view("Month");
                    }}
                  >
                    {format(start, { month: "long" })}
                  </button>
                  <div>
                    {weekdays.map((x) => (
                      <small key={x}>{x[0]}</small>
                    ))}
                    {grid(start).map((s) =>
                      s.slice(0, 7) !== start.slice(0, 7) ? (
                        <span key={s} />
                      ) : (
                        <button
                          key={s}
                          title={holidays[s] || s}
                          className={
                            (holidays[s] ? "holiday " : "") +
                            (jobs.some((j) => j.date === s) || on(s).length
                              ? "marked "
                              : "") +
                            (today() === s ? "chosen" : "")
                          }
                          onClick={() => showDay(s)}
                        >
                          {+s.slice(8)}
                        </button>
                      ),
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
        {mode === "Day" && (
          <>
            <div className="row">
              <b>{format(date, { weekday: "long" })} · IST</b>
              <span className="holiday">{holidays[date]}</span>
            </div>
            <div
              className="scroll hours"
              key={date}
              ref={(el) => {
                if (el && !el.dataset.ready) {
                  el.dataset.ready = "1";
                  el.scrollTop =
                    el.children[8]?.getBoundingClientRect().top -
                    el.getBoundingClientRect().top;
                }
              }}
            >
              {Array.from({ length: 24 }, (_, i) => {
                const h = String(i).padStart(2, "0");
                return (
                  <div className="line" key={i}>
                    <button
                      className="ink"
                      onClick={() => add(date, undefined, h + ":00")}
                    >
                      {h}:00 ＋
                    </button>
                    <div>
                      {events(date, "", h)}
                      {notes(date, h)}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        {mode === "List" && (
          <>
            <Table
              d={d}
              jobs={jobs.filter((j) => week.includes(j.date))}
              open={open}
            />
            {week
              .filter((s) => on(s).length)
              .map((s) => (
                <div className="line" key={s}>
                  {s}
                  {notes(s)}
                </div>
              ))}
          </>
        )}
        {mode === "Reminders" && (
          <>
            <div className="row">
              <h2>My reminders</h2>
              <button
                className="control"
                onClick={() => edit({ date, time: ist().slice(11) })}
              >
                Add reminder
              </button>
            </div>
            <p className="px-5 pb-4 text-secondary">
              Private to your account. Keep the workspace open for alerts in
              IST. Monthly and yearly repeats skip dates that don’t exist.
            </p>
            {[...reminders]
              .sort(
                (a, b) =>
                  Number(a.done) - Number(b.done) ||
                  (a.date + a.time).localeCompare(b.date + b.time),
              )
              .map((r) => (
                <div className="line" key={r.id}>
                  <input
                    aria-label={"Complete " + r.title}
                    type="checkbox"
                    checked={r.done}
                    onChange={() =>
                      send({ ...r, kind: "reminder", done: !r.done })
                    }
                  />
                  <button
                    className={r.done ? "line-through" : ""}
                    onClick={() => edit(r)}
                  >
                    {r.title}
                  </button>
                  <small className="ml-auto">
                    {r.date} · {r.time} · {r.repeat}
                  </small>
                </div>
              ))}
          </>
        )}
      </div>
      <small>
        IST · 2026 holidays from{" "}
        <a
          className="ink"
          href="https://egazettemanipur.mn.gov.in/OPENFILE1.aspx?ID=213%2FEG%2F2025-27%2F11%2F2025+%28E.G.%29+&etype=SPECIAL#page=2"
        >
          Manipur
        </a>{" "}
        and{" "}
        <a className="ink" href="https://www.cgca.gov.in/ccadl/list-of-holiday">
          central offices (Delhi)
        </a>
        . Shifts show normal hours.
      </small>
      {slot && (
        <Modal title={"Create · " + slot.date} close={() => create(undefined)}>
          <div className="stack">
            <button
              className="primary"
              onClick={() => {
                create(undefined);
                assign(slot.person, slot.date, slot.time);
              }}
            >
              Assign job
            </button>
            {["Meeting", "Appointment", "Shift"].map((k) => (
              <button
                key={k}
                className="control"
                onClick={() => {
                  create(undefined);
                  assign(slot.person, slot.date, slot.time, k);
                }}
              >
                {k}
              </button>
            ))}
            <button
              className="control"
              onClick={() => {
                create(undefined);
                edit({ date: slot.date, time: slot.time });
              }}
            >
              Personal reminder
            </button>
          </div>
        </Modal>
      )}
      {draft && (
        <Modal title="Personal reminder" close={() => edit(undefined)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await send({
                  ...draft,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  kind: "reminder",
                  done: false,
                })
              )
                edit(undefined);
            }}
          >
            <label>
              Reminder
              <input
                required
                name="title"
                maxLength={200}
                defaultValue={draft.title}
              />
            </label>
            <div className="pair">
              <input
                required
                type="date"
                name="date"
                defaultValue={draft.date}
              />
              <input
                required
                type="time"
                name="time"
                defaultValue={draft.time}
              />
            </div>
            <label>
              Repeat
              <select name="repeat" defaultValue={draft.repeat}>
                {["Once", "Daily", "Weekly", "Monthly", "Yearly"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <button className="primary">Save reminder</button>
            {draft.id && (
              <button
                type="button"
                onClick={async () => {
                  if (
                    confirm("Delete this reminder series?") &&
                    (await send({
                      kind: "reminder",
                      id: draft.id,
                      remove: true,
                    }))
                  )
                    edit(undefined);
                }}
              >
                Delete reminder
              </button>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}
