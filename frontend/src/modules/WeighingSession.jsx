import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

export default function WeighingSessionPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [operators, setOperators] = useState([]);

  const refresh = (f = {}) => {
    setLoading(true);
    api.get("/weighings/list", { params: { page_size: 500, q: f.keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (f.status) items = items.filter((r) => r.status === f.status);
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(() => {
    refresh();
    api.get("/operators/list").then(({ data }) => setOperators(data.items || []));
  }, []);
  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "weighing.start") setNewOpen(true);
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = [
    { key: "session_code", label: "Session", mono: true, width: 120 },
    { key: "operator_code", label: "Operator", mono: true, width: 100 },
    { key: "balance", label: "Balance", width: 140 },
    { key: "samples_count", label: "Samples", mono: true, width: 90 },
    { key: "status", label: "Status", width: 120 },
    { key: "started_on", label: "Started", mono: true, width: 160 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="weighing-session-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search Weighing Sessions</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample="Example: WS-4000"
          fields={[{ key: "status", label: "Status", type: "select", options: ["Open", "Completed", "Calibrating"] }]}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid="weighings-grid" columns={columns} rows={rows} loading={loading} />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="Start Weighing Session"
        collection="weighings"
        fields={[
          { key: "session_code", label: "Session Code", required: true },
          { key: "operator_code", label: "Operator", type: "select", options: operators.map((o) => ({ value: o.operator_code, label: o.name })) },
          { key: "balance", label: "Balance" },
          { key: "samples_count", label: "Samples Count", type: "number" },
          { key: "status", label: "Status", type: "select", options: ["Open", "Completed", "Calibrating"] },
          { key: "started_on", label: "Started On", type: "date" },
        ]}
        onSaved={() => refresh()}
      />
    </div>
  );
}
