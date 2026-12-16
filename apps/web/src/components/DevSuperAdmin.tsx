import React, { useState } from "react";
import { Shield, Smartphone, GitBranch, Plus, CheckCircle2, Lock, Download } from "lucide-react";
import { ApkRelease, BillingCycle, FeatureFlags, TenantCompany } from "../types/domain";
import { estimatePriceInr } from "../data/mockSeed";

interface Props {
  tenants: TenantCompany[];
  setTenants: React.Dispatch<React.SetStateAction<TenantCompany[]>>;
  releases: ApkRelease[];
}

export const DevSuperAdmin: React.FC<Props> = ({ tenants, setTenants, releases }) => {
  const [companyName, setCompanyName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [maxStaff, setMaxStaff] = useState(5);
  const [maxBranches, setMaxBranches] = useState(1);
  const [pinnedVersion, setPinnedVersion] = useState<TenantCompany["pinnedVersion"]>("v1.0.0-stable");
  const [features, setFeatures] = useState<FeatureFlags>({
    gps_lock_fleet: true,
    walkie_talkie_audio: true,
    whatsapp_cloud_api: false,
    ai_voice_assistant: false,
    gst_nil_filing: true,
  });

  const liveQuote = estimatePriceInr(maxStaff, maxBranches, billingCycle, features);

  const totalMrr = tenants.reduce((acc, t) => {
    const p = estimatePriceInr(t.maxStaff, t.maxBranches, "monthly", t.features);
    return acc + (t.planStatus === "active" ? p : 0);
  }, 0);

  const handleProvisionTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !ownerEmail.trim()) return;
    const newTenant: TenantCompany = {
      id: `ten_${Date.now()}`,
      slug: companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      companyName: companyName.trim(),
      ownerEmail: ownerEmail.trim(),
      billingCycle,
      planStatus: "active",
      pinnedVersion,
      apkVersionAssigned: releases[0]?.version ?? "1.0.2",
      apkLoginEnabled: true,
      maxStaff,
      maxBranches,
      features: { ...features },
    };
    setTenants([newTenant, ...tenants]);
    setCompanyName("");
    setOwnerEmail("");
  };

  const toggleApkAccess = (id: string) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, apkLoginEnabled: !t.apkLoginEnabled } : t))
    );
  };

  const cycleVersionPin = (id: string) => {
    const order: TenantCompany["pinnedVersion"][] = ["v1.0.0-stable", "v1.1.0-beta", "custom-build"];
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next = order[(order.indexOf(t.pinnedVersion) + 1) % order.length];
        return { ...t, pinnedVersion: next };
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900">
          <p className="text-xs uppercase tracking-wider text-slate-500">Active Client Businesses</p>
          <p className="text-2xl font-bold mt-1">{tenants.length}</p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900">
          <p className="text-xs uppercase tracking-wider text-slate-500">Est. Monthly Recurring</p>
          <p className="text-2xl font-bold mt-1 text-emerald-500">₹{totalMrr.toLocaleString("en-IN")}</p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900">
          <p className="text-xs uppercase tracking-wider text-slate-500">Controlled APK Stable</p>
          <p className="text-2xl font-bold mt-1 text-ambercore">v{releases[0]?.version}</p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900">
          <p className="text-xs uppercase tracking-wider text-slate-500">Version Isolation</p>
          <p className="text-2xl font-bold mt-1 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-sky-400" /> Pinned
          </p>
        </div>
      </div>

      {/* Metered Provisioning Form */}
      <form
        onSubmit={handleProvisionTenant}
        className="p-5 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="w-5 h-5 text-ambercore" /> Provision New Client Business & Metered Pricing
          </h2>
          <div className="px-3 py-1.5 rounded-lg bg-ambercore/15 text-ambercore font-bold text-sm">
            Calculated Price: ₹{liveQuote.toLocaleString("en-IN")} / {billingCycle}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Client Company Name (e.g. Apex Parts)"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-steel-700 bg-transparent text-sm"
            required
          />
          <input
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            placeholder="Client Admin Email"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-steel-700 bg-transparent text-sm"
            required
          />
          <select
            value={billingCycle}
            onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-steel-700 bg-white dark:bg-steel-800 text-sm"
          >
            <option value="weekly">Weekly Billing</option>
            <option value="monthly">Monthly Billing</option>
            <option value="yearly">Yearly Billing (2 Months Free)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="text-xs space-y-1 block">
            <span className="text-slate-500">Staff Seats (₹149/staff): {maxStaff}</span>
            <input
              type="range"
              min={1}
              max={100}
              value={maxStaff}
              onChange={(e) => setMaxStaff(Number(e.target.value))}
              className="w-full accent-ambercore"
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="text-slate-500">Branches (₹499/extra): {maxBranches}</span>
            <input
              type="range"
              min={1}
              max={20}
              value={maxBranches}
              onChange={(e) => setMaxBranches(Number(e.target.value))}
              className="w-full accent-ambercore"
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="text-slate-500">Pinned Software Release</span>
            <select
              value={pinnedVersion}
              onChange={(e) => setPinnedVersion(e.target.value as TenantCompany["pinnedVersion"])}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-steel-700 bg-white dark:bg-steel-800 text-sm"
            >
              <option value="v1.0.0-stable">v1.0.0-stable (Production Safe)</option>
              <option value="v1.1.0-beta">v1.1.0-beta (Early Access)</option>
              <option value="custom-build">custom-build (Dedicated)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {(Object.keys(features) as (keyof FeatureFlags)[]).map((key) => (
            <button
              type="button"
              key={key}
              onClick={() => setFeatures({ ...features, [key]: !features[key] })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                features[key]
                  ? "bg-emerald-500/15 border-emerald-500 text-emerald-400"
                  : "border-slate-300 dark:border-steel-700 text-slate-500"
              }`}
            >
              {features[key] ? "✓ " : "+ "}
              {key.replace(/_/g, " ")}
            </button>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ambercore text-steel-950 font-semibold text-sm hover:brightness-110"
        >
          <Plus className="w-4 h-4" /> Create Company & Issue Controlled APK Access
        </button>
      </form>

      {/* Tenant Control Table */}
      <div className="rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900 overflow-x-auto">
        <div className="p-4 border-b border-slate-200 dark:border-steel-700 flex items-center justify-between">
          <h3 className="font-semibold text-sm">Client Businesses, Version Pins & Controlled APK Access</h3>
          <span className="text-xs text-slate-500">Click version pin to promote without breaking other clients</span>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-steel-700">
            <tr>
              <th className="p-3">Company</th>
              <th className="p-3">Seats / Branches</th>
              <th className="p-3">Cycle & Price</th>
              <th className="p-3">Pinned Version</th>
              <th className="p-3">Controlled APK</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-steel-800">
            {tenants.map((t) => {
              const price = estimatePriceInr(t.maxStaff, t.maxBranches, t.billingCycle, t.features);
              return (
                <tr key={t.id}>
                  <td className="p-3">
                    <div className="font-medium">{t.companyName}</div>
                    <div className="text-xs text-slate-500">{t.ownerEmail}</div>
                  </td>
                  <td className="p-3 text-xs">
                    {t.maxStaff} Staff • {t.maxBranches} Branches
                  </td>
                  <td className="p-3 text-xs">
                    <span className="font-semibold text-emerald-500">₹{price.toLocaleString("en-IN")}</span>{" "}
                    <span className="uppercase text-slate-500">/{t.billingCycle}</span>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => cycleVersionPin(t.id)}
                      className="px-2.5 py-1 rounded-md text-xs font-mono bg-sky-500/15 text-sky-400 border border-sky-500/30"
                    >
                      {t.pinnedVersion}
                    </button>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => toggleApkAccess(t.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                        t.apkLoginEnabled
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-rose-500/15 text-rose-400"
                      }`}
                    >
                      {t.apkLoginEnabled ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      {t.apkLoginEnabled ? `APK v${t.apkVersionAssigned} Active` : "APK Revoked"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Controlled APK Release Portal */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900 space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-ambercore" /> Controlled APK Web Distribution & OTA Releases
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {releases.map((r) => (
            <div key={r.version} className="p-3.5 rounded-lg border border-slate-200 dark:border-steel-700 flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-sm font-semibold">
                  APK v{r.version}{" "}
                  <span className="text-xs px-2 py-0.5 rounded bg-ambercore/15 text-ambercore ml-1">
                    {r.channel}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{r.notes}</p>
              </div>
              <a
                href={r.downloadUrl}
                onClick={(e) => e.preventDefault()}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-steel-800 text-white text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" /> APK
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
