import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Database, Clock, Disc, AlertTriangle, Copy, RotateCw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";

const TABS = ["Overview", "Log Entries"];

export default function AuditTrailPage() {
  const [tab, setTab] = useState("Overview");
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    api.get("/audit-trail/recent", { params: { limit: 500 } }).then(({ data }) => setRows(data.items || []));
  }, []);

  return (
    <div className="h-full flex flex-col workspace" data-testid="audit-trail-page">
      <div className="px-6 pt-4 pb-1">
        <h1 className="text-[20px] font-semibold text-slate-800">Audit Trail Overview</h1>
      </div>

      <div className="px-6 mt-2 flex items-end gap-0 border-b border-[#c8c0a8]">
        {TABS.map((t) => (
          <div
            key={t}
            onClick={() => setTab(t)}
            data-testid={`audit-subtab-${t.toLowerCase().replace(/\s+/g, "-")}`}
            className={`subtab ${tab === t ? "subtab-active" : ""}`}
          >
            {t}
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-auto">
        {tab === "Overview" ? (
          <div className="p-8 relative">
            <div className="max-w-4xl mx-auto">
              <div className="grid grid-cols-2 gap-12 relative">
                {/* Database box */}
                <div className="diagram-box" data-testid="audit-diagram-database">
                  <div className="diagram-box-header flex items-center gap-2">
                    <Database className="size-4 text-[#4a7cb8]" />
                    Database
                  </div>
                  <div className="p-4 text-[11.5px] mono text-slate-700 space-y-1">
                    <div><span className="inline-block w-28">Server:</span>ITWW007LAP28947</div>
                    <div><span className="inline-block w-28">Database:</span>Eurodat507_EU_ESM_AS10</div>
                    <div><span className="inline-block w-28">Data Source Id:</span>ITWW007LAP28947[EURODAT507_EU_ES…</div>
                    <div><span className="inline-block w-28">Data Source:</span>Local_AuditsTrailsEntries</div>
                  </div>
                </div>

                {/* Audit Trail Processor box */}
                <div className="diagram-box relative" data-testid="audit-diagram-processor">
                  <div className="diagram-box-header flex items-center gap-2">
                    <Clock className="size-4 text-[#c89b3c]" />
                    Audit Trail Processor
                  </div>
                  <div className="p-4 text-[11.5px] mono text-slate-700 space-y-1">
                    <div><span className="inline-block w-24">Server:</span>—</div>
                    <div><span className="inline-block w-24">Storage:</span>—</div>
                    <div><span className="inline-block w-24">Started:</span>—</div>
                    <div><span className="inline-block w-24">Processed:</span>—</div>
                    <div><span className="inline-block w-24">Info:</span>Service not reachable</div>
                    <div><span className="inline-block w-24">Timestamp:</span>—</div>
                  </div>
                  <div className="absolute -top-2 -right-2">
                    <div className="size-7 grid place-items-center bg-red-100 border border-red-400 rounded-sm">
                      <AlertTriangle className="size-4 text-red-600" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Arrows row */}
              <div className="grid grid-cols-2 gap-12 mt-2">
                <div className="flex flex-col items-center text-[11px] text-slate-500">
                  <AlertTriangle className="size-5 text-amber-500" />
                  <div className="mono mt-1">(Store data)</div>
                  <div className="mono">(Store raw audit data)</div>
                </div>
                <div className="flex flex-col items-center text-[11px] text-slate-500">
                  <AlertTriangle className="size-5 text-amber-500" />
                  <div className="mono mt-1">(Read Audit Trail)</div>
                  <div className="mono">(Verify Status)</div>
                </div>
              </div>

              {/* Connector box */}
              <div className="diagram-box mt-6 max-w-2xl mx-auto" data-testid="audit-diagram-connector">
                <div className="diagram-box-header flex items-center gap-2">
                  <Disc className="size-4 text-[#4a7cb8]" />
                  eSM Audit Trail Connector (this instance)
                </div>
                <div className="p-4 text-[11.5px] mono text-slate-700 space-y-1">
                  <div><span className="inline-block w-20">Browser:</span><span className="text-[#1565c0] underline">http://INDILAP00101:3850/AuditTrail/Browse</span></div>
                  <div><span className="inline-block w-20">Monitor:</span><span className="text-[#1565c0] underline">http://INDILAP00101:3850/AuditTrail/Monitor</span></div>
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="audit-copy">
                  <Copy className="size-3.5" /> Copy
                </button>
                <button className="ribbon-btn-sm border border-[#c8c0a8] bg-white px-3" data-testid="audit-refresh">
                  <RotateCw className="size-3.5" /> Refresh
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="border border-[#c8c0a8] bg-white overflow-auto" style={{ maxHeight: "calc(100vh - 280px)" }}>
              <table className="grid-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Operator</th>
                    <th>Action</th>
                    <th>Module</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer" data-testid={`audit-row-${r.id}`}>
                      <td className="mono">{new Date(r.timestamp).toLocaleString()}</td>
                      <td className="mono">{r.operator_code}</td>
                      <td>{r.action}</td>
                      <td>{r.module}</td>
                      <td className="truncate max-w-[500px]">{r.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
        )}
      </div>
    </div>
  );
}
