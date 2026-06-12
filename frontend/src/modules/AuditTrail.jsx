import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import SmartGrid from "../components/SmartGrid";

export default function AuditTrailPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    api.get("/audit-trail/recent", { params: { limit: 500 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  }, []);
  const cols = [
    { key: "timestamp", label: "Timestamp", mono: true, width: 220, render: (r) => new Date(r.timestamp).toLocaleString() },
    { key: "operator_code", label: "Operator", mono: true, width: 100 },
    { key: "action", label: "Action", width: 100 },
    { key: "module", label: "Module", width: 200 },
    { key: "details", label: "Details", width: 400 },
  ];
  return (
    <div className="h-full" data-testid="audit-trail-page">
      <SmartGrid testid="audit-grid" columns={cols} rows={rows} loading={loading} onRowClick={setOpen}
        facets={[{ key: "action", label: "Action" }, { key: "module", label: "Module" }, { key: "operator_code", label: "Operator" }]} />
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent data-testid="audit-detail-dialog">
          <DialogHeader>
            <DialogTitle>Audit Entry · {open?.id?.slice(0, 8)}…</DialogTitle>
          </DialogHeader>
          <pre className="mono text-xs bg-slate-900 text-slate-100 p-3 rounded-sm overflow-auto max-h-96">
            {JSON.stringify(open, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
