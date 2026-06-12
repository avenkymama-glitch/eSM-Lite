import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";
import { ChevronDown, ChevronUp, Search, Save, X, FilePlus2, Layers } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 h-6 bg-[#dfe7f2] border border-[#7da3c9] text-[11.5px] mono text-slate-800 rounded-sm">
      {label}
      <button onClick={onRemove} className="text-slate-500 hover:text-red-600" data-testid={`chip-remove-${label}`}>
        <X className="size-3" />
      </button>
    </span>
  );
}

export default function StudiesActivitiesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [operators, setOperators] = useState([]);
  const [newOpen, setNewOpen] = useState(false);
  const [active, setActive] = useState(null);
  const [activities, setActivities] = useState([]);

  const [keyword, setKeyword] = useState("");
  const [years, setYears] = useState(["2026", "2025"]);
  const [status, setStatus] = useState("");
  const [director, setDirector] = useState("");
  const [monitor, setMonitor] = useState("");
  const [searchOpen, setSearchOpen] = useState(true);
  const [otherOpen, setOtherOpen] = useState(false);

  const doSearch = () => {
    setLoading(true);
    api.get("/studies/list", { params: { page_size: 500, q: keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (years.length) items = items.filter((r) => years.includes(String(r.year)));
      if (status) items = items.filter((r) => r.status === status);
      if (director) items = items.filter((r) => r.director === director);
      setRows(items);
      setLoading(false);
    });
  };

  useEffect(() => {
    doSearch();
    api.get("/clients/list", { params: { page_size: 500 } }).then(({ data }) => setClients(data.items || []));
    api.get("/operators/list").then(({ data }) => setOperators(data.items || []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "studies.new" || e.detail.key === "studies.new.template" || e.detail.key === "studies.new.existing") setNewOpen(true);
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

  const reset = () => {
    setKeyword(""); setYears([]); setStatus(""); setDirector(""); setMonitor("");
    setTimeout(doSearch, 0);
  };

  const columns = [
    { key: "_check", label: "", width: 30, render: () => <input type="checkbox" /> },
    { key: "study_code", label: "Study Code", mono: true, width: 130 },
    { key: "client_name", label: "Master Sponsor", width: 180 },
    { key: "name", label: "Study Name", width: 180, render: (r) => r.title?.split(" ").slice(0, 3).join(" ") },
    { key: "title", label: "Study Title", width: 220 },
    { key: "client_long_ref", label: "Client Long Reference", width: 160, render: (r) => r.client_code },
    { key: "sponsor_study_code", label: "Sponsor Study Code", mono: true, width: 150, render: (r) => r.sponsor_study_code || "—" },
    { key: "lead_sub_business_unit", label: "Lead Sub-Business Unit", width: 170, render: (r) => r.lead_sub_business_unit || "—" },
    { key: "test_facility", label: "Test Facility", width: 130, render: (r) => r.test_facility || "—" },
    { key: "study_zone", label: "Study Zone", width: 110, render: (r) => r.study_zone || "—" },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="studies-activities-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Browsing Studies</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <div className="border border-[#c8c0a8] bg-white">
          <button
            onClick={() => setSearchOpen(!searchOpen)}
            className="w-full flex items-center justify-between px-3 h-7 bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800"
            data-testid="search-panel-toggle"
          >
            <span>Search Options</span>
            {searchOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
          {searchOpen && (
            <div className="p-4 space-y-3">
              {/* Keyword row */}
              <div className="grid grid-cols-[100px_1fr_auto_auto] gap-3 items-center">
                <label className="text-[12px] text-slate-700">Keyword</label>
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  className="h-7 px-2 border border-[#c8c0a8] text-[12.5px] mono focus:outline-none focus:border-[#4a7cb8]"
                  data-testid="search-keyword"
                />
                <button onClick={doSearch} className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]" data-testid="search-go">
                  <Search className="size-3.5" /> Search
                </button>
                <button className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]" data-testid="search-save">
                  <Save className="size-3.5" /> Save Search
                </button>
              </div>
              {/* Study Year + Study Director row */}
              <div className="grid grid-cols-[100px_1fr_100px_1fr_auto] gap-3 items-center">
                <label className="text-[12px] text-slate-700">Study Year</label>
                <div className="flex items-center gap-1 px-2 h-7 border border-[#c8c0a8] bg-white">
                  <span className="text-[11px] text-slate-400 italic mr-1">New</span>
                  {years.map((y) => (
                    <Chip key={y} label={`S${y.slice(-2)} (${y})`} onRemove={() => setYears(years.filter((x) => x !== y))} />
                  ))}
                  <input
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.target.value) {
                        setYears([...years, e.target.value]);
                        e.target.value = "";
                      }
                    }}
                    placeholder=""
                    className="flex-1 text-[12px] focus:outline-none"
                  />
                  <span className="text-slate-400 text-xs">▾</span>
                </div>
                <label className="text-[12px] text-slate-700">Study Director</label>
                <select value={director} onChange={(e) => setDirector(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]" data-testid="search-director">
                  <option value="">(Any)</option>
                  {operators.map((o) => <option key={o.operator_code} value={o.operator_code}>{o.operator_code} — {o.name}</option>)}
                </select>
                <button onClick={reset} className="px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]" data-testid="search-reset">Reset</button>
              </div>
              {/* Status + Study Monitor row */}
              <div className="grid grid-cols-[100px_1fr_100px_1fr_auto] gap-3 items-center">
                <label className="text-[12px] text-slate-700">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]" data-testid="search-status">
                  <option value="">(Any)</option>
                  {["Active", "Draft", "On Hold", "Completed", "Archived"].map((s) => <option key={s}>{s}</option>)}
                </select>
                <label className="text-[12px] text-slate-700">Study Monitor</label>
                <select value={monitor} onChange={(e) => setMonitor(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]" data-testid="search-monitor">
                  <option value="">(Any)</option>
                  {operators.map((o) => <option key={o.operator_code} value={o.operator_code}>{o.operator_code} — {o.name}</option>)}
                </select>
                <button className="text-[12px] text-[#1565c0] hover:underline">Advanced Search ▾</button>
              </div>
              {/* Other Criteria */}
              <button
                onClick={() => setOtherOpen(!otherOpen)}
                className="w-full flex items-center justify-between px-3 h-7 bg-[#dfe7f2] border border-[#c8c0a8] text-[12px] font-semibold text-slate-800"
                data-testid="other-criteria-toggle"
              >
                <span>Other Criteria</span>
                {otherOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
              </button>
              {otherOpen && (
                <div className="grid grid-cols-3 gap-3 text-[12px] text-slate-600">
                  <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                    <label>Client</label>
                    <select className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]">
                      <option value="">(Any)</option>
                      {clients.map((c) => <option key={c.client_code} value={c.client_code}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-[120px_1fr] items-center gap-2">
                    <label>Study Type</label>
                    <select className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]">
                      <option value="">(Any)</option>
                      {["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"].map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Grid toolbar */}
        <div className="flex items-center justify-end gap-2">
          <button className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="grid-export">
            <FilePlus2 className="size-3.5 text-[#43a047]" /> Export
          </button>
          <button className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="grid-layouts">
            <Layers className="size-3.5 text-[#1565c0]" /> Layouts ▾
          </button>
          <button className="ribbon-btn-sm border border-[#c8c0a8] bg-[#fff0c4] px-3" data-testid="grid-additional-fields">
            Additional Fields
          </button>
        </div>

        <EsmGrid testid="studies-grid" columns={columns} rows={rows} loading={loading} onRowClick={openStudy} />
      </div>

      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New Study"
        collection="studies"
        fields={[
          { key: "study_code", label: "Study Code", required: true, placeholder: "S2026-3001" },
          { key: "title", label: "Study Title", required: true },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "client_name", label: "Master Sponsor" },
          { key: "study_type", label: "Type", type: "select", options: ["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"] },
          { key: "status", label: "Status", type: "select", options: ["Draft", "Active", "On Hold", "Completed", "Archived"] },
          { key: "year", label: "Year", type: "number" },
          { key: "start_date", label: "Start Date", type: "date" },
          { key: "end_date", label: "End Date", type: "date" },
          { key: "lead_sub_business_unit", label: "Lead Sub-Business Unit" },
          { key: "test_facility", label: "Test Facility" },
          { key: "study_zone", label: "Study Zone" },
          { key: "director", label: "Director", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: `${o.operator_code} — ${o.name}` })) },
        ]}
        onSaved={() => doSearch()}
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
                        <td className="mono">{a.activity_code}</td><td>{a.name}</td><td>{a.status}</td><td className="mono">{a.workload_h}h</td>
                      </tr>
                    ))}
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
