import React, { useState } from "react";
import { Calendar, List, Users, FileText, CheckCircle2, Sparkles, QrCode } from "lucide-react";

export const CompanyAdmin: React.FC = () => {
  const [opsView, setOpsView] = useState<"calendar" | "list" | "staff">("calendar");
  const [nilFiling, setNilFiling] = useState(false);
  const [posApproved, setPosApproved] = useState(false);

  return (
    <div className="space-y-6">
      {/* Top Bar: Operations Views + Upgrade to Custom Build */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-steel-700 p-1 bg-white dark:bg-steel-900">
          {[
            { id: "calendar", label: "Calendar View", icon: Calendar },
            { id: "list", label: "List View", icon: List },
            { id: "staff", label: "Staff View", icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setOpsView(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${
                  opsView === tab.id
                    ? "bg-ambercore text-steel-950 font-semibold"
                    : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>

        <button className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-ambercore/50 text-ambercore text-xs font-semibold hover:bg-ambercore/10">
          <Sparkles className="w-3.5 h-3.5" /> Request Custom Software Build
        </button>
      </div>

      {/* Dispatch & POS Gate Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900 space-y-3">
          <h3 className="font-semibold text-sm">
            Operations Dispatch ({opsView.toUpperCase()}) • Mandatory GPS Active
          </h3>
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-steel-800 flex items-center justify-between">
              <div>
                <p className="font-semibold">Job #JCB-4820 • Hydraulic Seal Repair</p>
                <p className="text-slate-500">14.2 km • 24 min ETA • Tech: Field Worker 1</p>
              </div>
              <span className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-400 font-medium">
                GPS LOCKED
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-steel-800 flex items-center justify-between">
              <div>
                <p className="font-semibold">Job #DEL-8841 • Bucket Teeth Delivery</p>
                <p className="text-slate-500">8.5 km • 16 min ETA • Driver 1</p>
              </div>
              <span className="px-2 py-1 rounded bg-ambercore/15 text-ambercore font-medium">
                IN TRANSIT
              </span>
            </div>
          </div>
        </div>

        {/* Repair-to-POS Approval Gate */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900 space-y-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <QrCode className="w-4 h-4 text-ambercore" /> Repair-to-POS Payment Approval & Stock Deduction
          </h3>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-steel-800 text-xs space-y-1">
            <p className="font-semibold">Ticket #JCB-4820 (2 QR-Scanned Parts Reserved)</p>
            <p className="text-slate-500">Subtotal: ₹10,600 • CGST (9%) + SGST (9%): ₹1,908</p>
            <p className="font-bold text-sm pt-1">Total Payable: ₹12,508.00</p>
          </div>
          <button
            onClick={() => setPosApproved(true)}
            disabled={posApproved}
            className={`w-full py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 ${
              posApproved
                ? "bg-emerald-500/20 text-emerald-400"
                : "bg-emerald-500 text-steel-950 hover:brightness-110"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {posApproved
              ? "Payment Approved & Stock Deducted from Branch 1"
              : "Branch Lead: Approve Payment & Deduct Stock"}
          </button>
        </div>
      </div>

      {/* Finance, GST & Zero/Nil Filing */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-steel-700 bg-white dark:bg-steel-900 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" /> Monthly GST & Zero / Nil Filing Engine
          </h3>
          <p className="text-xs text-slate-500">
            {nilFiling
              ? "Nil Return Mode Active: Auto-generates ₹0 GSTR-1 & GSTR-3B for zero-sales months or project-based contractors."
              : "Standard GST Mode: Consolidates multi-branch CGST/SGST/IGST and syncs deadlines with Accountant & Calendar."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setNilFiling(!nilFiling)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border ${
              nilFiling
                ? "bg-ambercore text-steel-950 border-ambercore"
                : "border-slate-300 dark:border-steel-700"
            }`}
          >
            {nilFiling ? "Zero / Nil Filing: ON" : "Toggle Zero / Nil Filing"}
          </button>
          <button className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-steel-800 text-white text-xs font-medium">
            Send Packet to Accountant
          </button>
        </div>
      </div>
    </div>
  );
};
