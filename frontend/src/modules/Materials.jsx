import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";

export default function MaterialsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get("/materials/list", { params: { page_size: 200 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  }, []);
  const cols = [
    { key: "material_code", label: "Code", mono: true, width: 110 },
    { key: "name", label: "Name", width: 180 },
    { key: "category", label: "Category", width: 110 },
    { key: "batch", label: "Batch", mono: true, width: 130 },
    { key: "ghs_class", label: "GHS", mono: true, width: 90 },
    { key: "expiry", label: "Expiry", mono: true, width: 110 },
  ];
  return (
    <div className="h-full" data-testid="materials-page">
      <SmartGrid testid="materials-grid" columns={cols} rows={rows} loading={loading}
        facets={[{ key: "category", label: "Category" }, { key: "ghs_class", label: "GHS" }]} />
    </div>
  );
}
