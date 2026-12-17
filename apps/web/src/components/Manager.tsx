import { useEffect, useState } from "react";
import {
  Board,
  basic,
  modules,
  can,
  defaults,
  snapshot,
  ist,
  brief,
} from "../../../api/src/services/desk";
import { Send, Avatar, Modal } from "./DeskUi";
import { get, set, del } from "idb-keyval";
import { Share2, Download, Folder } from "lucide-react";
import { demo } from "../client";
export function Access({
  d,
  send,
  assign,
}: {
  d: Board;
  send: Send;
  assign: (id: string) => void;
}) {
  const [search, find] = useState(""),
    [id, select] = useState("p1");
  const staff = d.people.filter((p) => p.kind === "person"),
    p = staff.find((p) => p.id === id) || staff[0];
  const w = d.workspace,
    count = d.grants?.filter((g) => g.manager).length || 0;
  const record = d.grants?.find((x) => x.person === p?.id);
  const [manager, role] = useState(false),
    [enabled, allow] = useState<string[]>([]);
  useEffect(() => {
    role(record?.manager || false);
    allow(record?.modules || basic);
  }, [p?.id, JSON.stringify(record)]);
  const locked = [
    "Dashboard",
    "ERP",
    "Access",
    "Staff",
    "Attendance",
    "Team payroll",
    "Announcements",
  ];
  const options = modules.filter(
    (k) =>
      (w.full || (can(w, k) && !locked.includes(k))) &&
      (manager || !locked.includes(k)) &&
      (k !== "Radio" || w.radio),
  );
  return (
    <div className="stack">
      <div className="row wrap">
        <h2>Manager desk</h2>
        <strong>
          {count} / {w.managerLimit} manager seats
        </strong>
      </div>
      <div className="accessGrid">
        <section className="sheet pad stack">
          <h2>Staff</h2>
          <input
            placeholder="Search people"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <div className="scroll">
            {staff
              .filter((x) =>
                x.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((x) => (
                <button
                  key={x.id}
                  className={"side " + (x === p ? "chosen" : "")}
                  onClick={() => select(x.id)}
                >
                  <Avatar p={x} />
                  <span className="text-left">
                    {x.name}
                    <small>{x.department}</small>
                  </span>
                </button>
              ))}
          </div>
        </section>
        {p && (
          <>
            <section className="sheet pad stack">
              <div className="row">
                <h2>{p.name}</h2>
                {can(w, "Jobs") && (
                  <button className="control" onClick={() => assign(p.id)}>
                    Assign task
                  </button>
                )}
              </div>
              <div className="switcher">
                <button
                  disabled={!w.full}
                  aria-pressed={!manager}
                  onClick={() => {
                    role(false);
                    allow(enabled.filter((k) => !locked.includes(k)));
                  }}
                >
                  Worker Lite
                </button>
                <button
                  disabled={!w.full || !w.managersEnabled}
                  aria-pressed={manager}
                  onClick={() => {
                    role(true);
                    allow([
                      ...new Set([
                        ...enabled,
                        "Dashboard",
                        "Staff",
                        "Announcements",
                        "Attendance",
                      ]),
                    ]);
                  }}
                >
                  Full manager
                </button>
              </div>
              <div className="permissions">
                {options.map((k) => (
                  <label key={k} className="line">
                    <input
                      type="checkbox"
                      checked={enabled.includes(k)}
                      onChange={(e) =>
                        allow(
                          e.target.checked
                            ? [...enabled, k]
                            : enabled.filter((x) => x !== k),
                        )
                      }
                    />
                    {k}
                    <small className="ml-auto">
                      {["My pay", "Hours"].includes(k)
                        ? "Self only"
                        : k === "Jobs"
                          ? manager
                            ? "Assign"
                            : "Assigned"
                          : k === "Access"
                            ? "Delegate"
                            : k === "Hierarchy"
                              ? "View"
                              : k === "Team payroll"
                                ? "Brand pay"
                                : ""}
                    </small>
                  </label>
                ))}
              </div>
              <button
                className="primary"
                disabled={!w.full && manager}
                onClick={() =>
                  send({
                    kind: "access",
                    person: p.id,
                    manager,
                    modules: options.filter((k) => enabled.includes(k)),
                  })
                }
              >
                Save changes
              </button>
            </section>
            <section className="sheet pad stack">
              <h2>{p.name.split(" ")[0]}’s preview</h2>
              <small>
                {manager ? "Full manager" : "Worker Lite"} · Enabled menus
              </small>
              {enabled
                .filter((x) => options.includes(x))
                .map((k) => (
                  <div className="control" key={k}>
                    {k}
                  </div>
                ))}
              {w.testing && (
                <a
                  className="ink"
                  href={"/app?tenant=" + w.id + "&person=" + p.id}
                >
                  Open worker view →
                </a>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
export function Share({ label }: { label: string }) {
  const [open, toggle] = useState(false),
    [text, write] = useState(""),
    [error, report] = useState("");
  async function capture() {
    toggle(false);
    try {
      const { toBlob } = await import("html-to-image");
      const image = await toBlob(
        document.querySelector<HTMLElement>(".desk main.space")!,
        {
          pixelRatio: 1.5,
          backgroundColor: getComputedStyle(document.body).backgroundColor,
          filter: (n) => !["AUDIO", "VIDEO", "DIALOG"].includes(n.nodeName),
        },
      );
      if (!image) throw Error();
      save(image, "A1Ops-" + label + ".png");
    } catch {
      alert("Capture unavailable. Use your device screenshot controls.");
    }
  }
  return (
    <>
      <button
        aria-label="Share page"
        onClick={() => {
          write(
            "A1Ops · " +
              label +
              " " +
              location.origin +
              location.pathname +
              location.hash,
          );
          toggle(true);
        }}
      >
        <Share2 size={18} />
      </button>
      {open && (
        <Modal title="Share" close={() => toggle(false)}>
          <div className="stack">
            <textarea value={text} onChange={(e) => write(e.target.value)} />
            <small>
              Review the message before sharing. Page links require the
              recipient’s own access.
            </small>
            <a
              className="primary"
              rel="noreferrer"
              target="_blank"
              href={"https://wa.me/?text=" + encodeURIComponent(text)}
            >
              WhatsApp
            </a>
            <button
              className="control"
              onClick={async () => {
                try {
                  if (navigator.share) await navigator.share({ text });
                  else {
                    await navigator.clipboard.writeText(text);
                    report("Copied");
                  }
                } catch {
                  report("Sharing cancelled");
                }
              }}
            >
              Share or copy
            </button>
            <button className="control" onClick={capture}>
              Save screenshot
            </button>
            <small>{error}</small>
          </div>
        </Modal>
      )}
    </>
  );
}
export function useArchive(d: Board) {
  const w = d.workspace,
    plan = d.storage || defaults,
    key = "archive:" + w.id + ":" + w.user;
  const [status, report] = useState("");
  useEffect(() => {
    if (!w.full) return;
    let stopped = false;
    async function archive() {
      try {
        const data = JSON.stringify(
          snapshot(d, w.name),
          demo
            ? (k, v) =>
                ["lat", "lng", "latitude", "longitude"].includes(k)
                  ? undefined
                  : v
            : undefined,
          2,
        );
        if (demo) sessionStorage.setItem(key, data);
        else await set(key, data);
        const handle = await get(key + ":folder");
        let msg = demo ? "Saved in this demo tab" : "Saved on this device";
        if (handle && !stopped) {
          if (
            (await handle.queryPermission({ mode: "readwrite" })) !== "granted"
          )
            msg += " · Reconnect folder";
          else {
            const file = await handle.getFileHandle(
                "A1Ops-" + w.id + "-reports.json",
                { create: true },
              ),
              writer = await file.createWritable();
            await writer.write(data);
            await writer.close();
            msg += " and selected folder";
          }
        }
        if (!stopped) report(msg + " · " + ist().slice(11) + " IST");
      } catch {
        if (!stopped)
          report(
            "Storage unavailable. Download a copy or reconnect the folder.",
          );
      }
    }
    archive();
    const timer = setInterval(archive, plan.minutes * 60000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [key, d.version, w.full, plan.minutes]);
  return { status, key };
}
export function Storage({
  d,
  send,
  archive,
}: {
  d: Board;
  send: Send;
  archive: ReturnType<typeof useArchive>;
}) {
  const plan = d.storage || defaults;
  const [folder, show] = useState("");
  useEffect(() => {
    get(archive.key + ":folder")
      .then((x) => show(x?.name || ""))
      .catch(() => {});
  }, []);
  return (
    <div className="split">
      <form
        className="sheet pad stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const a = Object.fromEntries(new FormData(e.currentTarget));
          if (await send({ ...a, kind: "settings", minutes: +a.minutes }))
            alert("Schedule saved");
        }}
      >
        <h2>Report storage</h2>
        <small>
          Jobs, assignments, report entries and shared GPS points. Keep exports
          in a restricted folder.
        </small>
        <strong>{archive.status}</strong>
        <small>
          {d.workspace.syncStatus ||
            (demo ? "Demo · cloud sync disabled" : "Waiting for report worker")}
        </small>
        {"showDirectoryPicker" in window && (
          <button
            className="control"
            type="button"
            onClick={async () => {
              try {
                const dir = await (window as any).showDirectoryPicker({
                  mode: "readwrite",
                });
                await set(archive.key + ":folder", dir);
                show(dir.name);
                location.reload();
              } catch {
                show("Folder not connected");
              }
            }}
          >
            <Folder size={16} />
            {folder || "Choose local folder"}
          </button>
        )}
        {folder && (
          <button
            type="button"
            onClick={async () => {
              await del(archive.key + ":folder");
              location.reload();
            }}
          >
            Disconnect folder
          </button>
        )}
        <label>
          Sync interval
          <select name="minutes" defaultValue={plan.minutes}>
            {[1, 5, 15, 60, 1440].map((n) => (
              <option key={n} value={n}>
                {n === 1440 ? "Daily" : n === 60 ? "Hourly" : n + " min"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Morning brief · IST
          <input
            type="time"
            name="morning"
            required
            defaultValue={plan.morning}
          />
        </label>
        <label>
          Google Drive folder
          <input
            type="url"
            name="google"
            placeholder="https://drive.google.com/…"
            defaultValue={plan.google}
          />
        </label>
        <label>
          OneDrive folder
          <input
            type="url"
            name="microsoft"
            placeholder="https://onedrive.live.com/…"
            defaultValue={plan.microsoft}
          />
        </label>
        <small>
          Folder links require matching server authorization. For desktop sync,
          choose a local folder managed by your drive app.
        </small>
        <button className="primary">Save schedule</button>
      </form>
      <section className="sheet pad stack">
        <h2>Latest report</h2>
        <p>{brief(d)}</p>
        <button
          className="control"
          onClick={() =>
            save(
              new Blob(
                [JSON.stringify(snapshot(d, d.workspace.name), null, 2)],
                { type: "application/json" },
              ),
              "A1Ops-report.json",
            )
          }
        >
          <Download size={16} />
          Download JSON
        </button>
      </section>
    </div>
  );
}
