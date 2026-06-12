import React, { useState, useEffect } from "react";
import { useSession } from "../../lib/session";
import { useNavigate } from "react-router-dom";
import {
  FlaskConical,
  Bell,
  Search,
  User,
  ChevronDown,
  LogOut,
  Settings,
} from "lucide-react";
import { Input } from "../ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { api } from "../../lib/api";

const RIBBON_BUTTONS = {
  home: [
    { group: "Workspace", items: [["Refresh", "RotateCw"], ["Profile", "User"], ["Logout", "LogOut"]] },
  ],
  "studies-activities": [
    { group: "Studies", items: [["New Study", "Plus"], ["Edit", "Pencil"], ["Close", "X"], ["Archive", "Archive"]] },
    { group: "Documents", items: [["Print Report", "Printer"], ["Export Excel", "FileSpreadsheet"]] },
    { group: "Records", items: [["Add Activity", "ListPlus"], ["Log Deviation", "AlertTriangle"], ["Audit Trail", "ShieldCheck"]] },
  ],
  finance: [
    { group: "Contracts", items: [["New Contract", "FilePlus"], ["Link Study", "Link"]] },
    { group: "Invoicing", items: [["Generate Invoice", "Receipt"], ["Approve", "CheckCheck"], ["Export Axapta", "Upload"]] },
    { group: "Reports", items: [["WIP Report", "FileBarChart"], ["Export PDF", "FileDown"]] },
  ],
  "specimen-management": [
    { group: "Samples", items: [["Register", "Plus"], ["Print Label", "Tag"], ["Split", "Split"], ["Archive", "Archive"]] },
  ],
  "storage-shipment": [
    { group: "Shipment", items: [["Create", "PackagePlus"], ["Add Container", "Package"], ["Track", "MapPin"], ["Manifest", "FileText"]] },
  ],
  materials: [
    { group: "Materials", items: [["Add Material", "Plus"], ["Edit Batch", "Pencil"], ["View SDS", "FileText"], ["Print Label", "Tag"]] },
  ],
  "study-clients": [
    { group: "Clients", items: [["New Client", "UserPlus"], ["Edit", "Pencil"], ["Merge", "Combine"], ["Add Contact", "Contact"]] },
  ],
  timesheet: [
    { group: "Timesheet", items: [["Add Entry", "Plus"], ["Submit Week", "Send"], ["Approve", "CheckCheck"]] },
  ],
  "audit-trail": [
    { group: "Filter", items: [["By Date", "Calendar"], ["By User", "User"], ["Export CSV", "FileDown"]] },
  ],
  reports: [
    { group: "Reports", items: [["Run", "Play"], ["Schedule", "CalendarClock"], ["Download PDF", "FileDown"]] },
  ],
  dashboard: [{ group: "View", items: [["Refresh", "RotateCw"], ["Change Period", "Calendar"], ["Export", "FileDown"]] }],
  default: [{ group: "Actions", items: [["New", "Plus"], ["Edit", "Pencil"], ["Delete", "Trash"], ["Refresh", "RotateCw"]] }],
};

import * as Icons from "lucide-react";

function RibbonButton({ label, icon }) {
  const Icon = Icons[icon] || Icons.Circle;
  return (
    <button className="ribbon-button" data-testid={`ribbon-btn-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <Icon className="size-5 text-[#0056B3]" />
      <span>{label}</span>
    </button>
  );
}

export default function RibbonBar({ activeModule }) {
  const { session, logout, activeTab } = useSession();
  const navigate = useNavigate();
  const [globalQ, setGlobalQ] = useState("");
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (!globalQ || globalQ.length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      api.get("/search/global", { params: { q: globalQ } }).then(({ data }) => {
        setResults(data.results || []);
        setShowResults(true);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [globalQ]);

  const env = session?.environment || "DEV";
  const groups = RIBBON_BUTTONS[activeTab] || RIBBON_BUTTONS[activeModule] || RIBBON_BUTTONS.default;

  return (
    <div className="border-b border-slate-300 bg-slate-50 shrink-0">
      {/* Top context bar */}
      <div className="h-8 bg-slate-200 border-b border-slate-300 flex items-center justify-between px-3 text-xs">
        <div className="flex items-center gap-2">
          <div className="h-5 w-5 rounded-sm bg-[#0056B3] grid place-items-center">
            <FlaskConical className="size-3 text-white" />
          </div>
          <span className="font-semibold text-slate-800">Eurofins eSM</span>
          <span className="text-slate-400">·</span>
          <span className={`px-1.5 py-0.5 border rounded-sm mono tag-env-${env}`} data-testid="ctx-env">
            {env}
          </span>
          <span className="text-slate-500 mono" data-testid="ctx-db">
            {session?.db_name || "—"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="size-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={globalQ}
              onChange={(e) => setGlobalQ(e.target.value)}
              onBlur={() => setTimeout(() => setShowResults(false), 200)}
              onFocus={() => globalQ && setShowResults(true)}
              placeholder="Global search…"
              className="h-6 pl-7 text-xs w-72 bg-white"
              data-testid="global-search-input"
            />
            {showResults && results.length > 0 && (
              <div className="absolute top-7 left-0 right-0 z-50 bg-white border border-slate-300 rounded-sm shadow-lg max-h-80 overflow-auto">
                {results.map((r, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      const map = {
                        Studies: "studies-activities",
                        Clients: "study-clients",
                        Materials: "materials",
                        Samples: "specimen-management",
                        Invoices: "finance",
                        Contracts: "finance",
                      };
                      navigate(`/shell/${map[r.module] || "home"}`);
                      setShowResults(false);
                    }}
                    className="px-3 py-1.5 hover:bg-slate-100 cursor-pointer text-xs border-b border-slate-100"
                    data-testid={`global-result-${i}`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="mono text-[#0056B3]">{r.code}</span> · {r.title}
                      </div>
                      <span className="text-[10px] text-slate-500 uppercase">{r.module}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <Bell className="size-4 text-slate-600 cursor-pointer hover:text-slate-900" data-testid="notifications-icon" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 text-xs hover:bg-slate-100 px-2 py-0.5 rounded-sm" data-testid="user-menu">
                <div className="h-5 w-5 rounded-full bg-[#0056B3] text-white grid place-items-center text-[10px] font-semibold">
                  {session?.operator?.name?.[0] || "U"}
                </div>
                <span className="font-medium">{session?.operator?.name}</span>
                <span className="text-slate-500 mono">({session?.operator?.code})</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">{session?.business_unit?.code}</span>
                <ChevronDown className="size-3 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{session?.operator?.name}</DropdownMenuLabel>
              <DropdownMenuItem className="text-xs text-slate-500 mono">{session?.operator?.email}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem data-testid="menu-profile">
                <User className="size-3.5 mr-2" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Settings className="size-3.5 mr-2" /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} data-testid="menu-logout">
                <LogOut className="size-3.5 mr-2" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Ribbon Groups */}
      <div className="flex items-stretch h-[72px] px-2">
        {groups.map((g) => (
          <div key={g.group} className="flex flex-col items-stretch border-r border-slate-300 px-2 py-1">
            <div className="flex items-center gap-1 flex-1">
              {g.items.map(([label, icon]) => (
                <RibbonButton key={label} label={label} icon={icon} />
              ))}
            </div>
            <div className="text-[10px] text-slate-500 text-center mt-0.5 uppercase tracking-wider">{g.group}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
