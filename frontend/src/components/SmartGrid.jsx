import React, { useState, useMemo } from "react";
import { ChevronDown, ChevronUp, Filter, Download, Search } from "lucide-react";
import { Input } from "../components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../components/ui/tooltip";

export default function SmartGrid({
  columns,
  rows,
  loading,
  onRowClick,
  facets = [],
  initialSort,
  testid = "smart-grid",
}) {
  const [sort, setSort] = useState(initialSort || { key: null, dir: "asc" });
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [openFilter, setOpenFilter] = useState(null);
  const [facetSel, setFacetSel] = useState({});
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let out = rows || [];
    if (search) {
      const q = search.toLowerCase();
      out = out.filter((r) =>
        columns.some((c) => String(r[c.key] ?? "").toLowerCase().includes(q))
      );
    }
    Object.entries(filters).forEach(([k, v]) => {
      if (v) out = out.filter((r) => String(r[k] ?? "").toLowerCase().includes(v.toLowerCase()));
    });
    Object.entries(facetSel).forEach(([k, vals]) => {
      if (vals && vals.length) out = out.filter((r) => vals.includes(r[k]));
    });
    if (sort.key) {
      out = [...out].sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        if (av == null) return 1;
        if (bv == null) return -1;
        const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return out;
  }, [rows, columns, filters, sort, facetSel, search]);

  const total = filtered.length;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const facetValues = useMemo(() => {
    const out = {};
    facets.forEach((f) => {
      out[f.key] = Array.from(new Set((rows || []).map((r) => r[f.key]).filter(Boolean)));
    });
    return out;
  }, [rows, facets]);

  const toggleFacet = (key, val) => {
    setFacetSel((prev) => {
      const cur = prev[key] || [];
      return { ...prev, [key]: cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val] };
    });
    setPage(1);
  };

  const exportCsv = () => {
    const csv = [
      columns.map((c) => c.label).join(","),
      ...filtered.map((r) => columns.map((c) => JSON.stringify(r[c.key] ?? "")).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${testid}.csv`;
    a.click();
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-full" data-testid={testid}>
        {facets.length > 0 && (
          <aside className="w-52 border-r border-slate-200 bg-slate-50 p-3 overflow-y-auto text-xs shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2">Filters</div>
            {facets.map((f) => (
              <div key={f.key} className="mb-3">
                <div className="font-medium text-slate-700 mb-1">{f.label}</div>
                <div className="space-y-1">
                  {(facetValues[f.key] || []).slice(0, 8).map((v) => (
                    <label key={v} className="flex items-center gap-2 cursor-pointer hover:text-slate-900">
                      <input
                        type="checkbox"
                        checked={(facetSel[f.key] || []).includes(v)}
                        onChange={() => toggleFacet(f.key, v)}
                        data-testid={`facet-${f.key}-${v}`}
                      />
                      <span className="truncate">{v}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </aside>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between h-10 px-3 border-b border-slate-200 bg-white gap-2">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <Search className="size-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search this list…"
                className="h-7 text-xs"
                data-testid={`${testid}-search`}
              />
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="mono">{total} rows</span>
              <button
                onClick={exportCsv}
                className="ribbon-button !flex-row !min-w-0 px-2 py-1"
                data-testid={`${testid}-export`}
              >
                <Download className="size-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            <table className="grid-table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} style={{ width: c.width }}>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            setSort((s) => ({
                              key: c.key,
                              dir: s.key === c.key && s.dir === "asc" ? "desc" : "asc",
                            }))
                          }
                          className="flex items-center gap-1 hover:text-[#0056B3]"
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
                        <Input
                          autoFocus
                          value={filters[c.key] || ""}
                          onChange={(e) => {
                            setFilters((f) => ({ ...f, [c.key]: e.target.value }));
                            setPage(1);
                          }}
                          placeholder="contains…"
                          className="h-6 mt-1 text-xs"
                        />
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={columns.length} className="text-center text-slate-500 py-8">
                      Loading…
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="text-center text-slate-500 py-8">
                      No records.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((r, idx) => (
                    <tr
                      key={r.id || idx}
                      onClick={() => onRowClick?.(r)}
                      className="cursor-pointer"
                      data-testid={`${testid}-row-${idx}`}
                    >
                      {columns.map((c) => {
                        const v = c.render ? c.render(r) : r[c.key];
                        const text = typeof v === "string" || typeof v === "number" ? String(v) : null;
                        return (
                          <td key={c.key} className={c.mono ? "mono" : ""}>
                            {text ? (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="truncate block max-w-[280px]">{v}</span>
                                </TooltipTrigger>
                                <TooltipContent side="top">{v}</TooltipContent>
                              </Tooltip>
                            ) : (
                              v
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="h-8 px-3 flex items-center justify-between border-t border-slate-200 bg-slate-50 text-xs">
            <div className="text-slate-500 mono">
              Page {page} / {pages}
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage(1)}
                className="px-2 disabled:opacity-30"
                data-testid={`${testid}-page-first`}
              >
                ⏮
              </button>
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="px-2 disabled:opacity-30"
                data-testid={`${testid}-page-prev`}
              >
                ‹
              </button>
              <button
                disabled={page === pages}
                onClick={() => setPage(page + 1)}
                className="px-2 disabled:opacity-30"
                data-testid={`${testid}-page-next`}
              >
                ›
              </button>
              <button
                disabled={page === pages}
                onClick={() => setPage(pages)}
                className="px-2 disabled:opacity-30"
                data-testid={`${testid}-page-last`}
              >
                ⏭
              </button>
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
