import React from "react";

/**
 * Full study detail viewer with sections matching the SQL aggregate:
 *   - Header (Studies)
 *   - Clients (StudiesClients)
 *   - Countries (StudiesCountries)
 *   - Analytical Units (StudiesAnalyticalUnits)
 *   - Audits + Findings (Local_Audits / Local_AuditsFindings)
 *   - Deviations
 *   - Samples
 */
function Section({ title, count, children }) {
  return (
    <div className="border border-[#c8c0a8] bg-white">
      <div className="px-3 h-7 flex items-center bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800">
        <span>{title}</span>
        {count !== undefined && (
          <span className="ml-2 mono text-[11px] text-slate-500">({count})</span>
        )}
      </div>
      <div>{children}</div>
    </div>
  );
}

function MiniTable({ headers, rows, mono = [], empty = "—" }) {
  if (!rows || rows.length === 0) {
    return <div className="p-3 text-[12px] italic text-slate-500">{empty}</div>;
  }
  return (
    <table className="grid-table">
      <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((v, j) => (
              <td key={j} className={mono.includes(j) ? "mono" : ""}>{v ?? "—"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function StudyDetailsPanel({ detail }) {
  if (!detail) return null;
  const s = detail.study || {};
  const headerFields = [
    ["Study Code", s.study_code, true],
    ["Title", s.title],
    ["Sponsor Study Code", s.sponsor_study_code, true],
    ["Client Long Reference", s.client_long_ref, true],
    ["Master Sponsor", s.client_name],
    ["Study Type", s.study_type],
    ["Study Pattern", s.study_pattern],
    ["Status", s.status],
    ["Year", s.year, true],
    ["Start Date", s.start_date, true],
    ["End Date", s.end_date, true],
    ["Director", s.director_name || s.director],
    ["Monitor", s.monitor_name || s.monitor],
    ["QA Director", s.qa_director],
    ["Lead Sub-Business Unit", s.lead_sub_business_unit],
    ["Test Facility", s.test_facility, true],
    ["Study Zone", s.study_zone],
    ["GLN Compliance", s.gln_compliance],
    ["Regulatory Classification", s.regulatory_classification],
    ["Estimated Hours", s.estimated_hours, true],
    ["Actual Hours", s.actual_hours, true],
    ["Revenue (EUR)", s.revenue_total != null ? s.revenue_total.toLocaleString() : null, true],
  ];

  return (
    <div className="space-y-3" data-testid="study-details-panel">
      <Section title="Header (Studies)">
        <div className="grid grid-cols-3 gap-x-6 gap-y-1 p-3 text-[12px]">
          {headerFields.map(([label, value, mono]) => (
            <div key={label} className="grid grid-cols-2 border-b border-[#eee8d4] py-1">
              <div className="text-slate-500 uppercase text-[10px] tracking-wider">{label}</div>
              <div className={mono ? "mono text-slate-800" : "text-slate-800"}>{value ?? "—"}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Clients (dbo.StudiesClients)" count={detail.clients?.length}>
        <MiniTable
          headers={["Client Code", "Name", "Role"]}
          rows={(detail.clients || []).map((c) => [c.client_code, c.client_name, c.role])}
          mono={[0]}
          empty="No clients linked to this study."
        />
      </Section>

      <Section title="Countries (dbo.StudiesCountries)" count={detail.countries?.length}>
        <MiniTable
          headers={["ISO2", "Primary"]}
          rows={(detail.countries || []).map((c) => [c.country_iso2, c.is_primary ? "✓" : ""])}
          mono={[0]}
          empty="No countries linked."
        />
      </Section>

      <Section title="Analytical Units (dbo.StudiesAnalyticalUnits)" count={detail.analytical_units?.length}>
        <MiniTable
          headers={["Code", "Name", "Est. Hours"]}
          rows={(detail.analytical_units || []).map((u) => [u.analytical_unit_code, u.analytical_unit_name, u.estimated_hours])}
          mono={[0, 2]}
          empty="No analytical units."
        />
      </Section>

      <Section title="Audits (dbo.Local_Audits)" count={detail.audits?.length}>
        <MiniTable
          headers={["Audit Code", "Category", "Scheduled", "Status", "Findings"]}
          rows={(detail.audits || []).map((a) => [a.audit_code, a.category, a.scheduled_date, a.status, a.findings_count])}
          mono={[0, 2, 4]}
          empty="No audits recorded."
        />
      </Section>

      <Section title="Audit Findings (dbo.Local_AuditsFindings)" count={detail.audit_findings?.length}>
        <MiniTable
          headers={["Audit", "Category", "Description", "Status"]}
          rows={(detail.audit_findings || []).map((f) => [f.audit_code, f.category, f.description, f.status])}
          mono={[0]}
          empty="No findings."
        />
      </Section>

      <Section title="Deviations (dbo.Local_Deviations)" count={detail.deviations?.length}>
        <MiniTable
          headers={["Code", "Category", "Impact", "Status", "Reason"]}
          rows={(detail.deviations || []).map((d) => [d.code, d.category, d.impact, d.status, d.reason])}
          mono={[0]}
          empty="No deviations recorded."
        />
      </Section>

      <Section title="Samples (dbo.SamplesPartners)" count={detail.samples?.length}>
        <MiniTable
          headers={["Sample Code", "Matrix", "Status", "Priority", "Received"]}
          rows={(detail.samples || []).map((sm) => [sm.sample_code, sm.matrix, sm.status, sm.priority, sm.received_on])}
          mono={[0, 4]}
          empty="No samples linked."
        />
      </Section>
    </div>
  );
}
