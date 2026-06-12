import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

export default function SpecimenManagementPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [clients, setClients] = useState([]);
  const [studies, setStudies] = useState([]);

  const refresh = (f = {}) => {
    setLoading(true);
    api.get("/samples/list", { params: { page_size: 500, q: f.keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (f.matrix) items = items.filter((r) => r.matrix === f.matrix);
      if (f.status) items = items.filter((r) => r.status === f.status);
      if (f.priority) items = items.filter((r) => r.priority === f.priority);
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(() => {
    refresh();
    api.get("/clients/list", { params: { page_size: 500 } }).then(({ data }) => setClients(data.items || []));
    api.get("/studies/list", { params: { page_size: 500 } }).then(({ data }) => setStudies(data.items || []));
  }, []);
  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "samples.new") setNewOpen(true);
      if (e.detail.key === "samples.search") refresh();
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = [
    { key: "sample_code", label: "Sample Code", mono: true, width: 130 },
    { key: "study_code", label: "Study", mono: true, width: 130 },
    { key: "client_code", label: "Client", mono: true, width: 110 },
    { key: "matrix", label: "Matrix", width: 100 },
    { key: "status", label: "Status", width: 110 },
    { key: "priority", label: "Priority", width: 100 },
    { key: "received_on", label: "Received", mono: true, width: 120 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="specimen-management-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search Samples</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample="Example: SMP-60000"
          fields={[
            { key: "matrix", label: "Matrix", type: "select", options: ["Soil", "Water", "Plant", "Blood"] },
            { key: "status", label: "Status", type: "select", options: ["Received", "In Storage", "Tested", "Archived"] },
            { key: "priority", label: "Priority", type: "select", options: ["Normal", "High", "Urgent"] },
          ]}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid="samples-grid" columns={columns} rows={rows} loading={loading} />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="Register Sample"
        collection="samples"
        fields={[
          { key: "sample_code", label: "Sample Code", required: true, placeholder: "SMP-60100" },
          { key: "study_code", label: "Study", type: "select", options: studies.map((s) => ({ value: s.study_code, label: `${s.study_code} — ${s.title}` })) },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "matrix", label: "Matrix", type: "select", options: ["Soil", "Water", "Plant", "Blood"] },
          { key: "status", label: "Status", type: "select", options: ["Received", "In Storage", "Tested", "Archived"] },
          { key: "priority", label: "Priority", type: "select", options: ["Normal", "High", "Urgent"] },
          { key: "received_on", label: "Received On", type: "date" },
        ]}
        onSaved={() => refresh()}
      />
    </div>
  );
}
