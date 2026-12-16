import { useState, useEffect, useRef, FormEvent } from "react";
import { act, api, flush, mediaUrl } from "../client";
import { QRCodeSVG } from "qrcode.react";
import { ScanLine, Plus, Printer, MapPin } from "lucide-react";
type Row = Record<string, any>;
type State = {
  branches: Row[];
  parts: Row[];
  jobs: Row[];
  invoices: Row[];
  events: Row[];
  audio: Row[];
  filings: Row[];
  gps: Row[];
  tenant: Row;
  user: string;
};
export function useOps() {
  const [data, set] = useState<State>({
    branches: [],
    parts: [],
    jobs: [],
    invoices: [],
    events: [],
    audio: [],
    filings: [],
    gps: [],
    tenant: {},
    user: "",
  });
  const [message, report] = useState(""),
    [latency, ms] = useState(0);
  const load = async () => {
    const start = performance.now();
    const state = await api("company/state");
    ms(Math.ceil(performance.now() - start));
    set(state);
    return state;
  };
  useEffect(() => {
    const start = async () => {
      try {
        const s = await load();
        await flush(s.user);
        await load();
      } catch (e: any) {
        report(e.message);
      }
    };
    start();
    window.addEventListener("online", start);
    const timer = setInterval(() => load().catch(() => ms(0)), 10000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", start);
    };
  }, []);
  async function run(a: Row) {
    try {
      const r = await act(data.user, a);
      await load();
      report(
        a.kind === "pay"
          ? "Payment approved · ₹" + r.total_payable_inr
          : "Saved",
      );
      return r;
    } catch (e: any) {
      report(e.message);
    }
  }
  return { ...data, run, report, message, latency };
}
type Ops = ReturnType<typeof useOps>;
type Props = { o: Ops; branch: string };
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
}
function Input({
  name,
  title,
  type = "text",
  value,
}: {
  name: string;
  title: string;
  type?: string;
  value?: string | number;
}) {
  return (
    <label>
      {title}
      <input
        name={name}
        required
        type={type}
        defaultValue={value}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
}
export function Capture({
  done,
  report,
  photo = false,
}: {
  done: (id: string) => void;
  report: (msg: string) => void;
  photo?: boolean;
}) {
  return (
    <input
      aria-label="Upload proof"
      type="file"
      accept={
        photo
          ? "image/jpeg,image/png"
          : "image/jpeg,image/png,video/mp4,video/webm"
      }
      capture="environment"
      onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          if (file.type.startsWith("video")) {
            const v = document.createElement("video");
            v.src = URL.createObjectURL(file);
            try {
              await new Promise((ok, no) => {
                v.onloadedmetadata = ok;
                v.onerror = no;
              });
              if (!(v.duration <= 10.1))
                throw Error("Limit videos to 10 seconds");
            } finally {
              URL.revokeObjectURL(v.src);
            }
          }
          done((await api("company/media", file)).id);
        } catch (e: any) {
          report(e?.message || "Upload failed");
        }
      }}
    />
  );
}
export function Scanner({ done }: { done: (s: string) => void }) {
  const video = useRef<HTMLVideoElement>(null),
    [error, report] = useState("");
  useEffect(() => {
    let stopped = false,
      stop = () => {};
    import("@zxing/browser")
      .then(async ({ BrowserMultiFormatReader }) => {
        if (stopped) return;
        const control =
          await new BrowserMultiFormatReader().decodeFromVideoDevice(
            undefined,
            video.current!,
            (r) => {
              if (!stopped && r) done(r.getText());
            },
          );
        stop = () => control.stop();
        if (stopped) stop();
      })
      .catch(() => report("Camera unavailable. Check camera permission."));
    return () => {
      stopped = true;
      stop();
    };
  }, []);
  return (
    <>
      <video ref={video} muted playsInline />
      {error}
    </>
  );
}
export function Inventory({ o, branch }: Props) {
  const [scan, setScan] = useState(false),
    [sku, find] = useState("");
  const parts = o.parts.filter(
    (p) =>
      p.branch_id === branch &&
      p.sku_code.toLowerCase().includes(sku.toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="row">
        <input
          className="flex-1"
          placeholder="Search SKU"
          value={sku}
          onChange={(e) => find(e.target.value)}
        />
        <button className="control" onClick={() => setScan(!scan)}>
          <ScanLine size={16} />
          {scan ? "Close" : "Scan"}
        </button>
      </div>
      {scan && (
        <Scanner
          done={(s) => {
            find(s);
            setScan(false);
          }}
        />
      )}
      <details className="panel">
        <summary>Add catalog part</summary>
        <form
          className="grid sm:grid-cols-2 gap-3"
          onSubmit={(e) => {
            const d = fields(e);
            o.run({
              kind: "part",
              branch,
              ...d,
              qty: +d.qty,
              price: +d.price,
              rate: +d.rate,
            });
          }}
        >
          <Input name="sku" title="Part number / SKU" />
          <Input name="name" title="Part name" />
          <Input name="category" title="Category" />
          <Input name="bin" title="Bin" />
          <Input name="qty" title="Opening count" type="number" />
          <Input name="price" title="Unit price (₹)" type="number" />
          <Input name="rate" title="GST %" type="number" value={18} />
          <button className="primary">Create label</button>
        </form>
      </details>
      {parts.map((p) => (
        <article className="panel stack" key={p.id}>
          <div className="row">
            <div className="label-print">
              <QRCodeSVG value={p.sku_code} size={78} marginSize={3} />
              <code>{p.sku_code}</code>
              <h2>{p.part_name}</h2>
            </div>
            <div className="text-right">
              <code>
                ₹{p.unit_price_inr} · {p.gst_rate_pct}% GST
              </code>
              <p>
                {p.category} · Bin {p.bin_location}
              </p>
              <button
                className="control mt-2 ml-auto"
                onClick={(e) => {
                  const label = e.currentTarget
                    .closest("article")!
                    .querySelector(".label-print")!;
                  label.classList.add("printing");
                  window.print();
                  label.classList.remove("printing");
                }}
              >
                <Printer size={14} />
                Print
              </button>
            </div>
          </div>
          <div className="overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Branch</th>
                  <th>On hand</th>
                  <th>Reserved</th>
                </tr>
              </thead>
              <tbody>
                {o.parts
                  .filter((x) => x.id === p.id)
                  .map((x) => (
                    <tr key={x.branch_id}>
                      <td>
                        {
                          o.branches.find((b) => b.id === x.branch_id)
                            ?.branch_name
                        }
                      </td>
                      <td>{x.qty_on_hand}</td>
                      <td>{x.qty_reserved}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              const d = fields(e);
              o.run({
                kind: "reserve",
                branch,
                part: p.id,
                qty: +d.qty,
                customer: d.customer,
              });
            }}
          >
            <Input name="customer" title="Customer / machine" />
            <Input name="qty" title="Quantity" type="number" value={1} />
            <button className="primary">Reserve on job card</button>
          </form>
          <details>
            <summary>Stock take & transfer</summary>
            <form
              className="stack"
              onSubmit={(e) => {
                const d = fields(e);
                o.run({ kind: "audit", branch, part: p.id, count: +d.count });
              }}
            >
              <Input name="count" title="Physical count" type="number" />
              <button className="control">Record audit</button>
            </form>
            {o.events
              .filter(
                (x) =>
                  x.kind === "audit" &&
                  x.data.part === p.id &&
                  x.data.branch === branch,
              )
              .slice(0, 1)
              .map((x) => (
                <p key={x.id}>Variance {x.data.difference}</p>
              ))}
            <form
              className="stack mt-4"
              onSubmit={(e) => {
                const d = fields(e);
                o.run({
                  kind: "transfer",
                  branch,
                  part: p.id,
                  ...d,
                  qty: +d.qty,
                });
              }}
            >
              <select name="to" required>
                {o.branches
                  .filter((b) => b.id !== branch)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.branch_name}
                    </option>
                  ))}
              </select>
              <Input name="staff" title="Driver" />
              <Input name="qty" title="Quantity" type="number" />
              <button className="control">Dispatch transfer</button>
            </form>
          </details>
        </article>
      ))}
      {o.events
        .filter(
          (x) =>
            x.kind === "transfer" &&
            [x.data.branch, x.data.to].includes(branch),
        )
        .map((x) => (
          <div className="panel stack" key={x.id}>
            {x.data.qty} ×{" "}
            {o.parts.find((p) => p.id === x.data.part)?.part_name} ·{" "}
            {x.data.staff} · {x.data.status}
            {x.data.to === branch && x.data.status === "In transit" && (
              <button
                className="primary"
                onClick={() => o.run({ kind: "receive", id: x.id })}
              >
                Confirm arrival
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
export function Jobs({ o, branch }: Props) {
  const jobs = o.jobs.filter((j) => j.branch_id === branch);
  return (
    <div className="stack">
      {!jobs.length && (
        <p className="panel">
          Reserve parts in the QR catalog to open a job card.
        </p>
      )}
      {jobs.map((j) => {
        const p = o.parts.find((p) => p.id === j.part_id),
          bill = o.invoices.find((i) => i.workshop_job_id === j.id);
        return (
          <div key={j.id} className="panel stack">
            <code>
              #{j.job_code} · {j.status.replaceAll("_", " ")}
            </code>
            <h2>{j.customer_name}</h2>
            <p>
              {j.quantity} × {p?.part_name} · ₹{p?.unit_price_inr} each ·{" "}
              {p?.gst_rate_pct}% GST
            </p>
            {j.status === "in_progress" && (
              <>
                <Capture
                  report={o.report}
                  done={(media) => o.run({ kind: "attach", id: j.id, media })}
                />
                <button
                  className="primary"
                  onClick={() => o.run({ kind: "complete", id: j.id })}
                >
                  Complete repair & route to POS
                </button>
              </>
            )}
            {j.status === "completed_pending_pos" && (
              <form
                className="stack"
                onSubmit={(e) => {
                  const d = fields(e);
                  o.run({
                    kind: "pay",
                    id: j.id,
                    method: d.method,
                    interstate: !!d.interstate,
                  });
                }}
              >
                <select name="method">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="credit">Credit</option>
                </select>
                <label>
                  <input name="interstate" type="checkbox" /> Interstate sale
                </label>
                <button className="primary">
                  Approve Payment & Deduct Stock
                </button>
              </form>
            )}
            {bill && (
              <>
                <code>
                  Paid ₹{bill.total_payable_inr} · {bill.payment_method}
                </code>
                <button
                  className="control"
                  onClick={() => {
                    const recipient = prompt("Customer WhatsApp number");
                    if (recipient)
                      o.run({
                        kind: "draft",
                        recipient,
                        channel: "WhatsApp",
                        text:
                          "Receipt " +
                          j.job_code +
                          " · Paid ₹" +
                          bill.total_payable_inr,
                      });
                  }}
                >
                  Prepare WhatsApp receipt
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Task({
  x,
  o,
  locked,
  driver,
}: {
  x: Row;
  o: Ops;
  locked: boolean;
  driver: boolean;
}) {
  const [proof, set] = useState(""),
    [signature, sign] = useState("");
  const d = x.data,
    moving = d.status === "In transit";
  return (
    <article className="panel stack">
      <div className="row">
        <code>
          {d.time} · {d.km} km
        </code>
        <span>
          <i
            className={
              "dot mr-2 " +
              (moving
                ? "bg-sky-400"
                : d.status === "Pending"
                  ? "bg-secondary"
                  : "bg-live")
            }
          />
          {d.status}
        </span>
      </div>
      <h2>{d.title}</h2>
      <p>
        {d.staff} · {d.date}
      </p>
      {moving && (
        <>
          <Capture photo report={o.report} done={set} />
          {driver && (
            <input
              placeholder="Supervisor sign-off"
              value={signature}
              onChange={(e) => sign(e.target.value)}
            />
          )}
        </>
      )}
      {d.status !== "Completed" && (
        <button
          disabled={locked || (moving && (!proof || (driver && !signature)))}
          className="control"
          onClick={() =>
            o.run({
              kind: "advance",
              id: x.id,
              proof: proof || undefined,
              signature: signature || undefined,
            })
          }
        >
          {moving
            ? driver
              ? "Mark arrived"
              : "Task done · Returning to base"
            : "Start journey"}
        </button>
      )}
      {d.proof && (
        <a href={mediaUrl(d.proof)}>View proof</a>
      )}
    </article>
  );
}
export function Dispatch({
  o,
  branch,
  field = false,
  locked = false,
  driver = false,
}: Props & { field?: boolean; locked?: boolean; driver?: boolean }) {
  const [view, set] = useState("Calendar"),
    [all, scope] = useState(!field);
  const tasks = o.events
    .filter((x) => x.kind === "task" && (all || x.data.branch === branch))
    .sort((a, b) =>
      (a.data.date + a.data.time).localeCompare(b.data.date + b.data.time),
    );
  const group = (x: Row) =>
    view === "Calendar"
      ? x.data.date
      : view === "Staff"
        ? x.data.staff
        : "Schedule";
  return (
    <div className="stack">
      {!field && (
        <>
          <div className="row">
            <div className="flex gap-1">
              {["Calendar", "List", "Staff"].map((n) => (
                <button
                  key={n}
                  className={"side " + (view === n ? "chosen" : "")}
                  onClick={() => set(n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <label>
              <input
                type="checkbox"
                checked={all}
                onChange={() => scope(!all)}
              />{" "}
              All branches
            </label>
          </div>
          <details className="panel">
            <summary>Assign task</summary>
            <form
              className="grid sm:grid-cols-2 gap-3"
              onSubmit={(e) => {
                const d = fields(e);
                o.run({ ...d, kind: "task", branch, km: +d.km });
              }}
            >
              <Input name="title" title="Task & destination" />
              <Input name="staff" title="Assigned staff" />
              <Input name="date" title="Date" type="date" />
              <Input name="time" title="Time" type="time" />
              <Input name="km" title="Travel distance (km)" type="number" />
              <button className="primary">
                <Plus size={14} />
                Assign
              </button>
            </form>
          </details>
        </>
      )}
      {Array.from(new Set(tasks.map(group))).map((g) => (
        <div key={g} className="stack">
          <h2>{g}</h2>
          <div
            className={
              view === "List" || field ? "stack" : "grid xl:grid-cols-2 gap-3"
            }
          >
            {tasks
              .filter((x) => group(x) === g)
              .map((x) => (
                <div className="stack" key={x.id}>
                  <div
                    className="micro"
                    style={{
                      borderLeft:
                        "3px solid " +
                        ["#60a5fa", "#34d399", "#c084fc", "#f87171"][
                          o.branches.findIndex((b) => b.id === x.data.branch) %
                            4
                        ],
                      paddingLeft: 8,
                    }}
                  >
                    {
                      o.branches.find((b) => b.id === x.data.branch)
                        ?.branch_name
                    }
                  </div>
                  <Task {...{ x, o, locked, driver }} />
                </div>
              ))}
          </div>
        </div>
      ))}
      {!tasks.length && <p>No tasks for this branch</p>}
      {!field && (
        <div className="panel stack">
          <h2>Fleet activity</h2>
          {!o.gps.length && (
            <p className="text-secondary">No positions reported</p>
          )}
          {o.gps.map((g) => (
            <a
              className="row"
              key={g.id}
              href={
                "https://maps.google.com/?q=" + g.latitude + "," + g.longitude
              }
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={16} />
              {g.latitude.toFixed(5)}, {g.longitude.toFixed(5)} · {g.speed_kmh}{" "}
              km/h · {new Date(g.recorded_at).toLocaleTimeString()}
            </a>
          ))}
          {o.events
            .filter((e) => e.kind === "alert")
            .slice(0, 4)
            .map((e) => (
              <p key={e.id} role="alert">
                GPS unavailable · {new Date(e.created_at).toLocaleString()}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
