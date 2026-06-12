import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

export default function MaterialsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);

  const refresh = (f = {}) => {
    setLoading(true);
    api.get("/materials/list", { params: { page_size: 500, q: f.keyword } }).then(({ data }) => {
      let items = data.items || [];
      if (f.category) items = items.filter((r) => r.category === f.category);
      if (f.ghs_class) items = items.filter((r) => r.ghs_class === f.ghs_class);
      setRows(items);
      setLoading(false);
    });
  };
  useEffect(refresh, []);
  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "materials.new") setNewOpen(true);
      if (e.detail.key === "materials.search") refresh();
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = [
    { key: "material_code", label: "Material Code", mono: true, width: 120 },
    { key: "name", label: "Name", width: 200 },
    { key: "category", label: "Category", width: 120 },
    { key: "batch", label: "Batch", mono: true, width: 130 },
    { key: "ghs_class", label: "GHS", mono: true, width: 80 },
    { key: "expiry", label: "Expiry", mono: true, width: 110 },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="materials-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search Materials</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample="Example: M-500 or Glyphosate"
          fields={[
            { key: "category", label: "Category", type: "select", options: ["Chemical", "Biological", "Reagent", "Standard"] },
            { key: "ghs_class", label: "GHS Class", type: "select", options: ["GHS01", "GHS02", "GHS06", "GHS07", "GHS08", "GHS09"] },
          ]}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid="materials-grid" columns={columns} rows={rows} loading={loading} />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New Material"
        collection="materials"
        fields={[
          { key: "material_code", label: "Material Code", required: true, placeholder: "M-510" },
          { key: "name", label: "Name", required: true },
          { key: "category", label: "Category", type: "select", options: ["Chemical", "Biological", "Reagent", "Standard"] },
          { key: "batch", label: "Batch" },
          { key: "ghs_class", label: "GHS Class", type: "select", options: ["GHS01", "GHS02", "GHS06", "GHS07", "GHS08", "GHS09"] },
          { key: "expiry", label: "Expiry", type: "date" },
        ]}
        onSaved={() => refresh()}
      />
    </div>
  );
}
