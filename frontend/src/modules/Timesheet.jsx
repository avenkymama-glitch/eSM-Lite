import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Card } from "../components/ui/card";

export default function TimesheetPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get("/timesheets/list", { params: { page_size: 100 } }).then(({ data }) => setRows(data.items));
  }, []);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <div className="h-full overflow-auto p-6" data-testid="timesheet-page">
      <h2 className="text-lg font-semibold mb-2">My Timesheet — Week of 2026-02-10</h2>
      <p className="text-sm text-slate-500 mb-4">Hours per day, per activity. Click any cell to edit.</p>
      <Card className="p-0 rounded-sm overflow-hidden">
        <table className="grid-table">
          <thead>
            <tr>
              <th>Activity</th>
              {days.map((d) => <th key={d} className="text-center">{d}</th>)}
              <th className="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {["S2026-2001 · Field Phase", "S2026-2002 · Lab Analysis", "S2026-2003 · Report"].map((act, i) => {
              const vals = days.map((_, j) => (i === 2 && j > 4 ? 0 : Math.max(0, 8 - i - (j > 4 ? 8 : 0))));
              return (
                <tr key={act}>
                  <td className="mono">{act}</td>
                  {vals.map((v, j) => (
                    <td key={j} className="text-center mono">{v}</td>
                  ))}
                  <td className="text-right font-semibold mono">{vals.reduce((a, b) => a + b, 0)}</td>
                </tr>
              );
            })}
            <tr className="bg-slate-100 font-semibold">
              <td>Total</td>
              {days.map((_, j) => (
                <td key={j} className="text-center mono">{j > 4 ? 0 : 8}</td>
              ))}
              <td className="text-right mono">40</td>
            </tr>
          </tbody>
        </table>
      </Card>
      <div className="mt-6">
        <h3 className="text-sm font-semibold mb-2">Submitted Weeks</h3>
        <table className="grid-table">
          <thead><tr><th>Week</th><th>Operator</th><th>Hours</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.week_start}</td>
                <td className="mono">{r.operator_code}</td>
                <td className="mono">{r.total_hours}h</td>
                <td>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
