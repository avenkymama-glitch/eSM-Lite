import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import {
  FlaskConical,
  Banknote,
  TestTube,
  Beaker,
  AlertTriangle,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { useNavigate } from "react-router-dom";

function KpiCard({ icon: Icon, label, value, tone, testid, onClick }) {
  return (
    <Card
      onClick={onClick}
      className="p-4 cursor-pointer hover:border-[#0056B3] hover:shadow-sm transition-all rounded-sm"
      data-testid={testid}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-slate-500">{label}</div>
          <div className="text-2xl font-semibold mt-1 mono">{value}</div>
        </div>
        <div className={`size-9 grid place-items-center rounded-sm ${tone}`}>
          <Icon className="size-5" />
        </div>
      </div>
    </Card>
  );
}

export default function HomePage() {
  const { session, openTab } = useSession();
  const navigate = useNavigate();
  const [kpis, setKpis] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    api.get("/dashboard/kpis").then(({ data }) => setKpis(data));
    api.get("/audit-trail/recent", { params: { limit: 12 } }).then(({ data }) =>
      setRecent(data.items || [])
    );
  }, []);

  const open = (k, l) => {
    openTab(k, l);
    navigate(`/shell/${k}`);
  };

  return (
    <div className="h-full overflow-auto p-6 bg-slate-50" data-testid="home-page">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <div className="text-xs text-slate-500 mono uppercase tracking-wider">Workspace</div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back, {session?.operator?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-sm text-slate-500">
            Connected to <span className="mono">{session?.db_name}</span> as{" "}
            <span className="mono">{session?.operator?.code}</span> · {session?.business_unit?.name}
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <KpiCard
            icon={FlaskConical}
            label="Active Studies"
            value={kpis?.active_studies ?? "—"}
            tone="bg-blue-100 text-[#0056B3]"
            testid="kpi-active-studies"
            onClick={() => open("studies-activities", "Studies & Activities")}
          />
          <KpiCard
            icon={Receipt}
            label="Pending Invoices"
            value={kpis?.pending_invoices ?? "—"}
            tone="bg-amber-100 text-amber-700"
            testid="kpi-pending-invoices"
            onClick={() => open("finance", "Finance")}
          />
          <KpiCard
            icon={TestTube}
            label="Samples"
            value={kpis?.registered_samples ?? "—"}
            tone="bg-emerald-100 text-emerald-700"
            testid="kpi-samples"
            onClick={() => open("specimen-management", "Specimen Management")}
          />
          <KpiCard
            icon={Beaker}
            label="Materials"
            value={kpis?.materials_in_stock ?? "—"}
            tone="bg-violet-100 text-violet-700"
            testid="kpi-materials"
            onClick={() => open("materials", "Materials")}
          />
          <KpiCard
            icon={AlertTriangle}
            label="Open Deviations"
            value={kpis?.open_deviations ?? "—"}
            tone="bg-red-100 text-red-700"
            testid="kpi-deviations"
            onClick={() => open("studies-activities", "Studies & Activities")}
          />
          <KpiCard
            icon={TrendingUp}
            label="Contracts (€)"
            value={kpis ? `€${(kpis.total_contract_value / 1000).toFixed(0)}k` : "—"}
            tone="bg-slate-100 text-slate-700"
            testid="kpi-contracts"
            onClick={() => open("finance", "Finance")}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2 p-4 rounded-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold">Recent Activities</div>
              <span className="text-xs text-slate-500 mono">{recent.length} entries</span>
            </div>
            <div className="space-y-1 text-xs">
              {recent.map((r) => (
                <div key={r.id} className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 mono text-[10px] bg-slate-100 rounded-sm">{r.action}</span>
                    <span className="text-slate-700">{r.module}</span>
                    <span className="text-slate-400 truncate max-w-md">{r.details}</span>
                  </div>
                  <span className="text-slate-500 mono text-[10px]">
                    {new Date(r.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
              {recent.length === 0 && <div className="text-slate-500 italic">No recent activity.</div>}
            </div>
          </Card>

          <Card className="p-4 rounded-sm">
            <div className="text-sm font-semibold mb-3">System Status</div>
            <div className="space-y-2 text-xs">
              {[
                ["API Gateway", "Operational", "emerald"],
                ["Database", "Online", "emerald"],
                ["Audit Service", "Operational", "emerald"],
                ["File Storage", "Operational", "emerald"],
                ["LIMS Sync (Axapta)", "Degraded", "amber"],
              ].map(([s, st, tone]) => (
                <div key={s} className="flex items-center justify-between border-b border-slate-100 py-1.5">
                  <span>{s}</span>
                  <span className={`text-${tone}-600 mono flex items-center gap-1`}>
                    <span className={`inline-block size-1.5 rounded-full bg-${tone}-500`} />
                    {st}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
