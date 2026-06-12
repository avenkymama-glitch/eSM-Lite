import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { ChevronUp, ChevronDown, RotateCw } from "lucide-react";

function Pane({ title, headers, rows, render, testid }) {
  return (
    <div className="border border-[#c8c0a8] bg-white flex flex-col min-h-0" data-testid={testid}>
      <div className="px-3 h-7 bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800 flex items-center">
        {title}
      </div>
      <div className="flex-1 overflow-auto">
        <table className="grid-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((r) => render(r))}
            {rows && rows.length === 0 && (
              <tr><td colSpan={headers.length} className="text-center text-slate-500 py-6 italic">No items.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [view, setView] = useState("Ecotox Study Director");
  const [limit, setLimit] = useState(300);
  const [data, setData] = useState({});
  const [configOpen, setConfigOpen] = useState(true);

  const refresh = () => {
    api.get("/dashboard/user-view").then(({ data }) => setData(data));
  };
  useEffect(refresh, []);

  return (
    <div className="h-full flex flex-col workspace" data-testid="dashboard-page">
      <div className="px-4 pt-3 pb-2 flex items-center gap-4 border-b border-[#c8c0a8]">
        <div className="flex items-center gap-2">
          <label className="text-[12px] text-slate-700">Dashboard View:</label>
          <select
            value={view}
            onChange={(e) => setView(e.target.value)}
            className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px]"
            data-testid="dashboard-view"
          >
            <option>Ecotox Study Director</option>
            <option>Quality Manager</option>
            <option>Lab Technician</option>
            <option>Finance Officer</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[12px] text-slate-700 text-[#1565c0]">Number of results to be displayed:</label>
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(parseInt(e.target.value || "0", 10))}
            className="h-7 w-20 px-2 border border-[#c8c0a8] text-[12.5px] mono"
            data-testid="dashboard-limit"
          />
          <button onClick={refresh} className="p-1 hover:bg-[#fff4d0] rounded-sm" data-testid="dashboard-refresh">
            <RotateCw className="size-3.5 text-[#1565c0]" />
          </button>
        </div>
        <div className="flex-1" />
        <button className="px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]" data-testid="dashboard-restore">
          Restore Default Layout
        </button>
      </div>

      <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-2 p-2 min-h-0">
        <Pane
          title="My active studies"
          testid="pane-my-active-studies"
          headers={["Study Code", "Test System", "Study Title"]}
          rows={data.my_active_studies}
          render={(r) => (
            <tr key={r.id}>
              <td className="mono">{r.study_code}</td>
              <td>{r.study_type}</td>
              <td>{r.title}</td>
            </tr>
          )}
        />
        <Pane
          title="Activities planned today"
          testid="pane-activities-today"
          headers={["Activity", "Study Code", "Test System", "Activity Name"]}
          rows={data.activities_today}
          render={(r) => (
            <tr key={r.id}>
              <td className="mono">{r.activity_code}</td>
              <td className="mono">{r.study_code}</td>
              <td>—</td>
              <td>{r.name}</td>
            </tr>
          )}
        />
        <Pane
          title="Activities planned during the 7 next days"
          testid="pane-activities-7-days"
          headers={["Activity", "Study Code", "Test System", "Activity Name", "Earliest"]}
          rows={data.activities_next_7_days}
          render={(r) => (
            <tr key={r.id}>
              <td className="mono">{r.activity_code}</td>
              <td className="mono">{r.study_code}</td>
              <td>—</td>
              <td>{r.name}</td>
              <td className="mono">{r.start_date}</td>
            </tr>
          )}
        />
        <Pane
          title="My overdue activities"
          testid="pane-my-overdue"
          headers={["Activity", "Study Code", "Test System", "Activity Name", "Earliest"]}
          rows={data.my_overdue_activities}
          render={(r) => (
            <tr key={r.id}>
              <td className="mono">{r.activity_code}</td>
              <td className="mono">{r.study_code}</td>
              <td>—</td>
              <td>{r.name}</td>
              <td className="mono text-red-700">{r.end_date}</td>
            </tr>
          )}
        />
      </div>
    </div>
  );
}
