import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

export default function ProjectManagementPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [operators, setOperators] = useState([]);
  const [clients, setClients] = useState([]);

  const refresh = (filters = {}) => {
    setLoading(true);
    api.get("/projects/list", { params: { page_size: 500 } }).then(({ data }) => {
      let items = data.items || [];
      const f = filters || {};
      if (f.project_code) items = items.filter((r) => (r.project_code || "").toLowerCase().includes(f.project_code.toLowerCase()));
      if (f.project_title) items = items.filter((r) => (r.name || "").toLowerCase().includes(f.project_title.toLowerCase()));
      if (f.project_status) items = items.filter((r) => r.status === f.project_status);
      if (f.client) items = items.filter((r) => r.client_code === f.client);
      if (f.opl) items = items.filter((r) => r.leader === f.opl);
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(() => {
    refresh();
    api.get("/operators/list").then(({ data }) => setOperators(data.items || []));
    api.get("/clients/list", { params: { page_size: 500 } }).then(({ data }) => setClients(data.items || []));
  }, []);

  // Listen for ribbon button events
  useEffect(() => {
    const handler = (e) => {
      if (e.detail.key === "pm.create") setNewOpen(true);
    };
    document.addEventListener("esm:action", handler);
    return () => document.removeEventListener("esm:action", handler);
  }, []);

  const fields = [
    { key: "opl", label: "Overall Project Leader (OPL)", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: `${o.operator_code} — ${o.name}` })) },
    { key: "project_code", label: "Project Code" },
    { key: "client", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: `${c.client_code} — ${c.name}` })) },
    { key: "project_title", label: "Project Title" },
    { key: "dpl", label: "Department Project Leader (DPL)", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: o.operator_code })) },
    { key: "project_status", label: "Project Status", type: "select", options: [{ value: "Active", label: "Active" }, { value: "Planned", label: "Planned" }, { value: "Closed", label: "Closed" }] },
    { key: "client_project_code", label: "Client Project Code" },
    { key: "study_code", label: "Study Code" },
  ];

  const columns = [
    { key: "project_code", label: "Project Code", mono: true, width: 130 },
    { key: "name", label: "Project Title", width: 240 },
    { key: "status", label: "Project Status", width: 110 },
    { key: "client_name", label: "Client", width: 180 },
    { key: "client_project_code", label: "Client Project Code", mono: true, width: 150 },
    { key: "leader", label: "Overall project leader (OPL)", mono: true, width: 180 },
    { key: "dpl", label: "Department Project Leader", mono: true, width: 200 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="project-management-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search Project</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel fields={fields} onSearch={refresh} onReset={() => refresh({})} />
        <EsmGrid testid="projects-grid" columns={columns} rows={rows} loading={loading} emptyText="No projects match your criteria." />
      </div>

      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New Project"
        collection="projects"
        fields={[
          { key: "project_code", label: "Project Code", required: true, placeholder: "P-501" },
          { key: "name", label: "Project Title", required: true },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "client_name", label: "Client Name (auto)" },
          { key: "client_project_code", label: "Client Project Code" },
          { key: "leader", label: "Overall Project Leader (OPL)", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: o.name })) },
          { key: "dpl", label: "Department Project Leader (DPL)", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: o.name })) },
          { key: "status", label: "Status", type: "select", options: ["Planned", "Active", "Closed"] },
        ]}
        onSaved={() => refresh()}
      />
    </div>
  );
}
