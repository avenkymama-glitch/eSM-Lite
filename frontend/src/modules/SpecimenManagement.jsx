import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";

const PRI = {
  Normal: "bg-slate-100 border-slate-300 text-slate-700",
  High: "bg-amber-100 border-amber-300 text-amber-800",
  Urgent: "bg-red-100 border-red-300 text-red-800",
};

export default function SpecimenManagementPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get("/samples/list", { params: { page_size: 200 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  }, []);

  const cols = [
    { key: "sample_code", label: "Sample", mono: true, width: 130 },
    { key: "study_code", label: "Study", mono: true, width: 130 },
    { key: "client_code", label: "Client", mono: true, width: 110 },
    { key: "matrix", label: "Matrix", width: 100 },
    { key: "status", label: "Status", width: 110 },
    {
      key: "priority", label: "Priority", width: 100,
      render: (r) => <span className={`px-1.5 py-0.5 text-[10px] border rounded-sm mono ${PRI[r.priority]}`}>{r.priority}</span>,
    },
    { key: "received_on", label: "Received", mono: true, width: 120 },
  ];

  return (
    <div className="h-full" data-testid="specimen-management-page">
      <SmartGrid testid="samples-grid" columns={cols} rows={rows} loading={loading}
        facets={[{ key: "matrix", label: "Matrix" }, { key: "status", label: "Status" }, { key: "priority", label: "Priority" }]} />
    </div>
  );
}
