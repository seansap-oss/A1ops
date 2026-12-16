import { Preview } from "./DeskUi";
import React, { useState } from "react";
import {
  ArrowRight,
  Radio,
  GitBranch,
  Smartphone,
  Mic,
  Check,
  Terminal,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ThemeMode, ThemeSwitcher } from "./ThemeSwitcher";
import { BillingCycle, FeatureFlags } from "../types/domain";
import { api, demo } from "../client";

interface LandingPageProps {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onNavigate: (route: "/admin" | "/company" | "/app" | "/landing") => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onThemeChange,
  onNavigate,
}) => {
  // Metered pricing calculator state
  const [seats, setSeats] = useState(12);
  const [branches, setBranches] = useState(2);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [modules, setModules] = useState<FeatureFlags>({
    gps_lock_fleet: true,
    walkie_talkie_audio: true,
    whatsapp_cloud_api: true,
    ai_voice_assistant: false,
    gst_nil_filing: true,
  });

  const [computedTotal, setPrice] = useState<number | null>(null);
  const limits = {
    maxStaff: seats,
    maxBranches: branches,
    billingCycle: cycle,
    features: modules,
  };
  React.useEffect(() => {
    let live = true;
    api("pricing", limits)
      .then((p) => live && setPrice(p.cycleTotalInr))
      .catch(() => live && setPrice(null));
    return () => {
      live = false;
    };
  }, [seats, branches, cycle, modules]);
  const deploy = () => {
    sessionStorage.limits = JSON.stringify(limits);
    location.assign("/admin#new");
  };

  return (
    <div className="min-h-screen bg-canvas text-primary">
      <header className="top">
        <div className="bar">
          <BrandMark />
          <nav>
            <a href="/company">Company ERP</a>
            <a href="/app">Field app</a>
            <a href="#pricing">Pricing</a>
            <a href="/admin">Super Admin</a>
          </nav>
          <ThemeSwitcher theme={theme} onChange={onThemeChange} />
          <a className="primary" href="/company">
            Open ERP <ArrowRight size={16} />
          </a>
        </div>
      </header>
      <div className="hero">
        <div>
          <span className="eyebrow">A1OPS / OPERATIONS PLATFORM</span>
          <h1>
            One team.
            <br />
            <span>
              Every job
              <br />
              in view.
            </span>
          </h1>
          <p>
            Plan shifts, assign work and hear from the field. See who’s
            available across every branch, from the first check-in to the last
            delivery.
          </p>
          <div className="cluster wrap">
            <a href="/company" className="primary">
              Explore dashboard <ArrowRight size={17} />
            </a>
            <a className="control" href="/app">
              <Smartphone size={17} />
              Field app
            </a>
          </div>
          {demo && (
            <small>Interactive demo · Sample data stays in this tab</small>
          )}
        </div>
        <a href="/company" aria-label="Preview company dashboard">
          <Preview />
        </a>
      </div>
      <div className="features">
        {[
          [
            "/company#Staff",
            "Team directory",
            "Trace reporting lines, find a colleague and assign work from the map.",
          ],
          [
            "/app",
            "Field app",
            "Check the next stop, share GPS updates and talk to dispatch.",
          ],
          [
            "/admin",
            "Super Admin",
            "Set up companies, staff limits, branding and monthly pricing.",
          ],
        ].map(([url, title, text], i) => {
          const Icon = [GitBranch, Radio, Terminal][i];
          return (
            <a className="sheet pad stack" href={url} key={url}>
              <Icon className="ink" />
              <h2>{title} ↗</h2>
              <p>{text}</p>
            </a>
          );
        })}
      </div>
      <section
        id="pricing"
        className="max-w-6xl mx-auto px-6 py-16 border-t border-subtle"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-secondary">
              Metered Pricing
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold">
              Choose your seats, branches and modules.
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              Start lean on weekly or monthly billing. Upgrade to a dedicated
              custom-engineered deployment anytime from your workspace profile.
            </p>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-subtle bg-surface p-6 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4 border-b border-subtle pb-4">
              <div className="inline-flex rounded-md border border-subtle bg-canvas p-0.5">
                {(["weekly", "monthly", "yearly"] as BillingCycle[]).map(
                  (c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCycle(c)}
                      className={`px-3 py-1 rounded text-xs font-mono uppercase ${
                        cycle === c
                          ? "bg-elevated text-primary"
                          : "text-secondary hover:text-primary"
                      }`}
                    >
                      {c}
                    </button>
                  ),
                )}
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-2xl font-semibold text-primary">
                  {computedTotal === null
                    ? "Unavailable"
                    : "₹" + computedTotal.toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] text-secondary uppercase">
                  per {cycle}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <label className="space-y-2 block">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-secondary">Staff Seats (₹149/mo)</span>
                  <span className="text-primary font-semibold">{seats}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={seats}
                  onChange={(e) => setSeats(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="space-y-2 block">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-secondary">Branches (₹499/extra)</span>
                  <span className="text-primary font-semibold">{branches}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={branches}
                  onChange={(e) => setBranches(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(modules) as (keyof FeatureFlags)[]).map((key) => {
                const active = modules[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setModules({ ...modules, [key]: !active })}
                    className={`px-3 py-2 rounded-md border text-xs font-mono flex items-center justify-between transition-colors ${
                      active
                        ? "border-accent/60 bg-accent/10 text-primary"
                        : "border-subtle bg-canvas text-secondary"
                    }`}
                  >
                    <span>{key.replaceAll("_", " ")}</span>
                    {active && <Check className="w-3.5 h-3.5 text-accent" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={deploy}
              className="w-full py-2.5 rounded-md bg-accent text-canvas text-sm font-semibold hover:opacity-90"
            >
              Provision Workspace with These Limits
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
