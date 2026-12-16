import { useOps, Inventory, Dispatch, Jobs } from "./Operations";
import { Finance, Assistant } from "./Office";
import React, { useState } from "react";
import {
  Calendar,
  List,
  Users,
  QrCode,
  FileText,
  CheckCircle2,
  Volume2,
  Plus,
  MapPin,
  Mic,
  ArrowUpRight,
  HardDrive,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ThemeMode, ThemeSwitcher } from "./ThemeSwitcher";

interface CompanyAdminProps {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onNavigate: (route: "/admin" | "/company" | "/app" | "/landing") => void;
}

type CompanyTab = "dispatch" | "inventory" | "pos" | "finance" | "ai";
type DispatchView = "calendar" | "list" | "staff";

export const CompanyAdminConsole: React.FC<CompanyAdminProps> = ({
  theme,
  onThemeChange,
  onNavigate,
}) => {
  const [tab, setTab] = useState<CompanyTab>("dispatch");
  const o = useOps();
  const [activeBrand, setActiveBrand] = useState(0);
  const brands = o.branches.map(
    (b) => "Location " + b.branch_number + " · " + b.branch_name,
  );
  const branch = o.branches[activeBrand]?.id;
  const addBranch = async () => {
    const name = prompt("Branch name");
    if (name && (await o.run({ kind: "branch", name })))
      setActiveBrand(brands.length);
  };
  const last = React.useRef("");
  React.useEffect(() => {
    const bill = o.invoices[0];
    if (!bill) return;
    if (last.current && last.current !== bill.id) {
      if (localStorage["Read aloud income notifications"] === "true")
        speechSynthesis.speak(
          new SpeechSynthesisUtterance(
            "Received " + bill.total_payable_inr + " rupees",
          ),
        );
      if (localStorage["Distinct notification chime per branch"] === "true") {
        const a = new AudioContext(),
          tone = a.createOscillator(),
          gain = a.createGain();
        gain.gain.value = 0.08;
        tone.frequency.value =
          440 + 80 * o.branches.findIndex((b) => b.id === bill.branch_id);
        tone.connect(gain).connect(a.destination);
        tone.start();
        tone.stop(a.currentTime + 0.25);
        tone.onended = () => a.close();
      }
    }
    last.current = bill.id;
  }, [o.invoices]);

  return (
    <div className="min-h-screen bg-canvas text-primary flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-6 border-b border-subtle bg-surface backdrop-blur flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <BrandMark />
          <div className="hidden md:flex items-center gap-1 rounded-md border border-subtle bg-canvas p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("/admin")}
              className="px-2.5 py-1 rounded text-secondary hover:text-primary"
            >
              Super Admin
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/company")}
              className="px-2.5 py-1 rounded bg-elevated text-primary font-medium"
            >
              Company ERP
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/app")}
              className="px-2.5 py-1 rounded text-secondary hover:text-primary"
            >
              Mobile Field App
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/landing")}
              className="px-2.5 py-1 rounded text-secondary hover:text-primary"
            >
              Landing
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher theme={theme} onChange={onThemeChange} />
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left Sidebar: Branches & Modules */}
        <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-subtle bg-surface p-4 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase text-secondary">
              <span>Branches ({brands.length})</span>
              <button
                type="button"
                onClick={addBranch}
                className="inline-flex items-center gap-1 text-accent hover:underline"
              >
                <Plus className="w-3 h-3" /> Add New Branch
              </button>
            </div>
            <div className="space-y-1">
              {brands.map((b, idx) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setActiveBrand(idx)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors flex items-center justify-between ${
                    activeBrand === idx
                      ? "bg-elevated text-primary border border-subtle font-medium"
                      : "text-secondary hover:text-primary border border-transparent"
                  }`}
                >
                  <span className="truncate">{b}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-live shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 border-t border-subtle pt-4">
            <div className="text-[11px] font-mono uppercase text-secondary mb-2">
              ERP Modules
            </div>
            {[
              {
                id: "dispatch",
                label: "Dispatch & GPS Calendar",
                icon: Calendar,
              },
              {
                id: "inventory",
                label: "QR Catalog & Stock Take",
                icon: QrCode,
              },
              { id: "pos", label: "Repair-to-POS Gate", icon: CheckCircle2 },
              { id: "finance", label: "GST & Nil Filing", icon: FileText },
              { id: "ai", label: "Owner AI & Audio Alerts", icon: Volume2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as CompanyTab)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium transition-colors ${
                    tab === item.id
                      ? "bg-elevated text-primary border border-subtle"
                      : "text-secondary hover:text-primary border border-transparent"
                  }`}
                >
                  <Icon className="w-4 h-4 stroke-[1.5]" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-subtle text-[11px] font-mono text-secondary flex items-center gap-2">
            <HardDrive className="w-3.5 h-3.5 text-live" />
            <span>
              {o.latency ? o.latency + " ms · Connected" : "Connecting"}
            </span>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 lg:p-8 max-w-6xl stack">
          <div className="row flex-wrap">
            <div>
              <div className="micro">{brands[activeBrand]}</div>
              <h1>{o.tenant.company_name || "Business Command Center"}</h1>
            </div>
            <button
              className="control"
              disabled={o.tenant.custom_build_requested}
              onClick={() => o.run({ kind: "custom" })}
            >
              {o.tenant.custom_build_requested
                ? "Build requested"
                : "Request Custom Software Build"}
            </button>
          </div>
          {o.message && (
            <button className="control" onClick={() => o.report("")}>
              {o.message} ×
            </button>
          )}
          {branch &&
            (tab === "dispatch" ? (
              <Dispatch {...{ o, branch }} />
            ) : tab === "inventory" ? (
              <Inventory {...{ o, branch }} />
            ) : tab === "pos" ? (
              <Jobs {...{ o, branch }} />
            ) : tab === "finance" ? (
              <Finance o={o} />
            ) : (
              <Assistant o={o} />
            ))}
        </main>
      </div>
    </div>
  );
};
