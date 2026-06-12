import React, { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useSession } from "../../lib/session";

export function StatusBar() {
  const { session } = useSession();
  const [recent, setRecent] = useState([]);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const refresh = () =>
      api
        .get("/audit-trail/recent", { params: { limit: 3 } })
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
    <div
      className="h-6 bg-[#e8e2d0] border-t border-[#c8c0a8] text-[11px] text-slate-700 flex items-center justify-between px-3 shrink-0"
      data-testid="status-bar"
    >
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center gap-1 ${online ? "text-emerald-700" : "text-red-700"}`}>
          <span className={`inline-block size-1.5 rounded-full ${online ? "bg-emerald-500" : "bg-red-500"}`} />
          {online ? "Connected" : "Offline"}
        </span>
        <span className="text-slate-400">|</span>
        <span className="mono">{session?.environment} · {session?.db_name}</span>
        <span className="text-slate-400">|</span>
        <span className="mono">{session?.operator?.code} @ {session?.business_unit?.code}</span>
      </div>
      <div className="flex items-center gap-3 truncate max-w-[55%]">
        <span className="text-slate-500 uppercase tracking-wider text-[10px]">Audit</span>
        {recent.map((r) => (
          <span key={r.id} className="truncate mono">
            {r.action} · {r.module}
          </span>
        ))}
      </div>
    </div>
  );
}
