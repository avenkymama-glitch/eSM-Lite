import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";

export default function StorageShipmentPage() {
  const [containers, setContainers] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([
      api.get("/containers/list", { params: { page_size: 200 } }),
      api.get("/shipments/list", { params: { page_size: 200 } }),
    ]).then(([a, b]) => {
      setContainers(a.data.items);
      setShipments(b.data.items);
      setLoading(false);
    });
  }, []);

  return (
    <div className="h-full flex flex-col" data-testid="storage-shipment-page">
      <Tabs defaultValue="containers" className="h-full flex flex-col">
        <TabsList className="rounded-none border-b border-slate-200 bg-slate-50 h-9 justify-start px-2">
          <TabsTrigger value="containers">Containers</TabsTrigger>
          <TabsTrigger value="shipments">Shipments</TabsTrigger>
        </TabsList>
        <TabsContent value="containers" className="flex-1 m-0 overflow-hidden">
          <SmartGrid testid="containers-grid" loading={loading} rows={containers}
            facets={[{ key: "type", label: "Type" }, { key: "location", label: "Location" }]}
            columns={[
              { key: "container_code", label: "Code", mono: true, width: 120 },
              { key: "type", label: "Type", width: 100 },
              { key: "location", label: "Location", width: 140 },
              { key: "temperature_c", label: "Temp °C", mono: true, width: 100 },
            ]} />
        </TabsContent>
        <TabsContent value="shipments" className="flex-1 m-0 overflow-hidden">
          <SmartGrid testid="shipments-grid" loading={loading} rows={shipments}
            facets={[{ key: "carrier", label: "Carrier" }, { key: "status", label: "Status" }]}
            columns={[
              { key: "tracking_number", label: "Tracking", mono: true, width: 140 },
              { key: "destination", label: "Destination", width: 200 },
              { key: "carrier", label: "Carrier", width: 100 },
              { key: "status", label: "Status", width: 120 },
              { key: "sent_on", label: "Sent", mono: true, width: 120 },
            ]} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
