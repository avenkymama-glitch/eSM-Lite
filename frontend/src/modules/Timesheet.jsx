import React, { useEffect, useState } from "react";
import { useSession } from "../lib/session";
import { api } from "../lib/api";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Search, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

function startOfWeek(d) {
  const day = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((day + 6) % 7));
  return monday;
}
function fmt(d) {
  return d.toISOString().slice(0, 10);
}
function dayLabel(d) {
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  return `${String(d.getDate()).padStart(2,"0")}-${months[d.getMonth()]}, ${days[(d.getDay()+6)%7]}`;
}

export default function TimesheetPage() {
  const { session } = useSession();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [display, setDisplay] = useState("Both");
  const [searchOpen, setSearchOpen] = useState(true);
  const [activities, setActivities] = useState([]);
  const [entries, setEntries] = useState({}); // key: `${activityId}|${date}` -> hours

  useEffect(() => {
    api.get("/activities/list", { params: { page_size: 200 } }).then(({ data }) =>
      setActivities((data.items || []).slice(0, 8))
    );
    api.get("/timesheets/list", { params: { page_size: 100 } }).then(({ data }) => {
      const map = {};
      (data.items || []).forEach((t) => {
        if (t.entries) Object.assign(map, t.entries);
      });
      setEntries(map);
    });
  }, [weekStart]);

  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "ts.copy-prev") toast.success("Copied all activities from previous week");
      if (e.detail.key === "ts.my") toast.message("Showing My Timesheets");
      if (e.detail.key === "ts.non-esm") toast.message("Non-eSM Activities filter applied");
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
  const endOfWeek = days[6];
  const weekLabel = `${fmt(weekStart)} to ${fmt(endOfWeek)}`;

  const set = (rowId, dateStr) => (e) => {
    const key = `${rowId}|${dateStr}`;
    setEntries((m) => ({ ...m, [key]: e.target.value }));
  };

  const totalRow = days.map((d) => {
    return activities.reduce((sum, a) => sum + Number(entries[`${a.id}|${fmt(d)}`] || 0), 0);
  });

  const save = async () => {
    try {
      await api.post("/timesheets/create", {
        week_start: fmt(weekStart),
        operator_code: session?.operator?.code,
        total_hours: totalRow.reduce((a, b) => a + b, 0),
        status: "Draft",
        entries,
      });
      toast.success("Timesheet saved");
    } catch (e) {
      toast.error("Save failed");
    }
  };

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="timesheet-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Editing Timesheet</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <div className="border border-[#c8c0a8] bg-white">
          <button onClick={() => setSearchOpen(!searchOpen)} className="w-full flex items-center justify-between px-3 h-7 bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800">
            <span>Search Options</span>
            {searchOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
          {searchOpen && (
            <div className="p-4 space-y-3 text-[12.5px]">
              <div className="flex items-center gap-3">
                <label className="w-32 text-slate-700">Search between</label>
                <div className="inline-flex items-center gap-1 border border-[#c8c0a8] bg-white">
                  <button onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }} className="px-1.5 hover:bg-[#fff4d0]" data-testid="ts-prev-week">
                    <ChevronLeft className="size-3.5" />
                  </button>
                  <span className="px-3 mono">{weekLabel}</span>
                  <button onClick={() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }} className="px-1.5 hover:bg-[#fff4d0]" data-testid="ts-next-week">
                    <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </div>
              <div className="border-t border-[#eee8d4] pt-2">
                <div className="text-[12px] font-semibold mb-1">Filter Options</div>
                <div className="flex items-center gap-2">
                  <label className="text-slate-700">Display Records</label>
                  <select value={display} onChange={(e) => setDisplay(e.target.value)} className="h-7 px-2 border border-[#c8c0a8] bg-white" data-testid="ts-display">
                    <option>Both</option><option>eSM</option><option>Non-eSM</option>
                  </select>
                  <button className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0]" data-testid="ts-filter">
                    <Search className="size-3.5" /> Filter
                  </button>
                  <button onClick={() => setDisplay("Both")} className="px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0]">Reset</button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border border-[#c8c0a8] bg-white overflow-auto">
          <table className="grid-table" data-testid="ts-weekly-grid">
            <thead>
              <tr>
                <th className="w-8 text-center">
                  <Minus className="size-3.5 text-red-600 inline" />
                </th>
                <th className="w-8 text-center"><input type="checkbox" /></th>
                <th style={{ width: 200 }}>Activity</th>
                <th style={{ width: 180 }}>Activity Category</th>
                {days.map((d) => (
                  <th key={d.toISOString()} className="text-center">{dayLabel(d)}</th>
                ))}
                <th className="text-center">Total</th>
              </tr>
            </thead>
            <tbody>
              {activities.map((a) => {
                const rowTotal = days.reduce((sum, d) => sum + Number(entries[`${a.id}|${fmt(d)}`] || 0), 0);
                return (
                  <tr key={a.id}>
                    <td className="text-center"><Minus className="size-3 text-red-500 inline" /></td>
                    <td className="text-center"><input type="checkbox" /></td>
                    <td className="mono">{a.activity_code}</td>
                    <td>{a.name}</td>
                    {days.map((d) => {
                      const k = `${a.id}|${fmt(d)}`;
                      return (
                        <td key={k} className="text-center p-0">
                          <input
                            value={entries[k] || ""}
                            onChange={set(a.id, fmt(d))}
                            className="w-full h-7 px-1 text-center bg-transparent focus:bg-[#fff4d0] focus:outline-none text-[12px] mono"
                            data-testid={`ts-cell-${a.id}-${fmt(d)}`}
                          />
                        </td>
                      );
                    })}
                    <td className="text-center mono font-semibold">{rowTotal || "—"}</td>
                  </tr>
                );
              })}
              <tr className="bg-[#f3eed8] font-semibold">
                <td colSpan={4} className="text-right pr-3">Total</td>
                {totalRow.map((t, i) => <td key={i} className="text-center mono">{t || "—"}</td>)}
                <td className="text-center mono">{totalRow.reduce((a, b) => a + b, 0) || "—"}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={save} className="px-4 h-7 bg-[#4a7cb8] hover:bg-[#3a6ca8] text-white text-[12.5px]" data-testid="ts-save">
            Save Timesheet
          </button>
        </div>
      </div>
    </div>
  );
}
