import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

export default function StorageShipmentPage() {
  const { activeRibbonTab } = useSession();
  const isShipping = activeRibbonTab === "shipping";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);

  const coll = isShipping ? "shipments" : "containers";
  const refresh = (f = {}) => {
    setLoading(true);
    api.get(`/${coll}/list`, { params: { page_size: 500, q: f.keyword } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  };
  useEffect(refresh, [coll]);
  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "containers.new" || e.detail.key === "shipments.new") setNewOpen(true);
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = isShipping
    ? [
        { key: "tracking_number", label: "Tracking", mono: true, width: 140 },
        { key: "destination", label: "Destination", width: 200 },
        { key: "carrier", label: "Carrier", width: 100 },
        { key: "status", label: "Status", width: 120 },
        { key: "sent_on", label: "Sent", mono: true, width: 110 },
      ]
    : [
        { key: "container_code", label: "Container Code", mono: true, width: 130 },
        { key: "type", label: "Type", width: 100 },
        { key: "location", label: "Location", width: 140 },
        { key: "temperature_c", label: "Temp °C", mono: true, width: 100 },
      ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="storage-shipment-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">{isShipping ? "Search Shipments" : "Search Containers"}</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample={isShipping ? "Example: DHL900000" : "Example: C-700"}
          fields={[]}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid={`${coll}-grid`} columns={columns} rows={rows} loading={loading} />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title={isShipping ? "New Shipment" : "New Container"}
        collection={coll}
        fields={
          isShipping
            ? [
                { key: "tracking_number", label: "Tracking Number", required: true },
                { key: "destination", label: "Destination" },
                { key: "carrier", label: "Carrier", type: "select", options: ["DHL", "FedEx", "UPS"] },
                { key: "status", label: "Status", type: "select", options: ["Pending", "In Transit", "Delivered"] },
                { key: "sent_on", label: "Sent On", type: "date" },
              ]
            : [
                { key: "container_code", label: "Container Code", required: true },
                { key: "type", label: "Type", type: "select", options: ["Vial", "Tube", "Box", "Bag"] },
                { key: "location", label: "Location" },
                { key: "temperature_c", label: "Temperature °C", type: "number" },
              ]
        }
        onSaved={() => refresh()}
      />
    </div>
  );
}
