import React, { useState, useEffect } from "react";
import { Sun, Moon, ShieldCheck, Building2, Smartphone } from "lucide-react";
import { INITIAL_APK_RELEASES, INITIAL_TENANTS } from "./data/mockSeed";
import { DevSuperAdmin } from "./components/DevSuperAdmin";
import { CompanyAdmin } from "./components/CompanyAdmin";
import { MobilePwaPreview } from "./components/MobilePwaPreview";

type ActiveConsole = "dev_admin" | "company_admin" | "mobile_pwa";

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeConsole, setActiveConsole] = useState<ActiveConsole>("dev_admin");
  const [tenants, setTenants] = useState(INITIAL_TENANTS);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Global Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-steel-800 bg-white/90 dark:bg-steel-950/90 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-ambercore text-steel-950 font-black flex items-center justify-center text-sm">
              A1
            </div>
            <div>
              <h1 className="text-sm font-bold leading-tight">A1Ops — OneApp AI Assistant</h1>
              <p className="text-[11px] text-slate-500">Multi-Tenant SaaS • PWA + Controlled APK</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveConsole("dev_admin")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                activeConsole === "dev_admin"
                  ? "bg-ambercore text-steel-950"
                  : "bg-slate-100 dark:bg-steel-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Developer Super Admin
            </button>
            <button
              onClick={() => setActiveConsole("company_admin")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                activeConsole === "company_admin"
                  ? "bg-ambercore text-steel-950"
                  : "bg-slate-100 dark:bg-steel-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Company Admin
            </button>
            <button
              onClick={() => setActiveConsole("mobile_pwa")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                activeConsole === "mobile_pwa"
                  ? "bg-ambercore text-steel-950"
                  : "bg-slate-100 dark:bg-steel-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile PWA / APK
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-steel-700"
            >
              {darkMode ? <Sun className="w-4 h-4 text-ambercore" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {activeConsole === "dev_admin" && (
          <DevSuperAdmin tenants={tenants} setTenants={setTenants} releases={INITIAL_APK_RELEASES} />
        )}
        {activeConsole === "company_admin" && <CompanyAdmin />}
        {activeConsole === "mobile_pwa" && <MobilePwaPreview />}
      </main>
    </div>
  );
}
