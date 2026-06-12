import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";

export default function ReportsPage() {
  const [tab, setTab] = useState("eSM Reports");
  const [catalog, setCatalog] = useState({ groups: [] });
  const [open, setOpen] = useState({});

  useEffect(() => {
    api.get("/reports/catalog").then(({ data }) => {
      setCatalog(data);
      const initial = {};
      (data.groups || []).forEach((g, i) => (initial[g.name] = i === 0));
      setOpen(initial);
    });
  }, []);

  return (
    <div className="h-full flex flex-col workspace" data-testid="reports-page">
      <div className="px-4 pt-3 flex items-end border-b border-[#c8c0a8]">
        {["eSM Reports", "Daily Finance Reports"].map((t) => (
          <div
            key={t}
            onClick={() => setTab(t)}
            data-testid={`reports-subtab-${t.toLowerCase().replace(/\s+/g, "-")}`}
            className={`subtab ${tab === t ? "subtab-active" : ""}`}
          >
            {t}
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-4">
        {tab === "eSM Reports" && (
          <div className="max-w-4xl space-y-2">
            {catalog.groups.map((g) => (
              <div key={g.name} className="border border-[#c8c0a8] bg-white">
                <button
                  onClick={() => setOpen((o) => ({ ...o, [g.name]: !o[g.name] }))}
                  className="w-full flex items-center justify-between px-3 h-9 bg-[#dfe7f2] border-b border-[#c8c0a8] text-[13px] font-semibold text-slate-800 hover:bg-[#cdd9e8]"
                  data-testid={`reports-group-${g.name.replace(/\s+/g, "-")}`}
                >
                  <span>{g.name}</span>
                  {open[g.name] ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </button>
                {open[g.name] && (
                  <div className="divide-y divide-[#eee8d4]">
                    {g.reports.map((r) => (
                      <button
                        key={r}
                        className="w-full text-left flex items-center gap-2 px-4 h-9 hover:bg-[#fff4d0] text-[12.5px] text-[#1565c0]"
                        data-testid={`report-${r.replace(/[^a-zA-Z0-9]+/g, "-")}`}
                      >
                        <FileText className="size-3.5 text-[#c89b3c]" />
                        <span className="underline">{r}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "Daily Finance Reports" && (
          <div className="max-w-4xl">
            <div className="border border-[#c8c0a8] bg-white p-4">
              <h3 className="text-[14px] font-semibold mb-2">Daily Finance Reports</h3>
              <ul className="space-y-1 text-[12.5px] text-[#1565c0]">
                {["DailyInvoiceLedger", "DailyCashIn", "DailyAgedReceivables", "DailyForeignExchangeImpact"].map((r) => (
                  <li key={r} className="flex items-center gap-2 hover:bg-[#fff4d0] px-1 rounded-sm cursor-pointer">
                    <FileText className="size-3.5 text-[#c89b3c]" />
                    <span className="underline">{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
