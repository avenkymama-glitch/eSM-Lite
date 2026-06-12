import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { ChevronUp, ChevronDown, Search, X } from "lucide-react";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 h-6 bg-[#dfe7f2] border border-[#7da3c9] text-[11.5px] mono text-slate-800">
      {label}
      <button onClick={onRemove} className="text-slate-500 hover:text-red-600">
        <X className="size-3" />
      </button>
    </span>
  );
}

export default function StudyTemplatesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [open, setOpen] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [lsbu, setLsbu] = useState("");
  const [createdBy, setCreatedBy] = useState("");
  const [statuses, setStatuses] = useState(["Approved Template"]);

  const refresh = () => {
    setLoading(true);
    api.get("/study_templates/list", { params: { page_size: 200, q: keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (statuses.length) items = items.filter((r) => statuses.includes(r.status));
      if (lsbu) items = items.filter((r) => r.lead_sub_business_unit === lsbu);
      if (createdBy) items = items.filter((r) => r.created_by === createdBy);
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(refresh, []);
  useEffect(() => {
    const h = (e) => { if (e.detail.key === "st.create") setNewOpen(true); };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = [
    { key: "code", label: "Study Code", mono: true, width: 120 },
    { key: "name", label: "Study Name", width: 180 },
    { key: "study_director", label: "Study Director", mono: true, width: 130, render: (r) => r.study_director || "—" },
    { key: "title", label: "Study Title", width: 200, render: (r) => r.title || r.name },
    { key: "status", label: "Status", width: 140 },
    { key: "lead_sub_business_unit", label: "Lead Sub-Business Unit", width: 170, render: (r) => r.lead_sub_business_unit || "—" },
    { key: "comment", label: "Comment", width: 150, render: (r) => r.comment || "" },
    { key: "description", label: "Description", width: 180, render: (r) => r.description || "" },
    { key: "created_by", label: "Created by", mono: true, width: 110 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="study-templates-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Study Templates</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <div className="border border-[#c8c0a8] bg-white">
          <button
            onClick={() => setOpen(!open)}
            className="w-full flex items-center justify-between px-3 h-7 bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800"
          >
            <span>Search Options</span>
            {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
          {open && (
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-[100px_1fr_140px_1fr_auto] gap-3 items-center">
                <label className="text-[12px]">Keyword:</label>
                <input value={keyword} onChange={(e) => setKeyword(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] text-[12.5px] mono" data-testid="st-keyword" />
                <label className="text-[12px]">Lead Sub-Business Unit:</label>
                <select value={lsbu} onChange={(e) => setLsbu(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]">
                  <option value="">(Any)</option>
                  {["AS-FR Field", "AS-DE Lab", "PHA-UK Pharma"].map((s) => <option key={s}>{s}</option>)}
                </select>
                <button onClick={refresh} className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]" data-testid="st-search">
                  <Search className="size-3.5" /> Search
                </button>
              </div>
              <div className="grid grid-cols-[100px_1fr_140px_1fr_auto] gap-3 items-center">
                <label className="text-[12px]">Status:</label>
                <div className="flex items-center gap-1 px-2 h-7 border border-[#c8c0a8] bg-white">
                  <span className="text-[11px] text-slate-400 italic mr-1">New</span>
                  {statuses.map((s) => <Chip key={s} label={s} onRemove={() => setStatuses(statuses.filter((x) => x !== s))} />)}
                  <span className="text-slate-400 text-xs ml-auto">▾</span>
                </div>
                <label className="text-[12px]">Created by:</label>
                <select value={createdBy} onChange={(e) => setCreatedBy(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]">
                  <option value="">(Any)</option>
                  {["AS01", "MD02", "JM03"].map((s) => <option key={s}>{s}</option>)}
                </select>
                <button onClick={() => { setKeyword(""); setLsbu(""); setCreatedBy(""); setStatuses([]); setTimeout(refresh, 0); }} className="px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]">Reset</button>
              </div>
            </div>
          )}
        </div>
        <EsmGrid testid="st-grid" columns={columns} rows={rows} loading={loading} emptyText="No templates." />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="Create Study Template"
        collection="study_templates"
        fields={[
          { key: "code", label: "Template Code", required: true },
          { key: "name", label: "Study Name", required: true },
          { key: "title", label: "Study Title" },
          { key: "study_director", label: "Study Director" },
          { key: "status", label: "Status", type: "select", options: ["New", "Approved Template", "Draft"] },
          { key: "lead_sub_business_unit", label: "Lead Sub-Business Unit" },
          { key: "comment", label: "Comment" },
          { key: "description", label: "Description", type: "textarea" },
        ]}
        onSaved={refresh}
      />
    </div>
  );
}
