import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Card } from "../components/ui/card";
import { TrendingUp, FlaskConical, Receipt, Banknote } from "lucide-react";

export default function DashboardPage() {
  const [kpis, setKpis] = useState({});
  useEffect(() => {
    api.get("/dashboard/kpis").then(({ data }) => setKpis(data));
  }, []);
  return (
    <div className="h-full overflow-auto p-6 bg-slate-50" data-testid="dashboard-page">
      <h2 className="text-xl font-semibold tracking-tight mb-1">KPI Dashboard</h2>
      <p className="text-sm text-slate-500 mb-6">Real-time operational metrics across all business units.</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ["Active Studies", kpis.active_studies, FlaskConical, "bg-blue-100 text-[#0056B3]"],
          ["Pending Invoices", kpis.pending_invoices, Receipt, "bg-amber-100 text-amber-700"],
          ["Open Deviations", kpis.open_deviations, TrendingUp, "bg-red-100 text-red-700"],
          ["Contract Value (€)", kpis.total_contract_value?.toLocaleString(), Banknote, "bg-emerald-100 text-emerald-700"],
        ].map(([label, val, Icon, tone]) => (
          <Card key={label} className="p-4 rounded-sm">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
                <div className="text-2xl font-semibold mono mt-1">{val ?? "—"}</div>
              </div>
              <div className={`size-9 rounded-sm grid place-items-center ${tone}`}><Icon className="size-5" /></div>
            </div>
          </Card>
        ))}
      </div>
      <Card className="mt-6 p-4 rounded-sm">
        <div className="text-sm font-semibold mb-3">Studies by Status</div>
        <div className="space-y-2">
          {["Active", "Draft", "On Hold", "Completed"].map((s, i) => {
            const w = [70, 45, 25, 60][i];
            return (
              <div key={s} className="flex items-center gap-3 text-xs">
                <div className="w-24 text-slate-600">{s}</div>
                <div className="flex-1 h-3 bg-slate-100 rounded-sm overflow-hidden">
                  <div className="h-full bg-[#0056B3]" style={{ width: `${w}%` }} />
                </div>
                <div className="w-10 text-right mono">{w}%</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
