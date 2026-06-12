import React, { useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { api } from "../../lib/api";

export default function WorkspaceTabs() {
  const { tabs, activeTab, setActiveTab, closeTab } = useSession();
  const navigate = useNavigate();
  return (
    <div className="h-9 bg-slate-100 border-b border-slate-300 flex items-end px-2 gap-0.5 overflow-x-auto shrink-0">
      {tabs.map((t) => (
        <div
          key={t.key}
          onClick={() => {
            setActiveTab(t.key);
            navigate(`/shell/${t.key}`);
          }}
          className={`workspace-tab ${
            activeTab === t.key ? "workspace-tab-active" : "workspace-tab-inactive"
          }`}
          data-testid={`workspace-tab-${t.key}`}
        >
          <span className="truncate">{t.label}</span>
          {t.key !== "home" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                closeTab(t.key);
              }}
              className="text-slate-400 hover:text-slate-900 ml-1"
              data-testid={`workspace-tab-close-${t.key}`}
            >
              <X className="size-3" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function StatusBar() {
  const { session } = useSession();
  const [recent, setRecent] = useState([]);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const refresh = () =>
      api.get("/audit-trail/recent", { params: { limit: 3 } })
        .then(({ data }) => {
          setRecent(data.items || []);
          setOnline(true);
        })
        .catch(() => setOnline(false));
    refresh();
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="h-7 bg-slate-900 text-slate-300 text-[11px] flex items-center justify-between px-3 shrink-0 mono" data-testid="status-bar">
      <div className="flex items-center gap-4">
        <span className={`inline-flex items-center gap-1.5 ${online ? "text-emerald-400" : "text-red-400"}`}>
          <span className={`inline-block size-1.5 rounded-full ${online ? "bg-emerald-400" : "bg-red-400"} animate-pulse`} />
          {online ? "Connected" : "Offline"}
        </span>
        <span className="text-slate-500">|</span>
        <span>{session?.environment} · {session?.db_name}</span>
        <span className="text-slate-500">|</span>
        <span>{session?.operator?.code} @ {session?.business_unit?.code}</span>
      </div>
      <div className="flex items-center gap-3 truncate max-w-[60%]">
        <span className="text-slate-500 uppercase tracking-wider text-[10px]">Audit</span>
        {recent.map((r) => (
          <span key={r.id} className="truncate">
            {r.action} · {r.module} · <span className="text-slate-500">{r.operator_code}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
