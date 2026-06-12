import React, { useState } from "react";
import { ChevronDown, ChevronUp, Filter } from "lucide-react";

/**
 * Classic eSM grid:
 *   - "Drag a column header here to group by that column." pill
 *   - per-column filter (click filter icon to type filter)
 *   - sortable columns
 *   - row click triggers onRowClick
 *   - empty state
 */
export default function EsmGrid({ columns, rows, onRowClick, loading, testid = "esm-grid", emptyText = "No records." }) {
  const [sort, setSort] = useState({ key: null, dir: "asc" });
  const [filters, setFilters] = useState({});
  const [openFilter, setOpenFilter] = useState(null);

  const filtered = (rows || []).filter((r) =>
    Object.entries(filters).every(
      ([k, v]) => !v || String(r[k] ?? "").toLowerCase().includes(v.toLowerCase())
    )
  );
  const sorted = sort.key
    ? [...filtered].sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        const cmp = String(av ?? "").localeCompare(String(bv ?? ""), undefined, { numeric: true });
        return sort.dir === "asc" ? cmp : -cmp;
      })
    : filtered;

  return (
    <div className="border border-[#c8c0a8] bg-white" data-testid={testid}>
      <div className="px-3 py-1 bg-[#f3eed8] border-b border-[#c8c0a8] text-[11px] text-slate-500">
        Drag a column header here to group by that column.
      </div>
      <div className="overflow-auto" style={{ maxHeight: "calc(100vh - 380px)" }}>
        <table className="grid-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} style={{ width: c.width }}>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      onClick={() =>
                        setSort((s) => ({ key: c.key, dir: s.key === c.key && s.dir === "asc" ? "desc" : "asc" }))
                      }
                      className="flex items-center gap-1 hover:text-[#4a7cb8] text-left"
                      data-testid={`${testid}-sort-${c.key}`}
                    >
                      {c.label}
                      {sort.key === c.key &&
                        (sort.dir === "asc" ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />)}
                    </button>
                    <button
                      onClick={() => setOpenFilter(openFilter === c.key ? null : c.key)}
                      className="opacity-50 hover:opacity-100"
                      data-testid={`${testid}-filter-${c.key}`}
                    >
                      <Filter className="size-3" />
                    </button>
                  </div>
                  {openFilter === c.key && (
                    <input
                      autoFocus
                      value={filters[c.key] || ""}
                      onChange={(e) => setFilters((f) => ({ ...f, [c.key]: e.target.value }))}
                      placeholder="contains…"
                      className="h-6 mt-1 w-full px-1 border border-[#c8c0a8] text-[11px] font-normal"
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columns.length} className="text-center text-slate-500 py-8">Loading…</td></tr>
            ) : sorted.length === 0 ? (
              <tr><td colSpan={columns.length} className="text-center text-slate-500 py-12 italic">{emptyText}</td></tr>
            ) : (
              sorted.map((r, idx) => (
                <tr
                  key={r.id || idx}
                  onClick={() => onRowClick?.(r)}
                  className="cursor-pointer"
                  data-testid={`${testid}-row-${idx}`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={c.mono ? "mono" : ""}>
                      {c.render ? c.render(r) : r[c.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
