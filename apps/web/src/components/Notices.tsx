import { useEffect, useState } from "react";
import {
  Board,
  can,
  ist,
  today,
  brief,
  daily,
  defaults,
  Job,
} from "../../../api/src/services/desk";
import { Send, Modal } from "./DeskUi";
import { api, demo } from "../client";
import { Bell, Megaphone, X } from "lucide-react";
export function Push({ d }: { d: Board }) {
  const [status, set] = useState("");
  async function enable(remove = false) {
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator))
        throw Error("Install the PWA on a supported phone first.");
      if (!remove && (await Notification.requestPermission()) !== "granted")
        throw Error("Notifications are disabled in browser settings.");
      if (!d.workspace.pushKey || demo) {
        set(
          "Open-app alerts enabled. Background push needs a configured server.",
        );
        return;
      }
      const reg = await navigator.serviceWorker.ready,
        manager = reg.pushManager;
      const sub =
        (await manager.getSubscription()) ||
        (!remove &&
          (await manager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: d.workspace.pushKey,
          })));
      if (sub) {
        await api("company/push", { ...sub.toJSON(), remove });
        if (remove) await sub.unsubscribe();
      }
      set(remove ? "Push turned off" : "Device registered for push");
    } catch (e: any) {
      set(e.message);
    }
  }
  return (
    <div className="stack">
      <button className="control" onClick={() => enable()}>
        <Bell size={16} />
        Enable notifications
      </button>
      {d.workspace.pushKey && (
        <button onClick={() => enable(true)}>Unsubscribe this device</button>
      )}
      <small>{status}</small>
    </div>
  );
}
function contrast(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((n) => parseInt(hex.slice(n, n + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.18 ? "#071127" : "#fff";
}
export function Notices({
  d,
  go,
  who,
}: {
  d: Board;
  go: (s: string) => void;
  who: string;
}) {
  const [now, time] = useState(ist()),
    [seen, refresh] = useState(0);
  const w = d.workspace,
    staff = d.people.find((p) => p.id === who);
  const active = (d.bulletins || []).filter(
    (b) =>
      b.start <= now &&
      b.end > now &&
      (b.target === "all" ||
        (b.target === "managers" && w.manage) ||
        b.target === who ||
        b.target === "dept:" + staff?.department),
  );
  const key = (id: string) => [w.id, w.user, who, id].join("/");
  const popup = active.find(
    (b) => b.mode !== "Ticker" && !sessionStorage[key(b.id)],
  );
  const morning = key("morning" + today());
  const due =
    now.slice(11) >= (w.morning || d.storage?.morning || defaults.morning) &&
    !sessionStorage[morning];
  useEffect(() => {
    const timer = setInterval(() => time(ist()), 10000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    for (const b of active) {
      const tag = key("alert" + b.id);
      if (
        !sessionStorage[tag] &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        sessionStorage[tag] = "1";
        if (navigator.serviceWorker?.controller)
          navigator.serviceWorker.ready.then((r) =>
            r.showNotification("A1Ops", { body: b.text, tag: b.id }),
          );
        else
          try {
            new Notification("A1Ops", { body: b.text });
          } catch {}
      }
    }
  }, [now, d.version, who]);
  function dismiss(id: string) {
    sessionStorage[id] = "1";
    refresh(seen + 1);
  }
  return (
    <>
      {active
        .filter((b) => b.mode !== "Pop-up")
        .map((b) => (
          <div
            key={b.id}
            role="status"
            className="ticker"
            style={{ background: b.color, color: contrast(b.color) }}
          >
            <Megaphone size={17} />
            <span>{b.text}</span>
          </div>
        ))}
      {popup && (
        <Modal
          title="Company announcement"
          close={() => dismiss(key(popup.id))}
        >
          <div className="stack">
            <div
              className="ticker"
              style={{ background: popup.color, color: contrast(popup.color) }}
            >
              {popup.text}
            </div>
            <small>Until {popup.end.replace("T", " ")} IST</small>
            <button className="primary" onClick={() => dismiss(key(popup.id))}>
              Got it
            </button>
          </div>
        </Modal>
      )}
      {due && (
        <div className="morning cluster">
          <button
            onClick={() => {
              dismiss(morning);
              go("Summary");
            }}
          >
            Morning brief · {brief(d)}
          </button>
          <button aria-label="Dismiss brief" onClick={() => dismiss(morning)}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
export function Summary({ d, open }: { d: Board; open: (j: Job) => void }) {
  return (
    <div className="stack">
      {daily(d).map(([title, items]) => (
        <section key={title} className="sheet">
          <h2>
            {title} · {items.length}
          </h2>
          {items.map((j) => (
            <button
              className="line w-full text-left"
              key={j.id}
              onClick={() => open(j)}
            >
              <span>
                {j.title}
                <small>
                  {d.people.find((p) => p.id === j.person)?.name ||
                    "Needs assignment"}{" "}
                  · {j.place}
                </small>
              </span>
              <small className="ml-auto">
                {j.date} · {j.time}
              </small>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
export function Announcements({ d, send }: { d: Board; send: Send }) {
  const [color, paint] = useState("#3259e8"),
    [text, write] = useState("");
  const manage = d.workspace.manage && can(d.workspace, "Announcements");
  return (
    <div className="stack">
      {manage && (
        <form
          className="sheet pad stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await send({
                ...Object.fromEntries(new FormData(f)),
                kind: "announcement",
                color,
                text,
              })
            ) {
              write("");
              f.reset();
            }
          }}
        >
          <h2>Post an announcement</h2>
          <textarea
            placeholder="Message for staff"
            required
            value={text}
            maxLength={500}
            onChange={(e) => write(e.target.value)}
          />
          <div
            className="ticker"
            style={{ background: color, color: contrast(color) }}
          >
            <Megaphone size={16} />
            {text || "Your message will appear here"}
          </div>
          <div className="cluster wrap">
            <input
              aria-label="Banner color"
              type="color"
              value={color}
              onChange={(e) => paint(e.target.value)}
            />
            <select name="mode" aria-label="Display">
              <option>Both</option>
              <option>Ticker</option>
              <option>Pop-up</option>
            </select>
            <select name="target" aria-label="Audience">
              <option value="all">Everyone</option>
              <option value="managers">Managers</option>
              {[...new Set(d.people.map((p) => p.department))]
                .filter(Boolean)
                .map((n) => (
                  <option key={n} value={"dept:" + n}>
                    {n}
                  </option>
                ))}
              {d.people
                .filter((p) => p.kind === "person")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="pair">
            <label>
              Starts · IST
              <input
                name="start"
                required
                type="datetime-local"
                defaultValue={ist()}
              />
            </label>
            <label>
              Ends · IST
              <input
                name="end"
                required
                type="datetime-local"
                defaultValue={ist(new Date(Date.now() + 3600000))}
              />
            </label>
          </div>
          <button className="primary">Publish announcement</button>
        </form>
      )}
      <section className="sheet">
        <h2>Notice board</h2>
        {d.bulletins
          ?.filter((b) => manage || b.start <= ist())
          .map((b) => (
            <div className="line" key={b.id}>
              <div>
                <strong>{b.text}</strong>
                <small>
                  {b.start > ist()
                    ? "Scheduled"
                    : b.end <= ist()
                      ? "Expired"
                      : "Live"}{" "}
                  · {b.mode} · {b.start.replace("T", " ")} –{" "}
                  {b.end.replace("T", " ")}
                </small>
              </div>
              {manage && (
                <button
                  className="ink ml-auto"
                  onClick={() =>
                    send({ kind: "announcement", remove: true, id: b.id })
                  }
                >
                  Withdraw
                </button>
              )}
            </div>
          ))}
        {!d.bulletins?.length && <p className="pad">No announcements yet.</p>}
      </section>
      <Push d={d} />
    </div>
  );
}
