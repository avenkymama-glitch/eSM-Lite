import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";

const RIBBON_TAB_TO_COLLECTION = {
  quote: { coll: "quotations", code: "quote_code", title: "Search Quotes", example: "Example: Q15-01234-01" },
  contract: { coll: "contracts", code: "contract_code", title: "Search Contracts", example: "Example: CT-3001" },
  "sd-interco-invoice": { coll: "invoices", code: "invoice_code", title: "Search Invoices", example: "Example: INV-6001" },
};

const COLUMNS = {
  quotations: [
    { key: "quote_code", label: "Quote Code", mono: true, width: 130 },
    { key: "old_quote_code", label: "Old Quote Code", mono: true, width: 150, render: (r) => r.old_quote_code || "—" },
    { key: "title", label: "Quote Title", width: 220, render: (r) => r.title || "—" },
    { key: "sub_business_unit", label: "Sub-business Unit", width: 140, render: (r) => r.sub_business_unit || "—" },
    { key: "quoted_by", label: "Quoted By", mono: true, width: 110, render: (r) => r.quoted_by || r.created_by || "—" },
    { key: "valid_until", label: "Quote Date", mono: true, width: 110, render: (r) => r.created_on?.slice(0, 10) },
    { key: "reason_to_reject", label: "Reason To Reject Quotes", width: 200, render: (r) => r.reason_to_reject || "—" },
  ],
  contracts: [
    { key: "contract_code", label: "Contract Code", mono: true, width: 130 },
    { key: "client_name", label: "Client", width: 200 },
    { key: "value", label: "Value", mono: true, render: (r) => `€ ${(r.value || 0).toLocaleString()}` },
    { key: "currency", label: "Ccy", mono: true, width: 60 },
    { key: "status", label: "Status", width: 100 },
    { key: "signed_on", label: "Signed", mono: true, width: 110 },
  ],
  invoices: [
    { key: "invoice_code", label: "Invoice", mono: true, width: 130 },
    { key: "client_name", label: "Client", width: 200 },
    { key: "total", label: "Total", mono: true, render: (r) => `€ ${(r.total || 0).toLocaleString()}` },
    { key: "status", label: "Status", width: 100 },
    { key: "issued_on", label: "Issued", mono: true, width: 110 },
  ],
};

export default function FinancePage() {
  const { activeRibbonTab } = useSession();
  const cfg = RIBBON_TAB_TO_COLLECTION[activeRibbonTab] || RIBBON_TAB_TO_COLLECTION.quote;
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [clients, setClients] = useState([]);

  const refresh = (filters = {}) => {
    setLoading(true);
    api.get(`/${cfg.coll}/list`, { params: { page_size: 500, q: filters.keyword } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  };
  useEffect(() => {
    refresh();
    api.get("/clients/list", { params: { page_size: 500 } }).then(({ data }) => setClients(data.items || []));
  }, [cfg.coll]);

  useEffect(() => {
    const handler = (e) => {
      if (e.detail.key === "finance.quote.search" || e.detail.key === "finance.contract.search") refresh();
      if (e.detail.key === "finance.quote.new" || e.detail.key === "finance.contract.new" || e.detail.key === "finance.invoice.new") setNewOpen(true);
    };
    document.addEventListener("esm:action", handler);
    return () => document.removeEventListener("esm:action", handler);
  });

  const newFields =
    cfg.coll === "quotations"
      ? [
          { key: "quote_code", label: "Quote Code", required: true, placeholder: "Q26-01001-01" },
          { key: "title", label: "Quote Title" },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "total", label: "Total (€)", type: "number" },
          { key: "valid_until", label: "Valid Until", type: "date" },
          { key: "status", label: "Status", type: "select", options: ["Draft", "Sent", "Accepted"] },
        ]
      : cfg.coll === "contracts"
      ? [
          { key: "contract_code", label: "Contract Code", required: true },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "client_name", label: "Client Name" },
          { key: "value", label: "Value (€)", type: "number" },
          { key: "currency", label: "Currency", type: "select", options: ["EUR", "USD", "GBP"] },
          { key: "status", label: "Status", type: "select", options: ["Draft", "Active", "Closed"] },
          { key: "signed_on", label: "Signed On", type: "date" },
        ]
      : [
          { key: "invoice_code", label: "Invoice Code", required: true },
          { key: "client_code", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
          { key: "client_name", label: "Client Name" },
          { key: "amount", label: "Amount (€)", type: "number" },
          { key: "status", label: "Status", type: "select", options: ["Pending", "Sent", "Paid", "Overdue"] },
          { key: "issued_on", label: "Issued On", type: "date" },
        ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="finance-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">{cfg.title}</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample={cfg.example}
          fields={[
            { key: "client", label: "Client", type: "select", options: clients.map((c) => ({ value: c.client_code, label: c.name })) },
            { key: "status", label: "Status", type: "select", options: ["Draft", "Sent", "Active", "Accepted", "Paid", "Overdue", "Closed"] },
            { key: "date_from", label: "Date From", type: "date" },
            { key: "date_to", label: "Date To", type: "date" },
          ]}
          onSearch={refresh}
          onReset={() => refresh({})}
        />
        <EsmGrid testid={`${cfg.coll}-grid`} columns={COLUMNS[cfg.coll]} rows={rows} loading={loading} />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title={`New ${cfg.coll.slice(0, -1).replace(/^./, (s) => s.toUpperCase())}`}
        collection={cfg.coll}
        fields={newFields}
        onSaved={() => refresh()}
      />
    </div>
  );
}
