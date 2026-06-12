import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { Info, FileText, Wrench, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

const TABS = ["Recent", "Messages", "User Configuration"];

const COLLECTION_TO_MODULE = {
  studies: ["studies-activities", "Studies"],
  activities: ["studies-activities", "Activities"],
  clients: ["study-clients", "Clients"],
  invoices: ["finance", "Invoices"],
  contracts: ["finance", "Contracts"],
  quotations: ["finance", "Quotations"],
  materials: ["materials", "Materials"],
  samples: ["specimen-management", "Samples"],
  projects: ["project-management", "Projects"],
};

export default function HomePage() {
  const { session } = useSession();
  const navigate = useNavigate();
  const [tab, setTab] = useState("Recent");
  const [recent, setRecent] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    Promise.all([
      api.get("/recent-items", { params: { limit: 30 } }),
      api.get("/audit-trail/recent", { params: { limit: 50 } }),
    ]).then(([a, b]) => {
      setRecent(a.data.items || []);
      setMessages(b.data.items || []);
      setLoading(false);
    });
  };
  useEffect(refresh, []);

  // Group recent items by collection (Studies / Clients / etc.)
  const grouped = recent.reduce((acc, r) => {
    const [, label] = COLLECTION_TO_MODULE[r.collection] || [r.collection, r.collection];
    acc[label] = acc[label] || [];
    acc[label].push(r);
    return acc;
  }, {});

  return (
    <div className="h-full flex flex-col workspace" data-testid="home-page">
      <div className="px-6 pt-4 pb-2 flex items-start justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[28px] font-light text-slate-800 tracking-tight">Welcome</h1>
          <span className="text-[28px] font-medium text-slate-900">{session?.operator?.name || "Operator"}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-500 text-[12px]">
          <span className="mono">{session?.db_name} on ITWW007LAP28947</span>
          <Wrench className="size-4 text-slate-400" />
        </div>
      </div>

      <div className="px-6 mt-1 flex items-end gap-0 border-b border-[#c8c0a8]">
        {TABS.map((t) => {
          const label = t === "Messages" ? `${t} (${messages.length})` : t;
          return (
            <div
              key={t}
              onClick={() => setTab(t)}
              data-testid={`home-subtab-${t.toLowerCase().replace(/\s+/g, "-")}`}
              className={`subtab ${tab === t ? "subtab-active" : ""}`}
            >
              {label}
            </div>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto">
        {tab === "Recent" && (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-3 text-slate-700">
              <div className="size-9 rounded-full bg-[#4a7cb8] grid place-items-center shrink-0">
                <Info className="size-5 text-white" />
              </div>
              <p className="text-[13px] mt-1.5">
                You will find the objects recently edited by you, below.
              </p>
            </div>
            <div className="pl-12 space-y-4">
              {loading && <div className="text-[12px] text-slate-500">Loading…</div>}
              {!loading && Object.keys(grouped).length === 0 && (
                <div className="text-[12.5px] text-slate-500 italic">
                  No recent items yet. Open a study, client, or material from the side menu and it will appear here.
                </div>
              )}
              {Object.entries(grouped).map(([label, items]) => {
                const moduleKey = COLLECTION_TO_MODULE[items[0].collection]?.[0];
                return (
                  <div key={label}>
                    <div className="text-[14px] font-semibold text-slate-800 mb-1">{label}</div>
                    {items.map((s) => (
                      <div
                        key={s.id}
                        onClick={() => moduleKey && navigate(`/shell/${moduleKey}`)}
                        className="flex items-center gap-2 text-[12.5px] cursor-pointer hover:bg-[#fff4d0] px-1 py-0.5 rounded-sm"
                        data-testid={`recent-item-${s.code}`}
                      >
                        <FileText className="size-3.5 text-[#1565c0]" />
                        <span className="mono text-[#1565c0] underline">{s.code}</span>
                        <span className="text-slate-700">{s.title}</span>
                        <span className="text-[10px] text-slate-400 mono ml-auto">{s.action}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "Messages" && (
          <div className="p-4 space-y-2">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3 text-slate-700">
                <div className="size-9 rounded-full bg-[#4a7cb8] grid place-items-center shrink-0">
                  <Info className="size-5 text-white" />
                </div>
                <p className="text-[13px] mt-1.5">
                  The message log is displaying information from application and sent to you and/or all users.
                </p>
              </div>
              <button
                className="ribbon-btn-sm border border-[#c8c0a8] bg-white"
                data-testid="messages-clear"
              >
                <Trash2 className="size-3.5 text-red-600" /> Clear
              </button>
            </div>
            <div className="text-[11px] text-slate-500 px-1 py-1 bg-[#f3eed8] border border-[#dcd5c0]">
              Drag a column header here to group by that column.
            </div>
            <div className="border border-[#c8c0a8] bg-white overflow-auto" style={{ maxHeight: "calc(100vh - 360px)" }}>
              <table className="grid-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Time</th>
                    <th>Category</th>
                    <th>Operator</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {messages.map((m, i) => (
                    <tr key={m.id || i} data-testid={`message-row-${i}`}>
                      <td>System</td>
                      <td className="mono text-[11px]">{new Date(m.timestamp).toLocaleString()}</td>
                      <td>{m.action}</td>
                      <td className="mono">{m.operator_code}</td>
                      <td className="truncate max-w-[700px]" title={`${m.module} · ${m.details}`}>
                        {m.module} · {m.details}
                      </td>
                    </tr>
                  ))}
                  {messages.length === 0 && (
                    <tr><td colSpan={5} className="text-center text-slate-500 py-8 italic">No messages.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "User Configuration" && (
          <div className="p-6 max-w-2xl">
            <h2 className="text-[16px] font-semibold mb-4 text-slate-800">User Configuration</h2>
            <div className="space-y-3 text-[13px]">
              {[
                ["Default document path", "C:\\eSM\\Documents\\"],
                ["Default deviation category", "Protocol Deviation"],
                ["Label Printer", "ZEBRA ZD420 (Lab-01)"],
                ["Printers", "HP LaserJet M404 (Office)"],
                ["Default Printer", "HP LaserJet M404 (Office)"],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[200px_1fr] items-center gap-3">
                  <label className="text-slate-600">{k}</label>
                  <input
                    defaultValue={v}
                    className="h-7 px-2 bg-white border border-[#c8c0a8] focus:outline-none focus:border-[#4a7cb8] text-[12.5px] mono"
                    data-testid={`config-${k.toLowerCase().replace(/\s+/g, "-")}`}
                  />
                </div>
              ))}
              <div className="pt-3">
                <button className="px-4 h-7 bg-[#4a7cb8] hover:bg-[#3a6ca8] text-white text-[12px] rounded-sm" data-testid="config-save">
                  Save Configuration
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
