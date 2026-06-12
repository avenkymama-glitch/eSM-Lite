import React, { useState } from "react";
import { useSession } from "../../lib/session";
import { useNavigate, useLocation } from "react-router-dom";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import * as Icons from "lucide-react";

const SIDEBAR_MODULES = [
  { key: "home", name: "Home", icon: "Home", color: "#1976d2" },
  { key: "audit-trail", name: "Audit Trail", icon: "ShieldCheck", color: "#c89b3c" },
  { key: "dashboard", name: "Dashboard", icon: "LayoutDashboard", color: "#1f3d5e" },
  { key: "finance", name: "Finance", icon: "Banknote", color: "#388e3c" },
  { key: "project-management", name: "Project Management", icon: "FolderKanban", color: "#7b1fa2" },
  { key: "reports", name: "Reports", icon: "FileBarChart", color: "#e65100" },
  { key: "hello-world", name: "Hello world", icon: "Sparkles", color: "#0288d1" },
  { key: "study-clients", name: "Study Clients", icon: "Users", color: "#5d4037" },
  { key: "eurofins-websites", name: "Eurofins Web Site", icon: "Globe", color: "#0277bd" },
  { key: "materials", name: "Materials", icon: "Beaker", color: "#d32f2f" },
  { key: "weighing-session", name: "Weighing Sessions", icon: "Scale", color: "#455a64" },
  { key: "specimen-management", name: "Specimen Management", icon: "TestTube", color: "#00838f" },
  { key: "storage-shipment", name: "Storage and Shipments", icon: "PackageOpen", color: "#5d4037" },
  { key: "capacity-planning", name: "Capacity Planning", icon: "CalendarRange", color: "#6a1b9a" },
  { key: "studies-activities", name: "Studies & Activities", icon: "FlaskConical", color: "#1565c0" },
  { key: "study-templates", name: "Study Templates", icon: "FileText", color: "#37474f" },
  { key: "study-configuration", name: "Study Configuration", icon: "Settings2", color: "#37474f" },
  { key: "timesheet", name: "Timesheet", icon: "Clock", color: "#558b2f" },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { setActiveModule } = useSession();
  const activeKey = location.pathname.split("/")[2] || "home";

  const activeModule = SIDEBAR_MODULES.find((m) => m.key === activeKey);

  const click = (m) => {
    setActiveModule(m.key);
    navigate(`/shell/${m.key}`);
  };

  if (collapsed) {
    return (
      <aside className="w-10 bg-white border-r border-[#dcd5c0] shrink-0 flex flex-col" data-testid="sidebar-collapsed">
        <div className="sidebar-header !px-0 justify-center">
          <button onClick={() => setCollapsed(false)} className="p-1 hover:bg-[#fff4d0] rounded-sm" data-testid="sidebar-expand">
            <ChevronsRight className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {SIDEBAR_MODULES.map((m) => {
            const Icon = Icons[m.icon] || Icons.Circle;
            const isActive = activeKey === m.key;
            return (
              <button
                key={m.key}
                onClick={() => click(m)}
                title={m.name}
                data-testid={`sidebar-icon-${m.key}`}
                className={`w-full h-9 grid place-items-center hover:bg-[#fff4d0] ${
                  isActive ? "bg-[#fff0c4] border-l-[3px] border-[#c89b3c]" : ""
                }`}
              >
                <Icon className="size-4" style={{ color: m.color }} strokeWidth={1.8} />
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-56 bg-white border-r border-[#dcd5c0] shrink-0 flex flex-col" data-testid="sidebar">
      <div className="sidebar-header">
        <span>{activeModule?.name || "Home"}</span>
        <button
          onClick={() => setCollapsed(true)}
          className="p-0.5 hover:bg-[#fff4d0] rounded-sm text-slate-500"
          data-testid="sidebar-collapse"
          title="Collapse"
        >
          <ChevronsLeft className="size-4" />
        </button>
      </div>
      <div className="px-4 py-1.5 text-[11px] text-slate-500 italic">Do you want to…</div>
      <div className="px-3 pb-1.5 text-[11px] text-slate-400 mono">─────</div>
      <div className="flex-1 overflow-y-auto pb-2">
        {SIDEBAR_MODULES.map((m) => {
          const Icon = Icons[m.icon] || Icons.Circle;
          const isActive = activeKey === m.key;
          return (
            <button
              key={m.key}
              onClick={() => click(m)}
              data-testid={`sidebar-nav-${m.key}`}
              className={`sidebar-item w-full text-left ${isActive ? "sidebar-item-active" : ""}`}
            >
              <Icon className="size-4 shrink-0" style={{ color: m.color }} strokeWidth={1.8} />
              <span className="truncate">{m.name}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
