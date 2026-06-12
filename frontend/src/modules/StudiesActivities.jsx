import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";

export default function StudiesActivitiesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [operators, setOperators] = useState([]);
  const [newOpen, setNewOpen] = useState(false);
  const [active, setActive] = useState(null);
  const [activities, setActivities] = useState([]);

  const refresh = (f = {}) => {
    setLoading(true);
    api.get("/studies/list", { params: { page_size: 500, q: f.keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (f.client) items = items.filter((r) => r.client_code === f.client);
      if (f.status) items = items.filter((r) => r.status === f.status);
      if (f.study_type) items = items.filter((r) => r.study_type === f.study_type);
      if (f.year) items = items.filter((r) => String(r.year) === String(f.year));
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(() => {
    refresh();
    api.get("/clients/list", { params: { page_size: 500 } }).then(({ data }) => setClients(data.items || []));
    api.get("/operators/list").then(({ data }) => setOperators(data.items || []));
  }, []);

  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "studies.new") setNewOpen(true);
      if (e.detail.key === "studies.search") refresh();
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const openStudy = (r) => {
    setActive(r);
    api.post("/recent-items/track", { collection: "studies", id: r.id });
    api.get("/activities/list", { params: { page_size: 500 } }).then(({ data }) =>
      setActivities((data.items || []).filter((a) => a.study_code === r.study_code))
    );
  };

  const columns = [
    { key: "study_code", label: "Study Code", mono: true, width: 130 },
    { key: "title", label: "Title", width: 240 },
    { key: "client_name", label: "Client", width: 180 },
    { key: "study_type", label: "Type", width: 110 },
    { key: "status", label: "Status", width: 100 },
    { key: "start_date", label: "Start", mono: true, width: 110 },
    { key: "end_date", label: "End", mono: true, width: 110 },
    { key: "director", label: "Director", mono: true, width: 90 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="studies-activities-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search Studies</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample="Example: S2026-2001"
          fields={[
            { key: "client", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
            { key: "status", label: "Status", type: "select", options: ["Active", "Draft", "On Hold", "Completed", "Archived"] },
            { key: "study_type", label: "Type", type: "select", options: ["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"] },
            { key: "year", label: "Year" },
          ]}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid="studies-grid" columns={columns} rows={rows} loading={loading} onRowClick={openStudy} />
      </div>

      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New Study"
        collection="studies"
        fields={[
          { key: "study_code", label: "Study Code", required: true, placeholder: "S2026-3001" },
          { key: "title", label: "Title", required: true },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "client_name", label: "Client Name" },
          { key: "study_type", label: "Type", type: "select", options: ["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"] },
          { key: "status", label: "Status", type: "select", options: ["Draft", "Active", "On Hold", "Completed", "Archived"] },
          { key: "year", label: "Year", type: "number" },
          { key: "start_date", label: "Start Date", type: "date" },
          { key: "end_date", label: "End Date", type: "date" },
          { key: "director", label: "Director", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: `${o.operator_code} — ${o.name}` })) },
        ]}
        onSaved={() => refresh()}
      />

      <Sheet open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <SheetContent className="w-[640px] sm:max-w-[640px]" data-testid="study-detail-sheet">
          <SheetHeader>
            <SheetTitle><span className="mono text-[#1565c0]">{active?.study_code}</span> — {active?.title}</SheetTitle>
          </SheetHeader>
          {active && (
            <Tabs defaultValue="header" className="mt-4">
              <TabsList className="grid grid-cols-4">
                <TabsTrigger value="header">Header</TabsTrigger>
                <TabsTrigger value="activities">Activities</TabsTrigger>
                <TabsTrigger value="deviations">Deviations</TabsTrigger>
                <TabsTrigger value="audits">Audits</TabsTrigger>
              </TabsList>
              <TabsContent value="header" className="mt-4 text-xs space-y-1">
                {Object.entries(active).filter(([k]) => !["_id","is_deleted","row_version"].includes(k)).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 border-b border-[#eee8d4] py-1">
                    <div className="text-slate-500 uppercase text-[10px] tracking-wider">{k}</div>
                    <div className="col-span-2 mono">{String(v)}</div>
                  </div>
                ))}
              </TabsContent>
              <TabsContent value="activities">
                <table className="grid-table mt-2">
                  <thead><tr><th>Activity</th><th>Name</th><th>Status</th><th>Hours</th></tr></thead>
                  <tbody>
                    {activities.map((a) => (
                      <tr key={a.id}>
                        <td className="mono">{a.activity_code}</td>
                        <td>{a.name}</td>
                        <td>{a.status}</td>
                        <td className="mono">{a.workload_h}h</td>
                      </tr>
                    ))}
                    {activities.length === 0 && <tr><td colSpan={4} className="text-center text-slate-500 py-4">No activities.</td></tr>}
                  </tbody>
                </table>
              </TabsContent>
              <TabsContent value="deviations" className="text-[12px] text-slate-500 mt-4 italic">No deviations linked.</TabsContent>
              <TabsContent value="audits" className="text-[12px] text-slate-500 mt-4 italic">See Audit Trail module for full history.</TabsContent>
            </Tabs>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
