import { useState } from "react";
import { api, demo } from "../client";
export function Release({
  release: r,
  reload,
}: {
  release: any;
  reload: () => void;
}) {
  const [open, set] = useState(false),
    [error, report] = useState("");
  return (
    <div className="panel stack">
      <div className="row">
        <span className="capitalize">{r.channel}</span>
        <code>v{r.version}</code>
      </div>
      <p className="text-secondary">
        Minimum {r.minRequired} · {r.forceUpdate ? "Required" : "Optional"}
      </p>
      {r.downloadUrl && <a href={r.downloadUrl}>Download APK</a>}
      {!demo && (
        <button className="control" onClick={() => set(!open)}>
          {open ? "Cancel" : "Register signed build"}
        </button>
      )}
      {open && (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            try {
              await api("dev-admin/release", {
                ...d,
                tag: r.tag,
                forceUpdate: !!d.forceUpdate,
              });
              reload();
              set(false);
            } catch (e: any) {
              report(e.message);
            }
          }}
        >
          {["version", "minRequired", "downloadUrl", "sha"].map((k) => (
            <label key={k}>
              {
                (
                  {
                    version: "Latest",
                    minRequired: "Minimum",
                    downloadUrl: "HTTPS binary URL",
                    sha: "SHA-256",
                  } as any
                )[k]
              }
              <input name={k} required defaultValue={r[k]} />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              name="forceUpdate"
              defaultChecked={r.forceUpdate}
            />{" "}
            Force update
          </label>
          <button className="primary">Save policy</button>
          {error}
        </form>
      )}
    </div>
  );
}
