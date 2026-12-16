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
  const [heroTransmitting, setHeroTransmitting] = useState(false);
  const [bentoPin, setBentoPin] = useState<"v1.0.2-stable" | "v1.1.0-beta">(
    "v1.0.2-stable",
  );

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
      {/* Sticky Minimal Navbar */}
      <header className="sticky top-0 z-40 border-b border-subtle bg-canvas backdrop-blur">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 flex-wrap py-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <BrandMark />
            <nav className="hidden md:flex items-center gap-6 text-[13px] text-secondary">
              <a
                href="#platform"
                className="hover:text-primary transition-colors"
              >
                Platform
              </a>
              <a href="#apk" className="hover:text-primary transition-colors">
                Controlled APK
              </a>
              <a
                href="#pricing"
                className="hover:text-primary transition-colors"
              >
                Pricing
              </a>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ThemeSwitcher theme={theme} onChange={onThemeChange} />
            <button
              type="button"
              onClick={() => location.assign("/admin")}
              className="hidden sm:inline-flex text-[13px] font-medium text-secondary hover:text-primary px-2 py-1"
            >
              {demo ? "Open Demo" : "Sign In"}
            </button>
            <button
              type="button"
              onClick={deploy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent text-canvas text-[13px] font-semibold hover:opacity-90"
            >
              Deploy Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Asymmetric 2-Column Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-subtle bg-surface text-[11px] font-mono uppercase tracking-wider text-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-live" />
            Multi-Tenant Field Ops · Controlled APK
          </div>

          <h1 className="text-4xl sm:text-5xl font-semibold leading-[1.08] tracking-[-0.03em]">
            Instant push-to-talk, fleet telemetry, and WhatsApp dispatch in one
            locked runtime.
          </h1>

          <p className="text-[15px] text-secondary leading-relaxed max-w-xl">
            Run multi-branch workshops, spare-parts counters, and field fleets
            from a single version-pinned console. Ship updates to beta clients
            without touching live operations.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={deploy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-accent text-canvas text-sm font-semibold hover:opacity-90"
            >
              Start 14-Day Deployment <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/app")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-subtle bg-surface text-sm font-medium text-primary hover:bg-elevated"
            >
              Inspect Mobile PTT
            </button>
          </div>

          <div className="pt-4 border-t border-subtle flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-mono text-secondary">
            <span>OPUS 128KBPS</span>
            <span>PINNED RELEASES</span>
            <span>ZERO-BLOAT APK</span>
            <span>GPS LOCKED</span>
          </div>
        </div>

        {/* Right: Interactive Live Sync Preview */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-subtle bg-surface p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-subtle pb-3">
              <div className="flex items-center gap-2 text-xs font-mono">
                <Terminal className="w-3.5 h-3.5 text-accent" />
                <span>LIVE RUNTIME SYNC</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-live">
                <span className="w-1.5 h-1.5 rounded-full bg-live" />
                24ms
              </span>
            </div>

            {/* Simulated Web Console Event Stream */}
            <div className="rounded-lg border border-subtle bg-canvas p-3 space-y-2 font-mono text-[11px]">
              <div className="flex items-center justify-between text-secondary">
                <span>VIC AVENUE HUB</span>
                <span>4/4 ONLINE</span>
              </div>
              <div className="text-primary">
                {heroTransmitting
                  ? ">> RX AUDIO STREAM [OPUS 128K] -> 42 STAFF + WHATSAPP"
                  : ">> IDLE · LISTENING ON CHANNEL ALL_BRANCHES"}
              </div>
            </div>

            {/* Interactive Android PTT Trigger */}
            <div className="rounded-lg border border-subtle bg-elevated p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold">
                  Android Field Client
                </div>
                <div className="text-[11px] font-mono text-secondary mt-0.5">
                  APK v1.0.2 · GPS Lock Verified
                </div>
              </div>
              <button
                type="button"
                onMouseDown={() => setHeroTransmitting(true)}
                onMouseUp={() => setHeroTransmitting(false)}
                onMouseLeave={() => setHeroTransmitting(false)}
                onTouchStart={() => setHeroTransmitting(true)}
                onTouchEnd={() => setHeroTransmitting(false)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 border transition-all select-none ${
                  heroTransmitting
                    ? "bg-accent text-canvas border-accent"
                    : "bg-surface text-primary border-subtle hover:border-accent"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {heroTransmitting ? "Transmitting" : "Hold PTT"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Architecture Grid (3 Asymmetric Panels) */}
      <section
        id="platform"
        className="max-w-6xl mx-auto px-6 py-16 border-t border-subtle"
      >
        <div className="mb-10 max-w-xl">
          <div className="text-[11px] font-mono uppercase tracking-wider text-secondary">
            System Architecture
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold mt-2">
            Built for unreliable networks, gloved hands, and strict branch
            isolation.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Panel 1: Voice-First Dispatch */}
          <div className="lg:col-span-7 rounded-xl border border-subtle bg-surface p-6 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <Radio className="w-5 h-5 text-accent stroke-[1.5]" />
              <h3 className="text-lg font-semibold">Voice-First Dispatch</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Sub-second Opus 128kbps push-to-talk with auto-play speaker
                routing across Android field devices, WhatsApp Cloud API groups,
                and timestamped email transcripts.
              </p>
            </div>
            <div className="h-12 rounded-md border border-subtle bg-canvas px-3 flex items-center gap-1">
              {Array.from({ length: 36 }).map((_, i) => (
                <span
                  key={i}
                  style={{ height: `${20 + ((i * 23) % 70)}%` }}
                  className={`flex-1 rounded-full ${i % 5 === 0 ? "bg-accent" : "bg-elevated"}`}
                />
              ))}
            </div>
          </div>

          {/* Panel 2: Version-Pinned Multi-Tenancy */}
          <div className="lg:col-span-5 rounded-xl border border-subtle bg-surface p-6 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <GitBranch className="w-5 h-5 text-accent stroke-[1.5]" />
              <h3 className="text-lg font-semibold">
                Version-Pinned Multi-Tenancy
              </h3>
              <p className="text-sm text-secondary leading-relaxed">
                Pin each client company to a verified release channel so
                continuous engineering never disrupts live production fleets.
              </p>
            </div>
            <div className="rounded-md border border-subtle bg-canvas p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {(["v1.0.2-stable", "v1.1.0-beta"] as const).map((pin) => (
                  <button
                    key={pin}
                    type="button"
                    onClick={() => setBentoPin(pin)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                      bentoPin === pin
                        ? "border-accent text-primary bg-elevated"
                        : "border-subtle text-secondary"
                    }`}
                  >
                    {pin}
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-mono text-secondary">
                {bentoPin === "v1.0.2-stable"
                  ? "Production fleet locked · 0 breaking changes"
                  : "Sandbox tenant · Offline QR batch scanner active"}
              </div>
            </div>
          </div>

          {/* Panel 3: Controlled APK & OTA Distribution */}
          <div
            id="apk"
            className="lg:col-span-12 rounded-xl border border-subtle bg-surface p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center"
          >
            <div className="md:col-span-2 space-y-2">
              <Smartphone className="w-5 h-5 text-accent stroke-[1.5]" />
              <h3 className="text-lg font-semibold">
                Controlled APK & OTA Distribution
              </h3>
              <p className="text-sm text-secondary leading-relaxed max-w-2xl">
                Host signed Android binaries directly from your portal. Every
                launch verifies subscription status, mandatory GPS compliance,
                and minimum binary version before unlocking field tasks.
              </p>
            </div>
            <div className="rounded-md border border-subtle bg-canvas p-4 font-mono text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-secondary">POST /api/apk/handshake</span>
                <span className="text-live">200 OK</span>
              </div>
              <div className="text-secondary">gps_lock: verified</div>
              <div className="text-secondary">binary: v1.0.2 (up_to_date)</div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Metered Pricing Calculator */}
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
              Pay strictly for active seats, branches, and modules.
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
                    <span>{key}</span>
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
