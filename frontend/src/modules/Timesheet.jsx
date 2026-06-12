import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import EsmGrid from "../components/EsmGrid";
import NewRecordDialog from "../components/NewRecordDialog";
import { toast } from "sonner";

export default function TimesheetPage() {
  const { session } = useSession();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);

  const refresh = () => {
    setLoading(true);
    api.get("/timesheets/list", { params: { page_size: 500 } }).then(({ data }) => {
      setRows(data.items || []);
      setLoading(false);
    });
  };
  useEffect(refresh, []);
  useEffect(() => {
    const h = (e) => {
      if (e.detail.key === "ts.new") setNewOpen(true);
      if (e.detail.key === "ts.submit") toast.success("Week submitted for approval");
      if (e.detail.key === "ts.approve") toast.success("Timesheet approved");
    };
    document.addEventListener("esm:action", h);
    return () => document.removeEventListener("esm:action", h);
  });

  const columns = [
    { key: "week_start", label: "Week Starting", mono: true, width: 140 },
    { key: "operator_code", label: "Operator", mono: true, width: 100 },
    { key: "total_hours", label: "Total Hours", mono: true, width: 110 },
    { key: "status", label: "Status", width: 120 },
    { key: "created_on", label: "Created", mono: true, width: 180, render: (r) => r.created_on?.slice(0, 16) },
  ];

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="timesheet-page">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">My Timesheets</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <EsmGrid testid="timesheets-grid" columns={columns} rows={rows} loading={loading} />
      </div>
      <NewRecordDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        title="New Timesheet Entry"
        collection="timesheets"
        defaults={{ operator_code: session?.operator?.code, status: "Draft" }}
        fields={[
          { key: "week_start", label: "Week Start (Mon)", type: "date", required: true },
          { key: "operator_code", label: "Operator", placeholder: session?.operator?.code },
          { key: "total_hours", label: "Total Hours", type: "number" },
          { key: "status", label: "Status", type: "select", options: ["Draft", "Submitted", "Approved"] },
        ]}
        onSaved={() => refresh()}
      />
    </div>
  );
}
