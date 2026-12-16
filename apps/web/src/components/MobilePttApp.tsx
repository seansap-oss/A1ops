import { App as NativeApp } from "@capacitor/app";
import { useOps, Dispatch, Inventory, Jobs } from "./Operations";
import { api, native, mediaUrl } from "../client";
import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Settings,
  Radio,
  Inbox,
  MapPin,
  Volume2,
  MessageSquare,
  Mail,
  Copy,
  Check,
  ChevronUp,
  Play,
  Pause,
  Mic,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ThemeMode, ThemeSwitcher } from "./ThemeSwitcher";

interface MobilePttAppProps {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  tab?: MobileTab;
  onOpenAdmin?: () => void;
}

type PttState = "IDLE" | "TRANSMITTING" | "DISPATCHED";
type MobileTab = "radio" | "queue" | "ops";

export const MobilePttApp: React.FC<MobilePttAppProps> = ({
  theme,
  onThemeChange,
  tab,
  onOpenAdmin,
}) => {
  const [branchIdx, setBranchIdx] = useState(0);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [autoPlaySpeaker, setAutoPlaySpeaker] = useState(true);
  const [activeTab, setActiveTab] = useState<MobileTab>(tab || "radio");
  const [pttState, setPttState] = useState<PttState>("IDLE");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [transcriptText, setTranscriptText] = useState("");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (pttState === "TRANSMITTING") {
      setElapsedSec(0);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    } else if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [pttState]);

  const o = useOps();
  const [duty, consent] = useState(false),
    [gps, fix] = useState(false),
    [decision, policy] = useState<any>(null);
  const [role, choose] = useState("Technician"),
    [targets, target] = useState(["All staff"]),
    [clip, save] = useState(""),
    [settings, configure] = useState(false);
  const branches = o.branches.map((b) => ({
    id: b.id,
    label: b.branch_name,
    status: "Location " + b.branch_number,
  }));
  const branch = branches[branchIdx]?.id;
  const locked = o.tenant.enabled_features?.gps_lock_fleet && !gps;
  const [levels, bars] = useState<number[]>([]);
  const held = useRef(false),
    recorder = useRef<MediaRecorder | null>(null);
  const seen = useRef<string>();
  const unread = o.audio.filter(
    (a) => !a.read_receipts[o.user] && a.sender !== o.user,
  );
  useEffect(() => {
    const item = unread[0];
    if (autoPlaySpeaker && item && seen.current && seen.current !== item.id) {
      const player = new Audio(mediaUrl(item.opus_storage_key));
      player
        .play()
        .then(() => o.run({ kind: "read", id: item.id }))
        .catch(() => o.report("Tap play in the queue to enable audio"));
    }
    seen.current = item?.id || "empty";
  }, [o.audio[0]?.id]);
  useEffect(() => {
    if (!duty) return;
    let live = true,
      timeout = 0;
    const fail = () => {
      if (live) {
        fix(false);
        o.run({ kind: "alert" });
      }
    };
    const watch = navigator.geolocation.watchPosition(
      ({ coords: c }) => {
        if (!live) return;
        clearTimeout(timeout);
        timeout = window.setTimeout(fail, 90000);
        fix(true);
        o.run({
          kind: "gps",
          lat: c.latitude,
          lng: c.longitude,
          speed: Math.max(0, (c.speed || 0) * 3.6),
        });
      },
      fail,
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 },
    );
    return () => {
      live = false;
      clearTimeout(timeout);
      navigator.geolocation.clearWatch(watch);
    };
  }, [duty]);
  useEffect(() => {
    if (!o.tenant.slug || !native) return;
    let live = true;
    const check = () =>
      NativeApp.getInfo()
        .then((info) =>
          api("apk/handshake", {
            tenantSlug: o.tenant.slug,
            deviceUuid:
              localStorage.deviceId ??
              (localStorage.deviceId = crypto.randomUUID()),
            installedVersion: info.version,
            gpsEnabled: gps,
          }),
        )
        .then((r) => live && policy(r.decision))
        .catch(
          () =>
            live && policy({ allowed: false, reason: "Handshake unavailable" }),
        );
    check();
    const timer = setInterval(check, 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [gps, o.tenant.slug]);
  useEffect(
    () => () => {
      held.current = false;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  const startTransmit = async () => {
    if (held.current || clip || recorder.current) return;
    held.current = true;
    o.report("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!held.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ].find((x) => MediaRecorder.isTypeSupported(x));
      if (!mimeType) throw Error();
      const rec = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });
      recorder.current = rec;
      const context = new AudioContext(),
        analyser = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(analyser);
      analyser.fftSize = 128;
      const values = new Uint8Array(64);
      const sample = setInterval(() => {
        analyser.getByteFrequencyData(values);
        bars([...values].map((n) => 10 + n * 0.32));
      }, 90);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      const stop = setTimeout(() => stopTransmit(), 300000);
      rec.onstop = async () => {
        clearInterval(sample);
        clearTimeout(stop);
        context.close();
        rec.stream.getTracks().forEach((t) => t.stop());
        setPttState("IDLE");
        try {
          const blob = new Blob(chunks, { type: mimeType });
          save((await api("company/media", blob)).id);
        } catch {
          o.report(
            "Recording could not be uploaded. Check connectivity and recording length.",
          );
        } finally {
          recorder.current = null;
        }
      };
      rec.start();
      setPttState("TRANSMITTING");
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      held.current = false;
      recorder.current = null;
      o.report(
        "Microphone unavailable. Check permissions and browser recording support.",
      );
    }
  };
  const stopTransmit = () => {
    held.current = false;
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  const dispatch = async (job?: string) => {
    const r = await o.run(
      job
        ? { kind: "attach", id: job, media: clip }
        : { kind: "broadcast", media: clip, targets, text: transcriptText },
    );
    if (r) {
      save("");
      setTranscriptText("");
      setPttState("DISPATCHED");
      setTimeout(() => setPttState("IDLE"), 1500);
    }
  };

  const formattedTime = `00:${String(elapsedSec).padStart(2, "0")}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(transcriptText).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const activeBranch = branches[branchIdx] || { label: "Field", status: "" };

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col max-w-md mx-auto border-x border-subtle">
      {/* Persistent Top App Navigation Bar (Cutout & Safe-Area Aware — No Fake Status Bar) */}
      <header className="sticky top-0 z-30 pt-safe bg-surface backdrop-blur border-b border-subtle">
        <div className="h-14 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 relative">
            <BrandMark compact />
            <button
              type="button"
              onClick={() => setBranchMenuOpen(!branchMenuOpen)}
              className="flex items-center gap-1.5 text-left min-w-0 px-2 py-1 rounded-md hover:bg-elevated transition-colors"
            >
              <div className="truncate">
                <div className="text-[13px] font-semibold leading-tight truncate">
                  {activeBranch.label}
                </div>
                <div className="text-[11px] font-mono text-secondary tabular-nums">
                  {activeBranch.status}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-secondary shrink-0" />
            </button>

            {branchMenuOpen && (
              <div className="absolute left-0 top-12 w-56 rounded-lg border border-subtle bg-elevated shadow-xl py-1 z-40">
                {branches.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setBranchIdx(idx);
                      setBranchMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-surface"
                  >
                    <span className="font-medium text-primary">{b.label}</span>
                    <span className="font-mono text-[11px] text-secondary">
                      {b.status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-subtle bg-canvas">
              <span className="w-1.5 h-1.5 rounded-full bg-live" />
              <span className="text-[11px] font-mono text-secondary tabular-nums">
                {o.latency}ms
              </span>
            </div>
            <ThemeSwitcher theme={theme} onChange={onThemeChange} compact />
            <button
              type="button"
              onClick={() => configure(!settings)}
              aria-label="Open settings"
              className="p-1.5 rounded-md border border-subtle bg-canvas text-secondary hover:text-primary"
            >
              <Settings className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Operational Stage */}
      <main className="flex-1 flex flex-col px-4 py-4 gap-4">
        {settings && (
          <div className="panel stack">
            <a href="/company">Company ERP</a>
            <button className="control" onClick={onOpenAdmin}>
              Workspace console
            </button>
          </div>
        )}
        {o.message && (
          <button className="control" onClick={() => o.report("")}>
            {o.message} ×
          </button>
        )}
        {o.tenant.enabled_features?.gps_lock_fleet && (
          <label className="row text-xs">
            <span>
              <i className={"dot mr-2 " + (gps ? "bg-live" : "bg-alert")} />
              {gps
                ? "GPS active"
                : duty
                  ? "Awaiting GPS"
                  : "GPS required on duty"}
            </span>
            <span>
              <input
                type="checkbox"
                checked={duty}
                onChange={(e) => {
                  consent(e.target.checked);
                  if (!e.target.checked) {
                    fix(false);
                    o.run({ kind: "alert" });
                  }
                }}
              />{" "}
              Share duty location
            </span>
          </label>
        )}
        {decision?.downloadUrl && (
          <a className="control" href={decision.downloadUrl}>
            Update APK
          </a>
        )}
        {native && !decision?.allowed ? (
          <p>{decision?.reason || "Checking device…"}</p>
        ) : (
          <>
            {activeTab === "radio" && (
              <>
                {/* Compact Channel & Target Selector Strip */}
                <div className="rounded-lg border border-subtle bg-surface px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-secondary">
                      Target Channel
                    </div>
                    <div className="text-[13px] font-medium truncate">
                      <select
                        aria-label="Target"
                        value={targets[0] || ""}
                        onChange={(e) => target([e.target.value])}
                      >
                        {["All staff", "mechanic", "driver", "ops_manager"].map(
                          (n) => (
                            <option key={n}>{n}</option>
                          ),
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {/* Bridge Icons (WhatsApp + Email) */}
                    <div
                      className="flex items-center gap-1.5 px-2 py-1 rounded border border-subtle bg-canvas text-secondary"
                      title="WhatsApp and email require connectors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-live stroke-[1.5]" />
                      <Mail className="w-3.5 h-3.5 text-secondary stroke-[1.5]" />
                    </div>

                    {/* Hardware-Style Auto-Play Speaker Toggle */}
                    <button
                      type="button"
                      onClick={() => setAutoPlaySpeaker(!autoPlaySpeaker)}
                      className="flex items-center gap-1.5"
                      aria-pressed={autoPlaySpeaker}
                      title="Auto-Play Speaker"
                    >
                      <Volume2
                        className={`w-3.5 h-3.5 stroke-[1.5] ${
                          autoPlaySpeaker ? "text-accent" : "text-secondary"
                        }`}
                      />
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                          autoPlaySpeaker
                            ? "bg-accent justify-end"
                            : "bg-elevated justify-start"
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-canvas block" />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Primary Stage: Tactile Push-To-Talk Core */}
                <div className="flex-1 rounded-xl border border-subtle bg-surface p-6 flex flex-col items-center justify-between gap-6">
                  {/* Live Audio Spectrum Visualizer */}
                  <div className="w-full space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-secondary tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            pttState === "TRANSMITTING"
                              ? "bg-alert"
                              : pttState === "DISPATCHED"
                                ? "bg-live"
                                : "bg-secondary"
                          }`}
                        />
                        {pttState}
                      </span>
                      <span>{formattedTime} · OPUS 128KBPS</span>
                    </div>

                    <div className="h-12 w-full rounded-md border border-subtle bg-canvas px-3 flex items-center justify-between gap-1">
                      {Array.from({ length: 28 }).map((_, i) => {
                        const activeHeight =
                          pttState === "TRANSMITTING"
                            ? levels[i] || 10
                            : 14 + ((i * 7) % 18);
                        return (
                          <span
                            key={i}
                            style={{ height: `${activeHeight}%` }}
                            className={`w-1 rounded-full transition-all duration-150 ${
                              pttState === "TRANSMITTING"
                                ? "bg-accent"
                                : "bg-elevated"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Centered Tactile Hardware PTT Button */}
                  <div className="relative flex items-center justify-center my-2">
                    <div
                      className={`w-44 h-44 rounded-full border-2 flex items-center justify-center transition-all duration-150 ${
                        pttState === "TRANSMITTING"
                          ? "border-accent bg-accent/10 scale-95"
                          : pttState === "DISPATCHED"
                            ? "border-live bg-live/10"
                            : "border-subtle bg-canvas"
                      }`}
                    >
                      <button
                        type="button"
                        style={{ touchAction: "none" }}
                        disabled={!!clip}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          startTransmit();
                        }}
                        onPointerUp={stopTransmit}
                        onPointerCancel={stopTransmit}
                        onLostPointerCapture={stopTransmit}
                        onKeyDown={(e) => {
                          if (e.code === "Space") startTransmit();
                        }}
                        onKeyUp={stopTransmit}
                        className={`w-36 h-36 rounded-full flex flex-col items-center justify-center gap-2 border transition-all select-none ${
                          pttState === "TRANSMITTING"
                            ? "bg-accent text-canvas border-accent"
                            : "bg-elevated text-primary border-subtle hover:border-accent/60"
                        }`}
                      >
                        <Mic className="w-7 h-7 stroke-[1.5]" />
                        <span className="text-xs font-semibold tracking-wide uppercase">
                          {pttState === "TRANSMITTING"
                            ? "Transmitting"
                            : pttState === "DISPATCHED"
                              ? "Dispatched"
                              : "Hold to Talk"}
                        </span>
                        <span className="text-[10px] font-mono opacity-75">
                          NO-DELETE LOCK
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="w-full flex items-center justify-between text-[11px] font-mono text-secondary border-t border-subtle pt-3">
                    <span>{native ? "SQLITE" : "INDEXEDDB"}</span>
                    <span className="text-live">
                      {gps ? "GPS ACTIVE" : "OFF DUTY"}
                    </span>
                  </div>
                </div>

                {/* Collapsible Transcript Drawer */}
                <div className="rounded-lg border border-subtle bg-surface overflow-hidden">
                  <div className="px-3 py-2 flex items-center justify-between border-b border-subtle">
                    <button
                      type="button"
                      onClick={() => setTranscriptOpen(!transcriptOpen)}
                      className="flex items-center gap-1.5 text-xs font-medium text-primary"
                    >
                      {transcriptOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-secondary" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5 text-secondary" />
                      )}
                      Transcript
                      <span className="font-mono text-[11px] text-secondary ml-1">
                        EN
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-secondary hover:text-primary"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3 h-3 text-live" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                  {transcriptOpen && (
                    <div className="p-3">
                      <textarea
                        placeholder="Optional English transcript"
                        value={transcriptText}
                        onChange={(e) => setTranscriptText(e.target.value)}
                        rows={2}
                        className="w-full bg-transparent text-xs font-mono text-secondary focus:text-primary focus:outline-none resize-none leading-relaxed"
                      />
                    </div>
                  )}
                </div>
                {clip && (
                  <div className="panel stack">
                    <h2>Send recording</h2>
                    {[
                      "All staff",
                      "mechanic",
                      "driver",
                      "ops_manager",
                      "branch_lead",
                      "pos_cashier",
                    ].map((n) => (
                      <label key={n}>
                        <input
                          type="checkbox"
                          checked={targets.includes(n)}
                          onChange={() =>
                            target(
                              targets.includes(n)
                                ? targets.filter((x) => x !== n)
                                : [...targets, n],
                            )
                          }
                        />{" "}
                        {n}
                      </label>
                    ))}
                    <button
                      disabled={!targets.length}
                      className="primary"
                      onClick={() => dispatch()}
                    >
                      Dispatch audio
                    </button>
                    {o.jobs
                      .filter(
                        (j) =>
                          j.branch_id === branch && j.status === "in_progress",
                      )
                      .map((j) => (
                        <button
                          key={j.id}
                          className="control"
                          onClick={() => dispatch(j.id)}
                        >
                          Attach to {j.job_code}
                        </button>
                      ))}
                  </div>
                )}
              </>
            )}
            {activeTab === "queue" && (
              <div className="stack">
                <h2>Audio inbox · {unread.length} unread</h2>
                {!o.audio.length && (
                  <p className="panel text-secondary">No broadcasts yet</p>
                )}
                {o.audio.map((a) => (
                  <div className="panel stack" key={a.id}>
                    <div className="row">
                      <span>
                        {!a.read_receipts[o.user] && (
                          <i className="dot bg-live mr-2" />
                        )}
                        {a.target_scope.join(", ")}
                      </span>
                      <code>{new Date(a.created_at).toLocaleTimeString()}</code>
                    </div>
                    <audio
                      className="w-full"
                      controls
                      preload="none"
                      src={mediaUrl(a.opus_storage_key)}
                      onPlay={() => o.run({ kind: "read", id: a.id })}
                    />
                    {a.english_transcript}
                  </div>
                ))}
              </div>
            )}
            {activeTab === "ops" && (
              <div className="stack">
                <select value={role} onChange={(e) => choose(e.target.value)}>
                  {[
                    "Technician",
                    "Driver",
                    "Mechanic",
                    "Counter POS",
                    "Stock tech",
                  ].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                {locked ? (
                  <p className="panel">Tasks locked until GPS is available</p>
                ) : role === "Technician" || role === "Driver" ? (
                  <Dispatch
                    {...{ o, branch }}
                    field
                    driver={role === "Driver"}
                  />
                ) : (
                  <>
                    {role !== "Stock tech" && <Jobs {...{ o, branch }} />}
                    <Inventory {...{ o, branch }} />
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Clean 3-Tab Bottom Navigation Bar (Safe-Area Bottom) */}
      {!tab && (
        <nav className="sticky bottom-0 z-30 pb-safe bg-surface backdrop-blur border-t border-subtle">
          <div className="grid grid-cols-3 h-14">
            {[
              { id: "radio", label: "Radio", icon: Radio },
              {
                id: "queue",
                label: "Queue (" + unread.length + ")",
                icon: Inbox,
              },
              { id: "ops", label: "Fleet/Ops", icon: MapPin },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as MobileTab)}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    active ? "text-accent" : "text-secondary hover:text-primary"
                  }`}
                >
                  <Icon className="w-4 h-4 stroke-[1.5]" />
                  <span className="tabular-nums">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
