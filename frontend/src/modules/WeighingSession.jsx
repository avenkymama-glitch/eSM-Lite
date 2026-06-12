import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";

export default function WeighingSessionPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get("/weighings/list", { params: { page_size: 200 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  }, []);
  const cols = [
    { key: "session_code", label: "Session", mono: true, width: 110 },
    { key: "operator_code", label: "Operator", mono: true, width: 100 },
    { key: "balance", label: "Balance", width: 130 },
    { key: "samples_count", label: "Samples", mono: true, width: 90 },
    { key: "status", label: "Status", width: 120 },
    { key: "started_on", label: "Started", mono: true, width: 160 },
  ];
  return (
    <div className="h-full" data-testid="weighing-session-page">
      <SmartGrid testid="weighings-grid" columns={cols} rows={rows} loading={loading}
        facets={[{ key: "status", label: "Status" }, { key: "operator_code", label: "Operator" }]} />
    </div>
  );
}
