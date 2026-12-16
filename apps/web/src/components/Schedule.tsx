import { useState } from "react";
import { today, shift, ist, complete } from "../../../api/src/services/desk";
import { Avatar, Tools, Table, money } from "./DeskUi";
import { Scanner } from "./Operations";
import { QRCodeSVG } from "qrcode.react";
const holidays: Record<string, string> = Object.fromEntries(
  "01-01 New Year / Gaan Ngai|01-09 Maharaja Gambhir Singh|01-26 Republic Day|02-15 Lui-Ngai-Ni|03-03 Yaosang|03-04 Yaosang / Holi|03-19 Sajibu Cheiraoba|03-21 Eid|04-03 Good Friday|04-14 Cheiraoba|04-23 Khongjom Day|05-01 May Day / Buddha Purnima|05-27 Bakrid|07-16 Kang|08-13 Patriots’ Day|08-15 Independence Day|08-26 Milad|09-04 Janmashtami|09-30 Irawat Day|10-02 Gandhi Jayanti|10-11 Mera Chaoren Houba|10-19 Durga Ashtami|10-26 Mera Houchongba|11-01 Kut|11-09 Diwali|11-11 Ningol Chakkouba|12-12 Nupi Lal|12-25 Christmas|03-26 Ram Navami (Central)|03-31 Mahavir Jayanti (Central)|06-26 Muharram (Central)|10-20 Dussehra (Central)|11-08 Diwali (Central)|11-24 Guru Nanak Jayanti (Central)"
    .split("|")
    .map((s) => ["2026-" + s.slice(0, 5), s.slice(6)]),
);
const day = (s: string) => new Date(s).getUTCDay();
export function Schedule({
  d,
  send,
  assign,
  open,
  tab,
}: Tools & { tab: string }) {
  const [date, pick] = useState(today()),
    [name, find] = useState(""),
    [dept, filter] = useState(""),
    [id, select] = useState(""),
    [year, annual] = useState(false),
    [scan, camera] = useState(""),
    [list, toggle] = useState(false);
  const staff = d.people.filter((x) => x.kind === "person"),
    people = staff.filter(
      (x) =>
        (!dept || dept === x.department) &&
        x.name.toLowerCase().includes(name.toLowerCase()),
    ),
    p = people.find((x) => x.id === id) || people[0];
  const week = Array.from({ length: 7 }, (_, i) =>
    shift(date, i - ((day(date) + 6) % 7)),
  );
  const jobs = d.jobs.filter(
    (j) =>
      people.some((x) => x.id === j.person) &&
      (tab === "Jobs" ? j.date >= date : week.includes(j.date)),
  );
  const period = date.slice(0, year ? 4 : 7);
  const history = d.log.filter(
      (e) => e.person === p?.id && e.date.startsWith(period),
    ),
    reviews = history.filter((e) => e.kind === "review");
  const full = d.workspace.full;
  return (
    <div className="stack">
      <div className="cluster wrap">
        <input
          type="search"
          placeholder="Search by name"
          value={name}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="Department"
          value={dept}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All departments</option>
          {[...new Set(staff.map((x) => x.department))]
            .filter(Boolean)
            .map((k) => (
              <option key={k}>{k}</option>
            ))}
        </select>
        {tab === "Calendar" && (
          <button className="control" onClick={() => pick(shift(date, -7))}>
            ← Week
          </button>
        )}
        <input
          type="date"
          aria-label="Date"
          value={date}
          onChange={(e) => e.target.value && pick(e.target.value)}
        />
        {tab === "Calendar" && (
          <>
            <button className="control" onClick={() => pick(shift(date, 7))}>
              Week →
            </button>
            <button className="control" onClick={() => toggle(!list)}>
              {list ? "Weekly roster" : "List view"}
            </button>
          </>
        )}
      </div>
      {tab === "Jobs" || list ? (
        <section className="sheet">
          <h2>{list ? "Jobs this week" : "Jobs from " + date}</h2>
          <Table {...{ d, jobs, open }} />
        </section>
      ) : tab === "Calendar" ? (
        <section className="sheet">
          <h2>Weekly roster · IST</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Staff</th>
                  {week.map((s) => (
                    <th key={s} className={s === today() ? "ink" : ""}>
                      {new Date(s).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        timeZone: "UTC",
                      })}
                      <small className="text-orange-500">{holidays[s]}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <strong>{x.name}</strong>
                      <small>{x.department}</small>
                    </td>
                    {week.map((s) => (
                      <td key={s}>
                        {x.days.includes(day(s))
                          ? x.start + " – " + x.end
                          : "Off"}
                        {jobs
                          .filter((j) => j.date === s && j.person === x.id)
                          .map((j) => (
                            <div key={j.id}>
                              <button
                                className={
                                  "badge tone" + (complete(j.status) ? 3 : 1)
                                }
                                onClick={() => open(j)}
                              >
                                {j.time} {j.title}
                              </button>
                            </div>
                          ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pad">
            India &amp; Manipur ·{" "}
            <a
              className="ink"
              href="https://egazettemanipur.mn.gov.in/OPENFILE1.aspx?ID=213%2FEG%2F2025-27%2F11%2F2025+%28E.G.%29+&etype=SPECIAL#page=2"
            >
              2026 state general holidays
            </a>{" "}
            and{" "}
            <a
              className="ink"
              href="https://www.cgca.gov.in/ccadl/list-of-holiday"
            >
              central offices (Delhi)
            </a>{" "}
            · Shifts show normal working hours.
          </p>
        </section>
      ) : (
        <div className="split">
          <section className="sheet">
            <div className="row">
              <h2>Attendance · {date}</h2>
              {full && (
                <b>{money(people.reduce((s, x) => s + x.pay, 0))} / month</b>
              )}
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>In</th>
                    <th>Out</th>
                    <th>Method</th>
                    {full && <th>Monthly pay</th>}
                  </tr>
                </thead>
                <tbody>
                  {people.map((x) => {
                    const events = d.log.filter(
                        (e) => e.person === x.id && e.date === date,
                      ),
                      start = events.find((e) => e.kind === "in");
                    return (
                      <tr
                        key={x.id}
                        onClick={() => {
                          camera("");
                          select(x.id);
                        }}
                        className={p === x ? "bg-elevated" : ""}
                      >
                        <td>
                          <button className="cluster">
                            <Avatar p={x} />
                            {x.name}
                          </button>
                        </td>
                        <td>{start?.time || "—"}</td>
                        <td>
                          {events.find((e) => e.kind === "out")?.time || "—"}
                        </td>
                        <td>{start?.text}</td>
                        {full && <td>{money(x.pay)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          {p && (
            <section className="sheet pad stack" key={p.id}>
              <h2>{p.name}</h2>
              <button className="control" onClick={() => assign(p.id)}>
                Assign job
              </button>
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = Object.fromEntries(new FormData(e.currentTarget));
                  if (f.text === "QR scan") {
                    camera(String(f.kind));
                    return;
                  }
                  await send({ ...f, date, person: p.id });
                }}
              >
                <div className="pair">
                  <select name="kind" aria-label="Clock">
                    <option value="in">Clock in</option>
                    <option value="out">Clock out</option>
                  </select>
                  <input
                    name="time"
                    required
                    type="time"
                    defaultValue={ist().slice(11)}
                  />
                </div>
                <select
                  name="text"
                  aria-label="Method"
                  onChange={() => camera("")}
                >
                  <option>Manual</option>
                  <option>QR scan</option>
                  <option value="Biometric">Biometric terminal record</option>
                </select>
                <button className="primary">Record attendance</button>
                {scan && (
                  <Scanner
                    done={(value) => {
                      camera("");
                      if (value !== "staff:" + d.workspace.id + ":" + p.id)
                        return alert("Badge does not match this staff member");
                      void send({
                        kind: scan,
                        person: p.id,
                        date: today(),
                        time: ist().slice(11),
                        text: "QR scan",
                      });
                    }}
                  />
                )}
              </form>
              <details>
                <summary>Staff QR badge</summary>
                <QRCodeSVG
                  value={"staff:" + d.workspace.id + ":" + p.id}
                  marginSize={4}
                />
              </details>
              <h2>Performance review</h2>
              <button className="control" onClick={() => annual(!year)}>
                {period} · Show {year ? "month" : "year"}
              </button>
              <p>
                {
                  d.jobs.filter(
                    (j) =>
                      j.date.startsWith(period) &&
                      j.person === p.id &&
                      complete(j.status),
                  ).length
                }{" "}
                jobs completed{" "}
                {full &&
                  " · " +
                    money(reviews.reduce((n, e) => n + (e.bonus || 0), 0)) +
                    " bonus"}
              </p>
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    a = Object.fromEntries(new FormData(f));
                  if (
                    await send({
                      kind: "review",
                      person: p.id,
                      text: a.text,
                      bonus: Number(a.bonus || 0),
                    })
                  )
                    f.reset();
                }}
              >
                <textarea placeholder="Daily remark" name="text" required />
                {full && (
                  <input
                    placeholder="Suggested bonus (₹)"
                    name="bonus"
                    type="number"
                    min="0"
                  />
                )}
                <button className="primary">Save today’s review</button>
              </form>
              {reviews.map((e) => (
                <p key={e.id}>
                  {e.date} · {e.text} {e.bonus ? money(e.bonus) : ""}
                </p>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
