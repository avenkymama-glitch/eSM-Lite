import React, { useState } from "react";
import { ChevronDown, ChevronUp, Search, RotateCcw } from "lucide-react";

/**
 * Classic eSM search panel: collapsible "Search Options" + collapsible "Other Criteria",
 * with Search and Reset buttons on the right.
 *
 * Props:
 *   fields: [{ key, label, type: "text"|"select"|"date", options?: [{value,label}], placeholder? }]
 *   onSearch(values): called with the form state
 *   onReset(): clears state
 *   keywordField (optional): a single big "Keyword:" field above the rest
 *   keywordExample (optional): hint text shown under keyword
 */
export default function SearchPanel({
  fields,
  onSearch,
  onReset,
  keywordField,
  keywordExample,
  defaultExpanded = true,
}) {
  const [values, setValues] = useState({});
  const [searchOpen, setSearchOpen] = useState(defaultExpanded);
  const [otherOpen, setOtherOpen] = useState(false);

  const set = (k) => (e) =>
    setValues((v) => ({ ...v, [k]: e?.target ? e.target.value : e }));

  const reset = () => {
    setValues({});
    onReset?.();
  };

  return (
    <div className="border border-[#c8c0a8] bg-white">
      {/* Search Options bar */}
      <button
        onClick={() => setSearchOpen(!searchOpen)}
        className="w-full flex items-center justify-between px-3 h-7 bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800"
        data-testid="search-panel-toggle"
      >
        <span>Search Options</span>
        {searchOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
      </button>

      {searchOpen && (
        <div className="p-4">
          {keywordField && (
            <div className="mb-3">
              <div className="flex items-center gap-3">
                <label className="text-[12px] text-slate-700 w-20 shrink-0">Keyword:</label>
                <input
                  value={values[keywordField] || ""}
                  onChange={set(keywordField)}
                  className="flex-1 h-7 px-2 border border-[#c8c0a8] text-[12.5px] mono focus:outline-none focus:border-[#4a7cb8]"
                  data-testid="search-keyword"
                />
                <button
                  onClick={() => onSearch?.(values)}
                  className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]"
                  data-testid="search-keyword-go"
                >
                  <Search className="size-3.5" /> Search
                </button>
              </div>
              {keywordExample && (
                <div className="text-[11px] text-slate-500 mt-1 italic ml-[92px]">{keywordExample}</div>
              )}
              <div className="mt-3 flex justify-end">
                <button
                  onClick={reset}
                  className="inline-flex items-center gap-1 px-3 h-6 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[11.5px]"
                  data-testid="search-keyword-reset"
                >
                  Reset
                </button>
              </div>
            </div>
          )}

          {fields.length > 0 && (
            <>
              {keywordField && (
                <button
                  onClick={() => setOtherOpen(!otherOpen)}
                  className="w-full flex items-center justify-between px-3 h-7 bg-[#dfe7f2] border border-[#c8c0a8] text-[12px] font-semibold text-slate-800 mb-3"
                  data-testid="other-criteria-toggle"
                >
                  <span>Other Criteria</span>
                  {otherOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </button>
              )}
              {(otherOpen || !keywordField) && (
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 items-center">
                  {fields.map((f) => (
                    <div key={f.key} className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <label className="text-[12px] text-slate-700">{f.label}</label>
                      {f.type === "select" ? (
                        <select
                          value={values[f.key] || ""}
                          onChange={set(f.key)}
                          className="h-7 px-2 border border-[#c8c0a8] bg-white text-[12.5px] focus:outline-none focus:border-[#4a7cb8]"
                          data-testid={`search-${f.key}`}
                        >
                          <option value="">(Any)</option>
                          {(f.options || []).map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={f.type === "date" ? "date" : "text"}
                          value={values[f.key] || ""}
                          onChange={set(f.key)}
                          placeholder={f.placeholder || ""}
                          className="h-7 px-2 border border-[#c8c0a8] text-[12.5px] mono focus:outline-none focus:border-[#4a7cb8]"
                          data-testid={`search-${f.key}`}
                        />
                      )}
                    </div>
                  ))}
                  <div className="col-span-full flex justify-end gap-2 mt-2">
                    <button
                      onClick={() => onSearch?.(values)}
                      className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]"
                      data-testid="search-go"
                    >
                      <Search className="size-3.5" /> Search
                    </button>
                    <button
                      onClick={reset}
                      className="inline-flex items-center gap-1 px-3 h-7 border border-[#c8c0a8] bg-white hover:bg-[#fff4d0] text-[12px]"
                      data-testid="search-reset"
                    >
                      <RotateCcw className="size-3.5" /> Reset
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
