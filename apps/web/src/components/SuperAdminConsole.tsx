import { Photo } from "./DeskUi";
import { useEffect, useState } from "react";
import {
  LayoutGrid,
  Building2,
  GitBranch,
  Smartphone,
  CreditCard,
  Plus,
  X,
  Check,
  Search,
  ChevronRight,
  ArrowUpRight,
  Users,
  Layers,
  Radio,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ThemeMode, ThemeSwitcher } from "./ThemeSwitcher";
import { TenantCompany, BillingCycle, FeatureFlags } from "../types/domain";
import { Release } from "./Release";
import { api } from "../client";
const sections = [
  "Overview",
  "Client Workspaces",
  "Release Pins",
  "APK Builds",
  "Billing & Usage",
];
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export function SuperAdminConsole({
  theme,
  onThemeChange,
}: {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
}) {
  const [section, select] = useState(1),
    [search, find] = useState(""),
    [error, report] = useState("");
  const [data, set] = useState<{
    tenants: (TenantCompany & {
      price: number;
      capacity?: number;
      requested: boolean;
    })[];
    devices: any[];
    releases: any[];
  }>({ tenants: [], devices: [], releases: [] });
  const { tenants, devices, releases } = data;
  const [selectedTenant, edit] = useState<TenantCompany | null>(null);
  const [price, quote] = useState(0);
  const updateTenant = (_: string, patch: Partial<TenantCompany>) =>
    edit((t) => t && { ...t, ...patch });
  const toggleFeature = (t: TenantCompany, k: keyof FeatureFlags) =>
    updateTenant(t.id, { features: { ...t.features, [k]: !t.features[k] } });
  const load = () =>
    api("dev-admin/tenants")
      .then(set)
      .catch((e) => report(e.message));
  function create() {
    edit({
      id: "",
      slug: "",
      ownerEmail: "",
      companyName: "",
      billingCycle: "monthly",
      planStatus: "trial",
      pinnedVersion: "v1.0.0-stable",
      apkVersionAssigned: "1.0.2",
      apkLoginEnabled: true,
      maxStaff: 12,
      maxBranches: 2,
      features: {
        gps_lock_fleet: true,
        walkie_talkie_audio: true,
        whatsapp_cloud_api: false,
        ai_voice_assistant: false,
        gst_nil_filing: true,
      },
      ...JSON.parse(sessionStorage.getItem("limits") || "{}"),
    });
    sessionStorage.removeItem("limits");
  }
  useEffect(() => {
    load();
    if (location.hash === "#new") create();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") edit(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    let current = true;
    report("");
    if (selectedTenant)
      api("pricing", selectedTenant)
        .then((p) => current && quote(p.cycleTotalInr))
        .catch(() => quote(0));
    return () => {
      current = false;
    };
  }, [selectedTenant]);
  const save = async () => {
    try {
      await api("dev-admin/tenants", {
        ...selectedTenant,
        id: selectedTenant?.id || undefined,
      });
      edit(null);
      await load();
    } catch (e: any) {
      report(e.message);
    }
  };
  const branding = selectedTenant?.branding || {};
  const brand = (patch: TenantCompany["branding"]) =>
    edit((t) => t && { ...t, branding: { ...t.branding, ...patch } });
  const active = tenants.filter((t) => t.planStatus === "active");
  const items = tenants.filter((t) =>
    (t.companyName + t.ownerEmail + t.slug)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <div className="admin flex min-h-screen">
      <aside className="hidden lg:flex flex-col w-[232px] bg-surface border-r border-subtle sticky top-0 h-screen">
        <a
          href="/landing"
          className="h-16 border-b border-subtle flex items-center px-6"
        >
          <BrandMark />
        </a>
        <div className="micro px-6 mt-8 mb-3">A1Ops</div>
        <nav className="px-3">
          {sections.map((name, i) => {
            const Icon = [
              LayoutGrid,
              Building2,
              GitBranch,
              Smartphone,
              CreditCard,
            ][i];
            return (
              <button
                key={name}
                className={"side " + (i === section ? "chosen" : "")}
                onClick={() => select(i)}
              >
                <Icon />
                {name}
                {i === 1 && (
                  <code className="ml-auto text-secondary">
                    {tenants.length}
                  </code>
                )}
              </button>
            );
          })}
        </nav>
        <div className="px-3 mt-auto pb-5">
          <a href="/company" className="side">
            <Layers />
            Company ERP
            <ArrowUpRight className="ml-auto" />
          </a>
          <a href="/app" className="side">
            <Radio />
            Mobile Field App
            <ArrowUpRight className="ml-auto" />
          </a>
        </div>
        <div className="flex gap-3 p-5 border-t border-subtle items-center">
          <span className="avatar">SA</span>
          <div>
            Super Admin<p className="text-xs text-secondary">Developer</p>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="row h-16 border-b border-subtle px-4 lg:px-9">
          <div className="hidden lg:flex items-center gap-3">
            <span className="text-secondary">Mission Control</span>
            <ChevronRight size={14} />
            {sections[section]}
          </div>
          <select
            aria-label="Navigate"
            className="lg:hidden max-w-[48%]"
            value={section}
            onChange={(e) =>
              Number.isInteger(+e.target.value)
                ? select(+e.target.value)
                : location.assign(e.target.value)
            }
          >
            {sections.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
            <option value="/company">Company ERP</option>
            <option value="/app">Mobile Field App</option>
            <option value="/landing">Platform</option>
          </select>
          <div className="flex items-center gap-6">
            <span className="hidden sm:flex items-center gap-2 text-xs text-secondary">
              <i className={"dot " + (error ? "bg-alert" : "bg-live")} />
              {error ? "Check connection" : "Workspace ready"}
            </span>
            <ThemeSwitcher theme={theme} onChange={onThemeChange} />
          </div>
        </header>
        <main className="max-w-[1500px] mx-auto p-4 lg:p-9 space-y-6">
          <div className="row flex-wrap">
            <h1>{sections[section]}</h1>
            <button className="primary" onClick={create}>
              <Plus size={16} />
              Provision Workspace
            </button>
          </div>
          {error && !selectedTenant && <p role="alert">{error}</p>}
          {[0, 1, 4].includes(section) && (
            <div className="stats">
              {[
                "Active workspaces",
                "Staff capacity",
                "Branch capacity",
                "Monthly revenue",
              ].map((n, i) => {
                const Icon = [Building2, Users, GitBranch, CreditCard][i];
                return (
                  <div key={n}>
                    <div className="row text-secondary">
                      {n}
                      <Icon size={16} />
                    </div>
                    <strong>
                      {
                        [
                          active.length,
                          tenants.reduce((s, t) => s + t.maxStaff, 0),
                          tenants.reduce((s, t) => s + t.maxBranches, 0),
                          money(
                            Math.round(
                              active.reduce(
                                (s, t) =>
                                  s +
                                  t.price *
                                    (t.billingCycle === "weekly"
                                      ? 52 / 12
                                      : t.billingCycle === "yearly"
                                        ? 1 / 12
                                        : 1),
                                0,
                              ),
                            ),
                          ),
                        ][i]
                      }
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
          {section !== 3 && (
            <div className="border border-subtle rounded-xl bg-surface overflow-hidden">
              <div className="row flex-wrap p-4">
                <h2>
                  {section === 2
                    ? "Pinned releases"
                    : section === 4
                      ? "Billing cycles"
                      : "All workspaces"}{" "}
                  <span className="text-secondary ml-1 font-mono text-xs">
                    {items.length}
                  </span>
                </h2>
                <label className="search">
                  <Search size={15} />
                  <input
                    placeholder="Search workspaces…"
                    value={search}
                    onChange={(e) => find(e.target.value)}
                  />
                </label>
              </div>
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Company",
                        "Status",
                        "Capacity",
                        "Release pin",
                        "APK login",
                        "Billing",
                        "",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((t, i) => (
                      <tr
                        key={t.id}
                        tabIndex={0}
                        onKeyDown={(e) => e.key === "Enter" && edit(t)}
                        onClick={() => edit(t)}
                      >
                        <td>
                          <div className="flex gap-3 items-center">
                            <span
                              className={
                                "avatar hue" + (t.companyName.charCodeAt(0) % 5)
                              }
                            >
                              {t.companyName
                                .split(" ")
                                .slice(0, 2)
                                .map((n) => n[0])
                                .join("")}
                            </span>
                            <div className="font-medium">
                              {t.companyName}
                              <div className="text-xs text-secondary mt-1 font-normal">
                                {t.ownerEmail}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="capitalize">
                          <i
                            className={
                              "dot mr-2 " +
                              (t.planStatus === "active"
                                ? "bg-live"
                                : t.planStatus === "trial"
                                  ? "bg-sky-400"
                                  : "bg-alert")
                            }
                          />
                          {t.planStatus}
                        </td>
                        <td>
                          {t.maxStaff} seats
                          <div className="text-secondary text-xs mt-1">
                            {t.maxBranches}{" "}
                            {t.maxBranches === 1 ? "branch" : "branches"}
                            {Number(t.capacity) > t.maxBranches && (
                              <p className="ink">
                                Requested {t.capacity} locations
                              </p>
                            )}
                          </div>
                        </td>
                        <td>
                          <code className="inline-flex items-center gap-2">
                            <GitBranch size={13} />
                            {t.pinnedVersion}
                          </code>
                          {t.requested && <p>Custom requested</p>}
                        </td>
                        <td>{t.apkLoginEnabled ? "Enabled" : "Revoked"}</td>
                        <td>
                          <code>{money(t.price)}</code>
                          <div className="capitalize text-secondary text-xs mt-1">
                            {t.billingCycle}
                          </div>
                        </td>
                        <td>
                          <ChevronRight size={15} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!items.length && (
                <p className="p-5 text-secondary">No matching workspaces</p>
              )}
            </div>
          )}
          {[0, 3].includes(section) && (
            <div className="grid md:grid-cols-3 gap-4">
              {releases.map((r) => (
                <Release key={r.tag} release={r} reload={load} />
              ))}
            </div>
          )}
        </main>
      </div>
      {/* Slide-Over Inspection Drawer */}
      {selectedTenant && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-surface border-l border-subtle h-full flex flex-col">
            <div className="h-14 px-5 border-b border-subtle flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">
                  {selectedTenant.companyName || "New workspace"}
                </div>
                <div className="text-[11px] font-mono text-secondary">
                  {selectedTenant.slug}
                </div>
              </div>
              <button
                type="button"
                onClick={() => edit(null)}
                className="p-1.5 rounded-md border border-subtle text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {selectedTenant.id && (
                <a
                  className="control"
                  href={"/company?tenant=" + selectedTenant.id}
                >
                  Open saved workspace →
                </a>
              )}
              <details open className="stack">
                <summary>Branding and access</summary>
                <label>
                  Company logo
                  <Photo set={(logo) => brand({ logo })} />
                </label>
                {branding.logo && (
                  <button onClick={() => brand({ logo: "" })}>
                    <img className="face" src={branding.logo} />
                    Remove logo
                  </button>
                )}
                <label>
                  Theme
                  <select
                    value={branding.accent || "#3259e8"}
                    onChange={(e) => brand({ accent: e.target.value })}
                  >
                    <option value="#3259e8">Cobalt</option>
                    <option value="#06795e">Emerald</option>
                    <option value="#7051cc">Violet</option>
                    <option value="#b74a1f">Copper</option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={branding.manager !== false}
                    onChange={(e) => brand({ manager: e.target.checked })}
                  />{" "}
                  Manager desk enabled
                </label>
                <label>
                  Manager seats
                  <input
                    type="number"
                    min="0"
                    max="500"
                    value={branding.managers ?? 2}
                    onChange={(e) => brand({ managers: +e.target.value })}
                  />
                </label>
                <label>
                  Package discount (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={branding.discount || 0}
                    onChange={(e) =>
                      brand({
                        discount: Math.max(
                          0,
                          Math.min(100, Math.round(+e.target.value)),
                        ),
                      })
                    }
                  />
                </label>
              </details>
              <div className="stack">
                {(
                  [
                    "companyName",
                    "ownerEmail",
                    "slug",
                    "maxStaff",
                    "maxBranches",
                  ] as const
                ).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        "Company name",
                        "Owner email",
                        "Workspace slug",
                        "Staff seats",
                        "Branch limit",
                      ][i]
                    }
                    <input
                      type={i >= 3 ? "number" : i === 1 ? "email" : "text"}
                      min="1"
                      value={selectedTenant[k]}
                      onChange={(e) =>
                        updateTenant("", {
                          [k]: i >= 3 ? +e.target.value : e.target.value,
                        })
                      }
                    />
                  </label>
                ))}
                <select
                  aria-label="Plan status"
                  value={selectedTenant.planStatus}
                  onChange={(e) =>
                    updateTenant("", {
                      planStatus: e.target.value as TenantCompany["planStatus"],
                    })
                  }
                >
                  {["active", "trial", "suspended", "past_due"].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                {devices
                  .filter((d) => d.tenant_id === selectedTenant.id)
                  .map((d) => (
                    <button
                      className="control break-all"
                      key={d.id}
                      onClick={() =>
                        api("dev-admin/device", {
                          id: d.id,
                          revoked: !d.is_revoked,
                        })
                          .then(load)
                          .catch((e) => report(e.message))
                      }
                    >
                      {d.is_revoked ? "Allow" : "Revoke"} {d.device_uuid}
                    </button>
                  ))}
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-mono uppercase text-secondary block">
                  Pinned Web & API Release
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    ["v1.0.0-stable", "v1.1.0-beta", "custom-build"] as const
                  ).map((ver) => (
                    <button
                      key={ver}
                      type="button"
                      onClick={() =>
                        updateTenant(selectedTenant.id, { pinnedVersion: ver })
                      }
                      className={`px-2 py-2 rounded border font-mono text-[11px] transition-colors ${
                        selectedTenant.pinnedVersion === ver
                          ? "border-accent bg-accent/10 text-primary"
                          : "border-subtle bg-canvas text-secondary hover:text-primary"
                      }`}
                    >
                      {ver}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-mono uppercase text-secondary block">
                  Billing Cycle
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(["weekly", "monthly", "yearly"] as BillingCycle[]).map(
                    (cycle) => (
                      <button
                        key={cycle}
                        type="button"
                        onClick={() =>
                          updateTenant(selectedTenant.id, {
                            billingCycle: cycle,
                          })
                        }
                        className={`px-2 py-2 rounded border font-mono text-[11px] uppercase ${
                          selectedTenant.billingCycle === cycle
                            ? "border-accent bg-accent/10 text-primary"
                            : "border-subtle bg-canvas text-secondary"
                        }`}
                      >
                        {cycle}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* Controlled APK Kill-Switch */}
              <div className="p-3.5 rounded-md border border-subtle bg-canvas flex items-center justify-between">
                <div>
                  <div className="font-medium text-primary">
                    Controlled APK Login
                  </div>
                  <div className="text-[11px] font-mono text-secondary">
                    Assigned binary: v{selectedTenant.apkVersionAssigned}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateTenant(selectedTenant.id, {
                      apkLoginEnabled: !selectedTenant.apkLoginEnabled,
                    })
                  }
                  className={`px-3 py-1.5 rounded border font-mono text-[11px] ${
                    selectedTenant.apkLoginEnabled
                      ? "border-live/50 text-live bg-live/10"
                      : "border-alert/50 text-alert bg-alert/10"
                  }`}
                >
                  {selectedTenant.apkLoginEnabled ? "ENABLED" : "REVOKED"}
                </button>
              </div>

              {/* Modular Feature Gates */}
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase text-secondary">
                  Enabled Modules
                </div>
                <div className="divide-y divide-subtle rounded-md border border-subtle bg-canvas">
                  {(
                    Object.keys(
                      selectedTenant.features,
                    ) as (keyof FeatureFlags)[]
                  ).map((key) => {
                    const on = selectedTenant.features[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleFeature(selectedTenant, key)}
                        className="w-full px-3 py-2.5 flex items-center justify-between hover:bg-elevated/50"
                      >
                        <span className="font-mono text-[11px]">
                          {key === "walkie_talkie_audio"
                            ? "Push to talk"
                            : key.replaceAll("_", " ")}
                        </span>
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center ${
                            on
                              ? "bg-accent border-accent text-canvas"
                              : "border-subtle"
                          }`}
                        >
                          {on && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-subtle flex items-center justify-between bg-canvas">
              <div className="text-xs font-mono tabular-nums">
                {error && <p role="alert">{error}</p>}
                <span className="text-secondary">Cycle Total: </span>
                <span className="font-semibold text-primary">
                  ₹{price.toLocaleString("en-IN")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => save()}
                className="px-3.5 py-1.5 rounded-md bg-accent text-canvas text-xs font-semibold"
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
