import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

export default function StudyClientsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);

  const refresh = (f = {}) => {
    setLoading(true);
    api.get("/clients/list", { params: { page_size: 500, q: f.keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (f.country) items = items.filter((r) => r.country === f.country);
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(refresh, []);
  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "clients.new") setNewOpen(true);
      if (e.detail.key === "clients.search") refresh();
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = [
    { key: "client_code", label: "Client Code", mono: true, width: 110 },
    { key: "name", label: "Name", width: 220 },
    { key: "country", label: "Country", width: 80 },
    { key: "vat", label: "VAT", mono: true, width: 120 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="study-clients-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search Clients</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample="Example: BASF or CL1001"
          fields={[
            { key: "country", label: "Country", type: "select", options: ["DE", "FR", "UK", "US", "CH"] },
          ]}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid="clients-grid" columns={columns} rows={rows} loading={loading} />
      </div>

      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New Client"
        collection="clients"
        fields={[
          { key: "client_code", label: "Client Code", required: true, placeholder: "CL1010" },
          { key: "name", label: "Name", required: true },
          { key: "country", label: "Country", type: "select", options: ["DE", "FR", "UK", "US", "CH"] },
          { key: "vat", label: "VAT" },
        ]}
        onSaved={() => refresh()}
      />
    </div>
  );
}
