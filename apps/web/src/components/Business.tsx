import { useState, useEffect } from "react";
import { Board, Sale, shift, today } from "../../../api/src/services/desk";
import { Modal, Send, money } from "./DeskUi";
import {
  Building2,
  LayoutGrid,
  List,
  Plus,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";
type Props = {
  d: Board;
  send: Send;
  scoped: boolean;
  launch: (id: string, tab: string) => void;
};
export function Business({ d, send, scoped, launch }: Props) {
  const [compact, resize] = useState(innerWidth <= 960);
  useEffect(() => {
    const media = matchMedia("(max-width:960px)");
    const handler = () => resize(media.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);
  const w = d.workspace,
    locations = w.locations || [],
    brands = d.brands || [w.name];
  const [brand, filter] = useState(""),
    [location, select] = useState(""),
    [list, toggle] = useState(false),
    [modal, show] = useState(""),
    [metric, focus] = useState(2),
    [dept, group] = useState(""),
    [date, pick] = useState(today());
  const owner = (id: string) => d.mapping?.[id] || brands[0];
  const branches = locations.filter((x) => !brand || owner(x.id) === brand);
  const active = branches.find((x) => x.id === location);
  const sales = [...(d.ledger || []), ...(w.sales || [])].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const visible = sales.filter(
    (x) =>
      (active
        ? active.id === x.branch
        : branches.some((b) => b.id === x.branch)) &&
      (!dept || dept === x.department) &&
      x.date <= date,
  );
  const month = date.slice(0, 7),
    monday = shift(date, -((new Date(date).getUTCDay() + 6) % 7));
  const income = (x: Sale) => x.kind === "POS" || x.kind === "Receipt";
  const sum = (rows: Sale[]) =>
    rows.reduce(
      (n, x) =>
        n + Math.round(x.amount * 100) * (x.kind === "Expense" ? -1 : 1),
      0,
    ) / 100;
  const monthly = visible.filter((x) => x.date.startsWith(month));
  const periods = [
    visible.filter((x) => income(x) && x.date === date),
    visible.filter((x) => income(x) && x.date >= monday),
    monthly.filter(income),
    monthly.filter((x) => x.kind === "Expense"),
    monthly.filter((x) => x.kind !== "Outstanding"),
    visible.filter((x) => x.kind === "Outstanding"),
  ];
  const labels = [
    date === today() ? "Today’s sales" : "Day sales",
    "Week to date",
    "Month to date",
    "Monthly expenses",
    "Net cash flow",
    "Outstanding",
  ];
  const totals = periods.map((rows, i) => sum(rows) * (i === 3 ? -1 : 1));
  const dates = Array.from({ length: 7 }, (_, i) => shift(date, i - 6));
  const daily = dates.map((s) =>
    sum(visible.filter((x) => x.date === s && income(x))),
  );
  const departments = [
    ...new Set([
      ...d.people.map((x) => x.department),
      ...sales.map((x) => x.department),
      "Sales",
    ]),
  ]
    .filter(Boolean)
    .sort();
  function changeBranch(id: string) {
    select(id);
    group("");
    focus(2);
  }
  const capacity = locations.length >= (w.limit || 0);
  const metrics = periods[metric];
  return (
    <div className="erp">
      <aside className="sheet stack pad">
        <button
          className="cluster ink"
          onClick={() => {
            filter("");
            changeBranch("");
          }}
        >
          <LayoutGrid size={17} />
          Business overview
        </button>
        <details open={!compact}>
          <summary>
            Brands &amp; locations · {locations.length}/{w.limit}
          </summary>
          {brands.map((name) => (
            <details open key={name}>
              <summary>
                <button
                  className={name === brand ? "ink" : ""}
                  onClick={() => {
                    filter(name);
                    changeBranch("");
                  }}
                >
                  {name}
                </button>
              </summary>
              {locations
                .filter((b) => owner(b.id) === name)
                .map((b) => (
                  <button
                    key={b.id}
                    className={"side " + (location === b.id ? "chosen" : "")}
                    onClick={() => {
                      filter(name);
                      changeBranch(b.id);
                    }}
                  >
                    <Building2 size={15} />
                    {b.name}
                  </button>
                ))}
            </details>
          ))}
          {w.full && (
            <div className="stack">
              <button className="control" onClick={() => show("Add brand")}>
                + Add brand
              </button>
              {capacity ? (
                <button
                  className="control"
                  disabled={
                    !!(d.request && d.request > w.limit!) || w.limit === 100
                  }
                  onClick={() => send({ kind: "capacity" })}
                >
                  {d.request && d.request > w.limit!
                    ? "Location requested"
                    : w.limit === 100
                      ? "Plan limit reached"
                      : "Request additional location"}
                </button>
              ) : (
                <button
                  className="primary"
                  onClick={() => show("Add location")}
                >
                  + Add location
                </button>
              )}
            </div>
          )}
        </details>
        {!scoped && (
          <details open={!compact}>
            <summary>ERP modules</summary>
            {[
              ["dispatch", "Dispatch & GPS Calendar"],
              ["inventory", "QR Catalog & Stock Take"],
              ["pos", "Repair-to-POS Gate"],
              ["finance", "GST & Nil Filing"],
              ["ai", "Owner AI & Audio Alerts"],
            ].map(([key, label]) => (
              <button
                key={key}
                className="side"
                disabled={!branches.length}
                onClick={() => launch(active?.id || branches[0].id, key)}
              >
                {label}
                <ChevronRight className="ml-auto" />
              </button>
            ))}
            <small>
              {active?.name || branches[0]?.name} · Default location
            </small>
          </details>
        )}
      </aside>
      <div className="stack">
        <div className="row wrap">
          <div>
            <h1>{active?.name || "Business overview"}</h1>
            <small>
              {brand || w.name} · {locations.length} of {w.limit} locations
            </small>
          </div>
          <div className="cluster wrap">
            {active && w.full && (
              <button className="control" onClick={() => show("Change brand")}>
                Change brand
              </button>
            )}
            <input
              type="date"
              aria-label="Report date"
              max={today()}
              value={date}
              onChange={(e) => {
                if (e.target.value) pick(e.target.value);
              }}
            />
            {w.full && (
              <button
                className="primary"
                onClick={() =>
                  show(locations.length ? "New transaction" : "Add location")
                }
              >
                <Plus size={15} />
                {locations.length ? "New transaction" : "Add location"}
              </button>
            )}
          </div>
        </div>
        <div className="cluster wrap">
          <select
            aria-label="Brand"
            value={brand}
            onChange={(e) => {
              filter(e.target.value);
              changeBranch("");
            }}
          >
            <option value="">All brands</option>
            {brands.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select
            aria-label="Location"
            value={location}
            onChange={(e) => changeBranch(e.target.value)}
          >
            <option value="">All locations</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Sales department"
            value={dept}
            onChange={(e) => group(e.target.value)}
          >
            <option value="">All departments</option>
            {departments.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
        {w.full ? (
          <>
            <div className="metrics">
              {labels.map((s, i) => (
                <button
                  key={s}
                  onClick={() => {
                    focus(i);
                    show(s);
                  }}
                >
                  <span className="row">
                    {s}
                    <ArrowUpRight size={16} />
                  </span>
                  <b>{money(totals[i] || 0)}</b>
                  <span>{periods[i].length} entries</span>
                </button>
              ))}
            </div>
            <section className="sheet pad">
              <div className="row">
                <h2>Sales · last seven days</h2>
                <strong>{money(daily.reduce((a, b) => a + b, 0))}</strong>
              </div>
              <div className="bars">
                {dates.map((s, i) => (
                  <button
                    key={s}
                    onClick={() => {
                      pick(s);
                      focus(0);
                    }}
                    title={s + " · " + money(daily[i])}
                  >
                    <small>{money(daily[i])}</small>
                    <i
                      style={{
                        height: Math.max(
                          2,
                          (76 * daily[i]) / Math.max(...daily, 1),
                        ),
                      }}
                    />
                    <small>
                      {s.slice(8)}/{s.slice(5, 7)}
                    </small>
                  </button>
                ))}
              </div>
              <small>
                Paid POS invoices and manual receipts, including tax. Monthly
                cash flow deducts recorded expenses. Outstanding items are
                excluded until paid.
              </small>
            </section>
          </>
        ) : (
          <p>Financial reporting requires company owner access.</p>
        )}
        <div className="row">
          <h2>{active ? "Location details" : "Locations"}</h2>
          <div className="switcher">
            <button
              aria-label="Grid"
              aria-pressed={!list}
              onClick={() => toggle(false)}
            >
              <LayoutGrid size={17} />
            </button>
            <button
              aria-label="List"
              aria-pressed={list}
              onClick={() => toggle(true)}
            >
              <List size={17} />
            </button>
          </div>
        </div>
        <div className={list || active ? "stack" : "pair"}>
          {(active ? [active] : branches).map((b) => {
            const rows = periods[2].filter((x) => x.branch === b.id);
            const jobs = d.jobs.filter(
              (j) => j.branch === b.name && j.date === date,
            );
            const teams = [
              ...new Set([
                ...rows.map((x) => x.department),
                ...jobs.map(
                  (j) =>
                    d.people.find((p) => p.id === j.person)?.department ||
                    "Other",
                ),
              ]),
            ];
            return (
              <section className="sheet pad" key={b.id}>
                <button
                  className="row w-full text-left"
                  onClick={() => changeBranch(active ? "" : b.id)}
                >
                  <span>
                    <strong>{b.name}</strong>
                    <small>
                      {owner(b.id)} · {jobs.length} jobs
                    </small>
                  </span>
                  <span>
                    {w.full && money(sum(rows))}
                    <small>{active ? "All locations" : "Month sales ↗"}</small>
                  </span>
                </button>
                {active && (
                  <div className="stack mt-4">
                    {teams.length === 0 && (
                      <small>No department activity for this period.</small>
                    )}
                    {teams.map((n) => (
                      <details key={n}>
                        <summary>
                          {n} ·{" "}
                          {money(sum(rows.filter((x) => x.department === n)))}
                        </summary>
                        {jobs
                          .filter(
                            (j) =>
                              (d.people.find((p) => p.id === j.person)
                                ?.department || "Other") === n,
                          )
                          .map((j) => (
                            <p key={j.id}>
                              {j.time} · {j.title} · {j.status}
                            </p>
                          ))}
                        {rows
                          .filter((x) => x.department === n)
                          .map((x) => (
                            <p key={x.id}>
                              {x.date} · {x.note} · {money(x.amount)}
                            </p>
                          ))}
                      </details>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
        {w.full && (
          <section className="sheet">
            <div className="row">
              <h2>Transactions</h2>
              <select
                aria-label="Transaction period"
                value={metric}
                onChange={(e) => focus(+e.target.value)}
              >
                {labels.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            {transactions()}
          </section>
        )}
      </div>
      {modal && (
        <Modal title={modal} close={() => show("")}>
          {labels.includes(modal) ? (
            transactions()
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const a = Object.fromEntries(new FormData(e.currentTarget));
                if (
                  await send({
                    ...a,
                    amount: Number(a.amount || 0),
                    kind:
                      modal === "Add brand"
                        ? "brand"
                        : modal === "Add location"
                          ? "location"
                          : modal === "Change brand"
                            ? "link"
                            : "entry",
                  })
                ) {
                  show("");
                  if (modal !== "New transaction") {
                    filter("");
                    changeBranch("");
                  } else {
                    pick(String(a.date));
                    focus(
                      a.type === "Expense"
                        ? 3
                        : a.type === "Outstanding"
                          ? 5
                          : 2,
                    );
                    group("");
                  }
                }
              }}
            >
              {modal.startsWith("Add") && (
                <label>
                  Name
                  <input required name="name" maxLength={90} />
                </label>
              )}
              {modal === "Change brand" && (
                <input type="hidden" name="branch" value={active?.id} />
              )}
              {["Add location", "Change brand"].includes(modal) && (
                <label>
                  Brand
                  <select name="brand" defaultValue={brand || brands[0]}>
                    {brands.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
              )}
              {modal === "New transaction" && (
                <>
                  <label>
                    Location
                    <select
                      name="branch"
                      defaultValue={location || branches[0]?.id}
                      required
                    >
                      {locations.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Entry type
                    <select name="type">
                      <option>Receipt</option>
                      <option>Expense</option>
                      <option>Outstanding</option>
                    </select>
                  </label>
                  <label>
                    Department
                    <select name="department" defaultValue={dept || "Sales"}>
                      {departments.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Amount (₹)
                    <input
                      required
                      name="amount"
                      type="number"
                      step=".01"
                      min=".01"
                    />
                  </label>
                  <label>
                    Date
                    <input
                      name="date"
                      type="date"
                      defaultValue={date}
                      max={today()}
                      required
                    />
                  </label>
                  <label>
                    Description
                    <input name="note" required maxLength={200} />
                  </label>
                  <small>
                    Manual cash entries do not issue a GST invoice or change
                    stock. Use POS for invoiced sales.
                  </small>
                </>
              )}
              <button className="primary">Save</button>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
  function transactions() {
    return (
      <div className="scroll">
        {!metrics.length && (
          <p className="pad">No transactions in this period.</p>
        )}
        {metrics.map((x) => (
          <div className="line" key={x.id}>
            <div>
              {x.kind} · {x.note}
              <small>
                {x.date} · {locations.find((b) => b.id === x.branch)?.name} ·{" "}
                {x.department}
              </small>
            </div>
            <strong className="ml-auto">{money(x.amount)}</strong>
            {x.kind === "Outstanding" && (
              <button
                className="ink"
                onClick={() =>
                  confirm("Record payment today?") &&
                  send({ kind: "settle", id: x.id })
                }
              >
                Mark paid
              </button>
            )}
          </div>
        ))}
      </div>
    );
  }
}
