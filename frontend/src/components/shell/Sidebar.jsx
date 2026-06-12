import React, { useEffect, useState } from "react";
import { api } from "../../lib/api";
import * as Icons from "lucide-react";
import { useSession } from "../../lib/session";
import { useNavigate, useLocation } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";

export default function Sidebar() {
  const [modules, setModules] = useState([]);
  const [openGroups, setOpenGroups] = useState({
    Workspace: true,
    Operations: true,
    Business: true,
    Admin: true,
  });
  const navigate = useNavigate();
  const location = useLocation();
  const { openTab } = useSession();
  const activeKey = location.pathname.split("/")[2] || "home";

  useEffect(() => {
    api.get("/modules").then(({ data }) => setModules(data.modules || []));
  }, []);

  const groups = modules.reduce((acc, m) => {
    acc[m.group] = acc[m.group] || [];
    acc[m.group].push(m);
    return acc;
  }, {});

  return (
    <aside className="w-60 bg-slate-50 border-r border-slate-300 overflow-y-auto shrink-0" data-testid="sidebar">
      <div className="px-3 py-2 border-b border-slate-200">
        <div className="text-[10px] uppercase tracking-wider text-slate-500">Module Navigator</div>
      </div>
      {Object.entries(groups).map(([group, items]) => (
        <div key={group} className="border-b border-slate-200 py-1">
          <button
            onClick={() => setOpenGroups((g) => ({ ...g, [group]: !g[group] }))}
            className="w-full text-left flex items-center gap-1 px-3 py-1 text-[11px] uppercase tracking-wider text-slate-500 hover:bg-slate-100"
            data-testid={`sidebar-group-${group}`}
          >
            {openGroups[group] ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            {group}
          </button>
          {openGroups[group] &&
            items.map((m) => {
              const Icon = Icons[m.icon] || Icons.Circle;
              const isActive = activeKey === m.key;
              return (
                <button
                  key={m.key}
                  onClick={() => {
                    openTab(m.key, m.name);
                    navigate(`/shell/${m.key}`);
                  }}
                  data-testid={`sidebar-nav-${m.key}`}
                  className={`w-full flex items-center gap-2 px-4 py-1.5 text-xs hover:bg-blue-50 ${
                    isActive ? "bg-blue-100 text-[#0056B3] font-medium border-l-2 border-[#0056B3]" : "text-slate-700"
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{m.name}</span>
                </button>
              );
            })}
        </div>
      ))}
    </aside>
  );
}
