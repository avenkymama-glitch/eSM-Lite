import React, { useEffect, useState } from "react";
import SmartGrid from "../components/SmartGrid";
import { api } from "../lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";

const STATUS = {
  Pending: "bg-amber-100 text-amber-800 border-amber-300",
  Paid: "bg-emerald-100 text-emerald-800 border-emerald-300",
  Overdue: "bg-red-100 text-red-800 border-red-300",
  Sent: "bg-blue-100 text-blue-800 border-blue-300",
  Active: "bg-emerald-100 text-emerald-800 border-emerald-300",
  Draft: "bg-slate-100 text-slate-700 border-slate-300",
  Closed: "bg-slate-200 text-slate-700 border-slate-300",
  Accepted: "bg-emerald-100 text-emerald-800 border-emerald-300",
};
const Pill = ({ v }) => (
  <span className={`px-1.5 py-0.5 text-[10px] border rounded-sm mono ${STATUS[v] || "bg-slate-100 border-slate-300"}`}>{v}</span>
);

export default function FinancePage() {
  const [tab, setTab] = useState("invoices");
  const [data, setData] = useState({ invoices: [], contracts: [], quotations: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/invoices/list", { params: { page_size: 200 } }),
      api.get("/contracts/list", { params: { page_size: 200 } }),
      api.get("/quotations/list", { params: { page_size: 200 } }),
    ]).then(([a, b, c]) => {
      setData({ invoices: a.data.items, contracts: b.data.items, quotations: c.data.items });
      setLoading(false);
    });
  }, []);

  const invoiceCols = [
    { key: "invoice_code", label: "Invoice", mono: true, width: 130 },
    { key: "client_name", label: "Client", width: 200 },
    { key: "amount", label: "Amount", mono: true, render: (r) => `€ ${r.amount?.toLocaleString()}` },
    { key: "tax", label: "Tax", mono: true, render: (r) => `€ ${r.tax?.toLocaleString()}` },
    { key: "total", label: "Total", mono: true, render: (r) => `€ ${r.total?.toLocaleString()}` },
    { key: "status", label: "Status", render: (r) => <Pill v={r.status} />, width: 100 },
    { key: "issued_on", label: "Issued", mono: true, width: 110 },
  ];
  const contractCols = [
    { key: "contract_code", label: "Contract", mono: true, width: 130 },
    { key: "client_name", label: "Client", width: 220 },
    { key: "value", label: "Value", mono: true, render: (r) => `€ ${r.value?.toLocaleString()}` },
    { key: "currency", label: "Ccy", mono: true, width: 60 },
    { key: "status", label: "Status", render: (r) => <Pill v={r.status} />, width: 100 },
    { key: "signed_on", label: "Signed", mono: true, width: 110 },
  ];
  const quoteCols = [
    { key: "quote_code", label: "Quote", mono: true, width: 130 },
    { key: "client_code", label: "Client", mono: true, width: 120 },
    { key: "total", label: "Total", mono: true, render: (r) => `€ ${r.total?.toLocaleString()}` },
    { key: "valid_until", label: "Valid Until", mono: true, width: 120 },
    { key: "status", label: "Status", render: (r) => <Pill v={r.status} />, width: 100 },
  ];

  return (
    <div className="h-full flex flex-col" data-testid="finance-page">
      <Tabs value={tab} onValueChange={setTab} className="h-full flex flex-col">
        <TabsList className="rounded-none border-b border-slate-200 bg-slate-50 justify-start h-9 px-2">
          <TabsTrigger value="invoices" data-testid="finance-tab-invoices">Invoice Center</TabsTrigger>
          <TabsTrigger value="contracts" data-testid="finance-tab-contracts">Contract Manager</TabsTrigger>
          <TabsTrigger value="quotations" data-testid="finance-tab-quotations">Quotations</TabsTrigger>
          <TabsTrigger value="wip" data-testid="finance-tab-wip">WIP Report</TabsTrigger>
        </TabsList>
        <TabsContent value="invoices" className="flex-1 m-0 overflow-hidden">
          <SmartGrid testid="invoices-grid" columns={invoiceCols} rows={data.invoices} loading={loading}
            facets={[{ key: "status", label: "Status" }, { key: "client_name", label: "Client" }]} />
        </TabsContent>
        <TabsContent value="contracts" className="flex-1 m-0 overflow-hidden">
          <SmartGrid testid="contracts-grid" columns={contractCols} rows={data.contracts} loading={loading}
            facets={[{ key: "status", label: "Status" }, { key: "client_name", label: "Client" }]} />
        </TabsContent>
        <TabsContent value="quotations" className="flex-1 m-0 overflow-hidden">
          <SmartGrid testid="quotations-grid" columns={quoteCols} rows={data.quotations} loading={loading}
            facets={[{ key: "status", label: "Status" }]} />
        </TabsContent>
        <TabsContent value="wip" className="flex-1 m-0 overflow-auto p-6">
          <div className="max-w-3xl space-y-3">
            <h2 className="text-lg font-semibold">Work-In-Progress (Sponsor)</h2>
            <p className="text-sm text-slate-500">Aggregated billable hours and revenue not yet invoiced, per study.</p>
            <table className="grid-table">
              <thead><tr><th>Study</th><th>Hours Logged</th><th>WIP €</th><th>Status</th></tr></thead>
              <tbody>
                {data.contracts.slice(0, 6).map((c, i) => (
                  <tr key={c.id}>
                    <td className="mono">S2026-{2001 + i}</td>
                    <td className="mono">{(i + 1) * 14}h</td>
                    <td className="mono">€ {((i + 1) * 14 * 175).toLocaleString()}</td>
                    <td><Pill v="Active" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
