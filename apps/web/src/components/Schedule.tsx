import { useState } from "react";
import { today, shift, ist, complete } from "../../../api/src/services/desk";
import { Avatar, Tools, Table, money } from "./DeskUi";
import { Scanner } from "./Operations";
import { QRCodeSVG } from "qrcode.react";
export const holidays: Record<string, string> = Object.fromEntries(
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
    [scan, camera] = useState("");
  const staff = d.people.filter((x) => x.kind === "person"),
    people = staff.filter(
      (x) =>
        (!dept || dept === x.department) &&
        x.name.toLowerCase().includes(name.toLowerCase()),
    ),
    p = people.find((x) => x.id === id) || people[0];
  const jobs = d.jobs.filter(
    (j) =>
      (!j.person || people.some((x) => x.id === j.person)) && j.date >= date,
  );
  const period = date.slice(0, year ? 4 : 7);
  const history = d.log.filter(
      (e) => e.person === p?.id && e.date.startsWith(period),
    ),
    reviews = history.filter((e) => e.kind === "review");
  const full =
    d.workspace.full || d.workspace.modules?.includes("Team payroll");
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

        <input
          type="date"
          aria-label="Date"
          value={date}
          onChange={(e) => e.target.value && pick(e.target.value)}
        />
      </div>
      {tab === "Jobs" ? (
        <section className="sheet">
          <h2>Jobs from {date}</h2>
          <Table {...{ d, jobs, open }} />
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
                        style={{ borderLeft: "4px solid " + x.tint }}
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
              {full && (
                <details>
                  <summary>Issue monthly payslip</summary>
                  <form
                    className="stack"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      const a = Object.fromEntries(new FormData(f));
                      if (
                        confirm(
                          "Issue this statement to " +
                            p.name +
                            "? This does not transfer funds.",
                        )
                      )
                        await send({
                          kind: "slip",
                          person: p.id,
                          month: a.month,
                          extra: Number(a.extra),
                          deductions: Number(a.deductions),
                        });
                    }}
                  >
                    <label>
                      Pay month
                      <input
                        required
                        type="month"
                        name="month"
                        defaultValue={date.slice(0, 7)}
                      />
                    </label>
                    <p>Basic · {money(p.pay)}</p>
                    <label>
                      Allowances and overtime
                      <input
                        name="extra"
                        type="number"
                        min="0"
                        defaultValue="0"
                        step=".01"
                      />
                    </label>
                    <label>
                      Deductions
                      <input
                        name="deductions"
                        type="number"
                        min="0"
                        defaultValue="0"
                        step=".01"
                      />
                    </label>
                    <button className="primary">Issue statement</button>
                    {d.slips
                      ?.filter((x) => x.person === p.id)
                      .map((x) => (
                        <small key={x.month}>
                          {x.month} · {money(x.base + x.extra - x.deductions)}{" "}
                          issued
                        </small>
                      ))}
                  </form>
                </details>
              )}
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
