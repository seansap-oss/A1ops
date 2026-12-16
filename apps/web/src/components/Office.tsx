import { useState, useEffect } from "react";
import { api } from "../client";
import { useOps } from "./Operations";
type Props = { o: ReturnType<typeof useOps> };
export function Finance({ o }: Props) {
  const [month, set] = useState(new Date().toISOString().slice(0, 7)),
    [itc, credit] = useState(0),
    [totals, show] = useState<Record<string, number>>({});
  useEffect(() => {
    let active = true;
    show({});
    api("company/month", { month, itc })
      .then((t) => active && show(t))
      .catch((e) => o.report(e.message));
    return () => {
      active = false;
    };
  }, [month, itc, o.invoices.length]);
  return (
    <div className="panel stack">
      <h2>Multi-branch GST summary</h2>
      <input type="month" value={month} onChange={(e) => set(e.target.value)} />
      <label>
        Input tax credit (₹)
        <input
          type="number"
          min={0}
          value={itc}
          onChange={(e) => credit(+e.target.value)}
        />
      </label>
      {Object.entries(totals).map(([name, n]) => (
        <div className="row" key={name}>
          {name}
          <code>₹{n}</code>
        </div>
      ))}
      {o.filings.some((f) => f.filing_month === month && f.is_nil_filing) ? (
        <code>Nil summary · GSTR-1 ₹0 · GSTR-3B ₹0</code>
      ) : (
        <button
          className="control"
          disabled={!!itc || totals.Taxable !== 0}
          onClick={() => o.run({ kind: "nil", month })}
        >
          Generate nil summaries
        </button>
      )}
      <button
        className="primary"
        disabled={!Object.keys(totals).length}
        onClick={() => {
          const recipient = prompt("Accountant email");
          if (recipient)
            o.run({
              kind: "draft",
              channel: "Email",
              recipient,
              text:
                "GST summary " +
                month +
                "\n" +
                Object.entries(totals)
                  .map(([k, v]) => k + " ₹" + v)
                  .join("\n"),
            });
        }}
      >
        Prepare accountant email
      </button>
    </div>
  );
}
export function Assistant({ o }: Props) {
  const [question, ask] = useState("Check Branch 1 stock of Bucket Teeth"),
    [answer, reply] = useState("");
  const [drafts, set] = useState<Record<string, string>>({});
  function lookup(q: string) {
    const branch = Number(q.match(/branch (\d+)/i)?.[1]);
    const parts = o.parts.filter(
      (p) =>
        (!branch ||
          o.branches.find((b) => b.id === p.branch_id)?.branch_number ===
            branch) &&
        [p.sku_code, p.part_name].some((n) =>
          q.toLowerCase().includes(n.toLowerCase()),
        ),
    );
    const result = parts
      .map(
        (p) =>
          p.part_name +
          " · " +
          o.branches.find((b) => b.id === p.branch_id)?.branch_name +
          " · " +
          p.qty_on_hand +
          " on hand, " +
          p.qty_reserved +
          " reserved",
      )
      .join("\n");
    reply(result || "No matching SKU or part name");
    if (/gst/i.test(q))
      api("company/month", {
        month: new Date().toISOString().slice(0, 7),
        itc: 0,
        today: true,
      })
        .then((t) => reply(result + "\nToday’s output GST ₹" + t.Output))
        .catch((e) => o.report(e.message));
  }
  return (
    <div className="stack">
      <div className="panel stack">
        <h2>Stock & GST assistant</h2>
        <textarea value={question} onChange={(e) => ask(e.target.value)} />
        <div className="row">
          <button className="primary" onClick={() => lookup(question)}>
            Run query
          </button>
          <button
            className="control"
            onClick={() => {
              const Voice =
                (window as any).SpeechRecognition ||
                (window as any).webkitSpeechRecognition;
              if (!Voice) return o.report("Voice input unavailable");
              const voice = new Voice();
              voice.onresult = (e: any) => {
                ask(e.results[0][0].transcript);
                lookup(e.results[0][0].transcript);
              };
              voice.start();
            }}
          >
            Voice query
          </button>
        </div>
        <p className="whitespace-pre-line">{answer}</p>
        {[
          "Read aloud income notifications",
          "Distinct notification chime per branch",
        ].map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              defaultChecked={localStorage[k] === "true"}
              onChange={(e) => {
                localStorage[k] = String(e.target.checked);
              }}
            />{" "}
            {k}
          </label>
        ))}
      </div>
      <h2>Approval queue</h2>
      {o.events
        .filter((x) => x.kind === "draft")
        .map(({ id, data: d }) => (
          <div className="panel stack" key={id}>
            <p>
              {d.channel} · {d.recipient} · {d.status}
            </p>
            {d.incoming && <blockquote>{d.incoming}</blockquote>}
            <textarea
              disabled={d.status !== "Review"}
              value={drafts[id] ?? d.text}
              onChange={(e) => set({ ...drafts, [id]: e.target.value })}
            />
            {d.status === "Review" && (
              <div className="row">
                {[true, false].map((approve) => (
                  <button
                    className={approve ? "primary" : "control"}
                    key={String(approve)}
                    onClick={() =>
                      o.run({
                        kind: "review",
                        id,
                        approve,
                        text: drafts[id] ?? d.text,
                      })
                    }
                  >
                    {approve ? "Approve & send" : "Dismiss"}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      {!o.events.some((x) => x.kind === "draft") && <p>No pending drafts</p>}
    </div>
  );
}
