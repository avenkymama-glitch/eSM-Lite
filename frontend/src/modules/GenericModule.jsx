import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import SearchPanel from "../components/SearchPanel";
import EsmGrid from "../components/EsmGrid";

const STUB_META = {
  "capacity-planning": {
    title: "Capacity Planning",
    collection: "capacity",
    fields: [{ key: "code", label: "Code" }],
    columns: [
      { key: "code", label: "Code", mono: true, width: 120 },
      { key: "name", label: "Name", width: 200 },
      { key: "created_on", label: "Created", mono: true, width: 160 },
    ],
  },
  "study-templates": {
    title: "Study Templates",
    collection: "study_templates",
    fields: [{ key: "code", label: "Template Code" }],
    columns: [
      { key: "code", label: "Code", mono: true, width: 120 },
      { key: "name", label: "Name", width: 220 },
      { key: "created_on", label: "Created", mono: true, width: 160 },
    ],
  },
  "study-configuration": {
    title: "Study Configuration",
    collection: "study_types",
    fields: [{ key: "code", label: "Type Code" }],
    columns: [
      { key: "code", label: "Code", mono: true, width: 120 },
      { key: "name", label: "Name", width: 220 },
    ],
  },
  "eurofins-websites": {
    title: "Eurofins WebSites",
    collection: "websites",
    fields: [],
    columns: [
      { key: "code", label: "Code", mono: true, width: 120 },
      { key: "name", label: "Name", width: 220 },
    ],
  },
  "hello-world": {
    title: "Hello World",
    collection: "hello",
    fields: [],
    columns: [{ key: "code", label: "Code", mono: true, width: 120 }, { key: "name", label: "Name", width: 200 }],
  },
};

export default function GenericModule({ moduleKey }) {
  const meta = STUB_META[moduleKey] || { title: moduleKey, collection: null, fields: [], columns: [] };
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = (f = {}) => {
    if (!meta.collection) return;
    setLoading(true);
    api.get(`/${meta.collection}/list`, { params: { page_size: 200, q: f.keyword } })
      .then(({ data }) => { setRows(data.items || []); setLoading(false); })
      .catch(() => { setRows([]); setLoading(false); });
  };
  useEffect(refresh, [meta.collection]);

  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid={`generic-${moduleKey}`}>
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Search {meta.title}</h1>
      </div>
      <div className="px-4 space-y-3 pb-4">
        <SearchPanel
          keywordField="keyword"
          keywordExample="Type a code or name"
          fields={meta.fields}
          onSearch={refresh}
          onReset={() => refresh()}
        />
        <EsmGrid testid={`${moduleKey}-grid`} columns={meta.columns} rows={rows} loading={loading} emptyText="No records." />
      </div>
    </div>
  );
}
