import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";

export default function StudyClientsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get("/clients/list", { params: { page_size: 200 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  }, []);
  const cols = [
    { key: "client_code", label: "Code", mono: true, width: 110 },
    { key: "name", label: "Name", width: 240 },
    { key: "country", label: "Country", width: 90 },
    { key: "vat", label: "VAT", mono: true, width: 130 },
  ];
  return (
    <div className="h-full" data-testid="study-clients-page">
      <SmartGrid testid="clients-grid" columns={cols} rows={rows} loading={loading}
        facets={[{ key: "country", label: "Country" }]} />
    </div>
  );
}
