import React, { useState, useMemo } from "react";
import { ChevronRight, ChevronDown, FlaskConical, ListTree } from "lucide-react";

/**
 * Renders a hierarchical activity tree:
 *   Study (root) → Activities by parent_code chain.
 * Props: study (object), activities (array with parent_code/parent_id, level)
 */
export default function ActivityTree({ study, activities, onActivityClick }) {
  const [collapsed, setCollapsed] = useState(new Set());

  const tree = useMemo(() => {
    const byParent = new Map();
    activities.forEach((a) => {
      const key = a.parent_code || "__root__";
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(a);
    });
    return byParent;
  }, [activities]);

  const toggle = (code) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const renderNode = (a, depth) => {
    const children = tree.get(a.activity_code) || [];
    const hasChildren = children.length > 0;
    const isCollapsed = collapsed.has(a.activity_code);
    return (
      <React.Fragment key={a.id}>
        <div
          className="flex items-center gap-1 hover:bg-[#fff4d0] cursor-pointer py-1 px-2 border-b border-[#eee8d4]"
          style={{ paddingLeft: 12 + depth * 18 }}
          onClick={() => onActivityClick?.(a)}
          data-testid={`activity-tree-row-${a.activity_code}`}
        >
          {hasChildren ? (
            <button
              onClick={(e) => { e.stopPropagation(); toggle(a.activity_code); }}
              className="text-slate-500 hover:text-[#1565c0]"
              data-testid={`activity-tree-toggle-${a.activity_code}`}
            >
              {isCollapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
          ) : (
            <span className="w-3.5 inline-block" />
          )}
          <ListTree className="size-3.5 text-[#4a7cb8]" />
          <span className="mono text-[12px] text-[#1565c0]">{a.activity_code}</span>
          <span className="text-[12.5px] text-slate-800 ml-1">{a.name}</span>
          <span className="ml-auto flex items-center gap-3 text-[11px] text-slate-600">
            <span className="px-1.5 py-0.5 bg-[#dfe7f2] border border-[#7da3c9] mono">{a.status}</span>
            <span className="mono">{a.workload_h}h</span>
            <span className="mono">{a.progress_pct ?? 0}%</span>
            <span className="text-slate-500">{a.operator_name || a.operator_code}</span>
          </span>
        </div>
        {!isCollapsed && children.map((c) => renderNode(c, depth + 1))}
      </React.Fragment>
    );
  };

  const roots = tree.get("__root__") || [];
  return (
    <div className="border border-[#c8c0a8] bg-white" data-testid="activity-tree">
      <div className="px-3 h-7 flex items-center bg-[#dfe7f2] border-b border-[#c8c0a8] text-[12px] font-semibold text-slate-800">
        <FlaskConical className="size-3.5 text-[#1565c0] mr-2" />
        <span className="mono text-[#1565c0]">{study.study_code}</span>
        <span className="mx-1 text-slate-400">—</span>
        <span>{study.title}</span>
        <span className="ml-auto text-[11px] mono text-slate-500">{activities.length} activities</span>
      </div>
      {roots.length === 0 ? (
        <div className="p-8 text-center text-slate-500 italic text-[12px]">No activities recorded for this study.</div>
      ) : (
        roots.map((r) => renderNode(r, 0))
      )}
    </div>
  );
}
