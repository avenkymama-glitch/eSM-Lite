import React, { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";
import ActivityTree from "../components/ActivityTree";
import StudyDetailsPanel from "../components/StudyDetailsPanel";
import { useRibbonAction } from "../lib/useRibbonAction";
import { ChevronDown, ChevronUp, Search, Save, X, FilePlus2, Layers, ArrowLeft, GanttChart, Tractor, ListTree } from "lucide-react";
import { toast } from "sonner";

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

const VIEW_LIST = "list";
const VIEW_TREE = "activity-tree";
const VIEW_TREELIST = "activity-treelist";
const VIEW_TIMELINE = "activity-timeline";
const VIEW_ACT_LIST = "activity-list";
const VIEW_FIELD = "field-trial";

export default function StudiesActivitiesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [operators, setOperators] = useState([]);
  const [newOpen, setNewOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [view, setView] = useState(VIEW_LIST);
  const [details, setDetails] = useState([]); // [{study, activities, ...}]
  const [detailsLoading, setDetailsLoading] = useState(false);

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

  const loadDetailsForSelection = async () => {
    if (selectedIds.size === 0) {
      toast.error("Please select at least one study row (use the checkboxes) before opening this view.");
      return false;
    }
    setDetailsLoading(true);
    const ids = Array.from(selectedIds);
    try {
      const out = await Promise.all(ids.map((id) => api.get(`/studies/${id}/detail`).then((r) => r.data)));
      setDetails(out);
      return true;
    } catch (e) {
      toast.error(`Failed to load study details: ${e?.response?.data?.detail || e.message}`);
      return false;
    } finally {
      setDetailsLoading(false);
    }
  };

  useRibbonAction(async (key) => {
    if (!key) return;
    if (key === "studies.new" || key === "studies.new.template" || key === "studies.new.existing") {
      setNewOpen(true);
      return;
    }
    if (key === "studies.view.list") {
      setView(VIEW_LIST);
      return;
    }
    if (
      key === "studies.view.activity-tree" ||
      key === "studies.view.activity-treelist" ||
      key === "studies.view.activity-timeline" ||
      key === "studies.view.activity-list" ||
      key === "studies.view.field-trial"
    ) {
      const ok = await loadDetailsForSelection();
      if (!ok) return;
      const map = {
        "studies.view.activity-tree": VIEW_TREE,
        "studies.view.activity-treelist": VIEW_TREELIST,
        "studies.view.activity-timeline": VIEW_TIMELINE,
        "studies.view.activity-list": VIEW_ACT_LIST,
        "studies.view.field-trial": VIEW_FIELD,
      };
      setView(map[key]);
      return;
    }
    if (key === "studies.clone") {
      if (selectedIds.size !== 1) {
        toast.error("Select exactly one study to clone.");
        return;
      }
      const id = Array.from(selectedIds)[0];
      const src = rows.find((r) => r.id === id);
      if (!src) return;
      const body = { ...src, study_code: `${src.study_code}-COPY`, title: `${src.title} (Copy)`, status: "Draft" };
      delete body.id;
      await api.post("/studies/create", body);
      toast.success(`Cloned ${src.study_code} → ${body.study_code}`);
      doSearch();
      return;
    }
    if (key === "studies.cancel") {
      if (selectedIds.size === 0) {
        toast.error("Select at least one study to cancel.");
        return;
      }
      for (const id of selectedIds) {
        await api.delete(`/studies/${id}`);
      }
      toast.success(`Cancelled ${selectedIds.size} study(ies).`);
      setSelectedIds(new Set());
      doSearch();
      return;
    }
    if (key === "studies.validate") {
      if (selectedIds.size === 0) { toast.error("Select rows to validate."); return; }
      for (const id of selectedIds) {
        const src = rows.find((r) => r.id === id);
        if (src) await api.put(`/studies/${id}`, { ...src, status: "Active" });
      }
      toast.success("Selected studies validated.");
      doSearch();
      return;
    }
    if (key === "studies.global-master" || key === "finance.quote.search" || key === "studies.recalc") {
      doSearch();
      toast.info("Refreshed list from database.");
      return;
    }
    if (key === "studies.pi-export" || key === "studies.sd-export") {
      exportCsv();
      return;
    }
  });

  const exportCsv = () => {
    const visible = rows;
    if (!visible.length) { toast.error("Nothing to export."); return; }
    const cols = ["study_code", "title", "client_name", "study_type", "status", "year", "test_facility", "study_zone", "director", "estimated_hours"];
    const csv = [cols.join(",")].concat(
      visible.map((r) => cols.map((c) => JSON.stringify(r[c] ?? "")).join(","))
    ).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `studies-${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${visible.length} studies.`);
  };

  const reset = () => {
    setKeyword("");
    setYears([]);
    setStatus("");
    setDirector("");
    setMonitor("");
    setTimeout(doSearch, 0);
  };

  const columns = useMemo(() => [
    { key: "study_code", label: "Study Code", mono: true, width: 130 },
    { key: "client_name", label: "Master Sponsor", width: 180 },
    { key: "title", label: "Study Title", width: 260 },
    { key: "client_long_ref", label: "Client Long Reference", width: 170, mono: true },
    { key: "sponsor_study_code", label: "Sponsor Study Code", mono: true, width: 150 },
    { key: "lead_sub_business_unit", label: "Lead Sub-Business Unit", width: 170 },
    { key: "test_facility", label: "Test Facility", mono: true, width: 130 },
    { key: "study_zone", label: "Study Zone", width: 110 },
    { key: "status", label: "Status", width: 100 },
    { key: "year", label: "Year", mono: true, width: 60 },
  ], []);

  const renderDetailsHeader = (title) => (
    <div className="flex items-center gap-2 mb-3">
      <button onClick={() => setView(VIEW_LIST)} className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="btn-back-to-list">
        <ArrowLeft className="size-3.5 text-[#c89b3c]" /> Back to list
      </button>
      <h2 className="text-[15px] font-semibold text-slate-800">{title}</h2>
      <span className="ml-auto mono text-[11px] text-slate-500" data-testid="details-count">
        {details.length} study(ies)
      </span>
    </div>
  );

  const renderTimeline = (d) => {
    const acts = d.activities || [];
    if (!acts.length) return <div className="p-6 text-center italic text-slate-500">No activities to plot.</div>;
    // Min/max dates
    const dates = acts.flatMap((a) => [a.start_date, a.end_date]).filter(Boolean).sort();
    const minD = new Date(dates[0]);
    const maxD = new Date(dates[dates.length - 1]);
    const totalMs = Math.max(1, maxD - minD);
    return (
      <div className="border border-[#c8c0a8] bg-white" data-testid={`timeline-${d.study.study_code}`}>
        <div className="px-3 h-7 flex items-center bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800">
          <GanttChart className="size-3.5 text-[#4a7cb8] mr-2" />
          <span className="mono text-[#1565c0]">{d.study.study_code}</span>
          <span className="mx-2 text-slate-400">—</span>
          <span>{d.study.title}</span>
        </div>
        <div className="px-3 py-2 text-[11px] text-slate-500 flex justify-between border-b border-[#eee8d4]">
          <span>{minD.toISOString().slice(0, 10)}</span>
          <span>{maxD.toISOString().slice(0, 10)}</span>
        </div>
        <div className="p-3 space-y-1">
          {acts.map((a) => {
            const start = ((new Date(a.start_date) - minD) / totalMs) * 100;
            const span = ((new Date(a.end_date) - new Date(a.start_date)) / totalMs) * 100;
            const color = a.level === 0 ? "#1565c0" : "#4a7cb8";
            return (
              <div key={a.id} className="flex items-center gap-2 text-[11.5px]" data-testid={`timeline-row-${a.activity_code}`}>
                <div className="w-44 mono text-slate-700 truncate" title={a.activity_code}>
                  {a.level === 1 ? "  " : ""}{a.activity_code}
                </div>
                <div className="flex-1 h-5 bg-[#f3eed8] border border-[#eee8d4] relative">
                  <div
                    className="absolute h-full"
                    style={{ left: `${Math.max(0, start)}%`, width: `${Math.max(2, span)}%`, background: color }}
                    title={`${a.start_date} → ${a.end_date}`}
                  />
                </div>
                <div className="w-12 mono text-right text-slate-600">{a.workload_h}h</div>
                <div className="w-24 truncate text-slate-500">{a.status}</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderActivityListTable = (d) => (
    <div className="border border-[#c8c0a8] bg-white">
      <div className="px-3 h-7 flex items-center bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800">
        <span className="mono text-[#1565c0]">{d.study.study_code}</span>
        <span className="mx-1 text-slate-400">—</span>
        <span>{d.study.title}</span>
      </div>
      <table className="grid-table">
        <thead>
          <tr>
            <th>Activity Code</th><th>Name</th><th>Category</th><th>Trial Type</th>
            <th>Operator</th><th>Status</th><th>Start</th><th>End</th><th>Hours</th><th>Progress</th>
          </tr>
        </thead>
        <tbody>
          {(d.activities || []).map((a) => (
            <tr key={a.id}>
              <td className="mono">{a.activity_code}</td>
              <td>{a.name}</td>
              <td>{a.category}</td>
              <td>{a.trial_type}</td>
              <td>{a.operator_name || a.operator_code}</td>
              <td>{a.status}</td>
              <td className="mono">{a.start_date}</td>
              <td className="mono">{a.end_date}</td>
              <td className="mono">{a.workload_h}</td>
              <td className="mono">{a.progress_pct ?? 0}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderFieldTrial = (d) => {
    const fieldActs = (d.activities || []).filter((a) => a.trial_type === "Field Trial" || a.category === "Field");
    return (
      <div className="border border-[#c8c0a8] bg-white" data-testid={`field-trial-${d.study.study_code}`}>
        <div className="px-3 h-7 flex items-center bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800">
          <Tractor className="size-3.5 text-[#558b2f] mr-2" />
          <span className="mono text-[#1565c0]">{d.study.study_code}</span>
          <span className="mx-1 text-slate-400">—</span>
          <span>Field Trial View · {d.study.title}</span>
        </div>
        <div className="grid grid-cols-3 gap-4 p-3 text-[12px]">
          <div>
            <div className="font-semibold text-slate-700 mb-1">Sites & Countries</div>
            <ul className="space-y-0.5">
              {(d.countries || []).map((c, i) => (
                <li key={i} className="mono text-slate-600">{c.country_iso2}{c.is_primary ? " (primary)" : ""}</li>
              ))}
            </ul>
            <div className="mt-2 text-slate-500">Test Facility: <span className="mono text-slate-700">{d.study.test_facility}</span></div>
            <div className="text-slate-500">Zone: <span className="text-slate-700">{d.study.study_zone}</span></div>
          </div>
          <div>
            <div className="font-semibold text-slate-700 mb-1">Field Activities ({fieldActs.length})</div>
            <ul className="space-y-0.5">
              {fieldActs.map((a) => (
                <li key={a.id} className="text-slate-700">
                  <span className="mono text-[#1565c0]">{a.activity_code}</span> {a.name} · <span className="text-slate-500">{a.status}</span>
                </li>
              ))}
              {fieldActs.length === 0 && <li className="italic text-slate-500">No field activities.</li>}
            </ul>
          </div>
          <div>
            <div className="font-semibold text-slate-700 mb-1">Crop / Trial Metadata</div>
            <div className="text-slate-500">Pattern: <span className="text-slate-700">{d.study.study_pattern}</span></div>
            <div className="text-slate-500">Regulatory: <span className="text-slate-700">{d.study.regulatory_classification}</span></div>
            <div className="text-slate-500">GLN: <span className="text-slate-700">{d.study.gln_compliance}</span></div>
            <div className="text-slate-500">Director: <span className="text-slate-700">{d.study.director_name}</span></div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="studies-activities-page">
      <div className="px-4 pt-4 pb-2 flex items-center">
        <h1 className="text-[20px] font-semibold text-slate-800">
          {view === VIEW_LIST && "Browsing Studies"}
          {view === VIEW_TREE && "Activity Tree"}
          {view === VIEW_TREELIST && "Activity Treelist (with details)"}
          {view === VIEW_TIMELINE && "Activity Timeline (Gantt)"}
          {view === VIEW_ACT_LIST && "Activity List"}
          {view === VIEW_FIELD && "Field Trial View"}
        </h1>
        {view !== VIEW_LIST && (
          <span className="ml-3 text-[12px] text-slate-500">
            {selectedIds.size} selected study(ies)
          </span>
        )}
      </div>

      {view === VIEW_LIST && (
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
                <div className="grid grid-cols-[100px_1fr_auto_auto] gap-3 items-center">
                  <label className="text-[12px] text-slate-700">Keyword</label>
                  <input
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && doSearch()}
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
                <div className="grid grid-cols-[100px_1fr_100px_1fr_auto] gap-3 items-center">
                  <label className="text-[12px] text-slate-700">Study Year</label>
                  <div className="flex items-center gap-1 px-2 h-7 border border-[#c8c0a8] bg-white">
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

          <div className="flex items-center justify-end gap-2">
            <span className="text-[11.5px] text-slate-600 mr-auto pl-2">
              💡 Tip: Select rows with the checkboxes, then click <span className="mono">Activity Tree</span>, <span className="mono">Timeline</span> or <span className="mono">Field Trial View</span> in the ribbon to see details.
            </span>
            <button onClick={exportCsv} className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="grid-export">
              <FilePlus2 className="size-3.5 text-[#43a047]" /> Export
            </button>
            <button className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="grid-layouts">
              <Layers className="size-3.5 text-[#1565c0]" /> Layouts ▾
            </button>
            <button className="ribbon-btn-sm border border-[#c8c0a8] bg-[#fff0c4] px-3" data-testid="grid-additional-fields">
              Additional Fields
            </button>
          </div>

          <EsmGrid
            testid="studies-grid"
            columns={columns}
            rows={rows}
            loading={loading}
            selectable
            selectedIds={selectedIds}
            onSelectChange={setSelectedIds}
          />
        </div>
      )}

      {view !== VIEW_LIST && (
        <div className="px-4 pb-6 space-y-4" data-testid={`details-view-${view}`}>
          {renderDetailsHeader(
            view === VIEW_TREE ? "Activity Tree" :
            view === VIEW_TREELIST ? "Activity Treelist (with study details)" :
            view === VIEW_TIMELINE ? "Activity Timeline (Gantt)" :
            view === VIEW_ACT_LIST ? "Activity List" :
            view === VIEW_FIELD ? "Field Trial View" : ""
          )}
          {detailsLoading ? (
            <div className="text-center py-10 text-slate-500">Loading study details from database…</div>
          ) : details.length === 0 ? (
            <div className="text-center py-10 text-slate-500 italic">No data.</div>
          ) : (
            details.map((d) => (
              <div key={d.study.id} className="space-y-3">
                {view === VIEW_TREE && (
                  <ActivityTree study={d.study} activities={d.activities} />
                )}
                {view === VIEW_TREELIST && (
                  <>
                    <ActivityTree study={d.study} activities={d.activities} />
                    <StudyDetailsPanel detail={d} />
                  </>
                )}
                {view === VIEW_TIMELINE && renderTimeline(d)}
                {view === VIEW_ACT_LIST && renderActivityListTable(d)}
                {view === VIEW_FIELD && (
                  <>
                    {renderFieldTrial(d)}
                    <StudyDetailsPanel detail={d} />
                  </>
                )}
              </div>
            ))
          )}
        </div>
      )}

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
    </div>
  );
}
