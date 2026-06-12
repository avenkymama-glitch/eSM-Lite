import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";
import { Card } from "../components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "../components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";

const STATUS_TONE = {
  Active: "bg-emerald-100 text-emerald-800 border-emerald-300",
  Draft: "bg-slate-100 text-slate-700 border-slate-300",
  "On Hold": "bg-amber-100 text-amber-800 border-amber-300",
  Completed: "bg-blue-100 text-blue-800 border-blue-300",
  Archived: "bg-slate-200 text-slate-600 border-slate-300",
};

function StatusPill({ value }) {
  const cls = STATUS_TONE[value] || "bg-slate-100 text-slate-700 border-slate-300";
  return <span className={`px-1.5 py-0.5 text-[10px] border rounded-sm mono ${cls}`}>{value}</span>;
}

export default function StudiesActivitiesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    setLoading(true);
    api.get("/studies/list", { params: { page_size: 200 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!active) return;
    api.get("/activities/list", { params: { page_size: 200, q: active.study_code } }).then(({ data }) =>
      setActivities((data.items || []).filter((a) => a.study_code === active.study_code))
    );
  }, [active]);

  const columns = [
    { key: "study_code", label: "Study Code", mono: true, width: 140 },
    { key: "title", label: "Title", width: 280 },
    { key: "client_name", label: "Client", width: 180 },
    { key: "study_type", label: "Type", width: 110 },
    { key: "status", label: "Status", render: (r) => <StatusPill value={r.status} />, width: 100 },
    { key: "start_date", label: "Start", mono: true, width: 110 },
    { key: "end_date", label: "End", mono: true, width: 110 },
    { key: "director", label: "Director", mono: true, width: 90 },
  ];

  return (
    <div className="h-full flex flex-col" data-testid="studies-activities-page">
      <SmartGrid
        testid="studies-grid"
        columns={columns}
        rows={rows}
        loading={loading}
        onRowClick={setActive}
        facets={[
          { key: "status", label: "Status" },
          { key: "study_type", label: "Type" },
          { key: "client_name", label: "Client" },
        ]}
      />
      <Sheet open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <SheetContent className="w-[640px] sm:max-w-[640px]" data-testid="study-detail-sheet">
          <SheetHeader>
            <SheetTitle className="text-lg">
              <span className="mono text-[#0056B3]">{active?.study_code}</span> — {active?.title}
            </SheetTitle>
          </SheetHeader>
          {active && (
            <Tabs defaultValue="header" className="mt-4">
              <TabsList className="grid grid-cols-4">
                <TabsTrigger value="header">Header</TabsTrigger>
                <TabsTrigger value="activities">Activities</TabsTrigger>
                <TabsTrigger value="deviations">Deviations</TabsTrigger>
                <TabsTrigger value="audits">Audits</TabsTrigger>
              </TabsList>
              <TabsContent value="header" className="mt-4">
                <Card className="p-4 text-xs space-y-2 rounded-sm">
                  {[
                    ["Study Code", active.study_code],
                    ["Title", active.title],
                    ["Client", `${active.client_name} (${active.client_code})`],
                    ["Type", active.study_type],
                    ["Status", <StatusPill value={active.status} />],
                    ["Year", active.year],
                    ["Period", `${active.start_date} → ${active.end_date}`],
                    ["Director", active.director],
                  ].map(([k, v]) => (
                    <div key={k} className="grid grid-cols-3 gap-2 border-b border-slate-100 py-1">
                      <div className="text-slate-500 uppercase tracking-wider text-[10px]">{k}</div>
                      <div className="col-span-2 mono">{v}</div>
                    </div>
                  ))}
                </Card>
              </TabsContent>
              <TabsContent value="activities" className="mt-4">
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>Activity</th>
                      <th>Name</th>
                      <th>Status</th>
                      <th>Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities.map((a) => (
                      <tr key={a.id}>
                        <td className="mono">{a.activity_code}</td>
                        <td>{a.name}</td>
                        <td>
                          <StatusPill value={a.status} />
                        </td>
                        <td className="mono">{a.workload_h}h</td>
                      </tr>
                    ))}
                    {activities.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-slate-500 py-4">
                          No activities.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </TabsContent>
              <TabsContent value="deviations" className="mt-4">
                <div className="text-xs text-slate-500 italic">No deviations linked to this study.</div>
              </TabsContent>
              <TabsContent value="audits" className="mt-4">
                <div className="text-xs text-slate-500 italic">Audit entries appear in the Audit Trail module.</div>
              </TabsContent>
            </Tabs>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
