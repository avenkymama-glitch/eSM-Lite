import React from "react";
import { Card } from "../components/ui/card";
import { Wrench } from "lucide-react";

const MODULE_INFO = {
  "capacity-planning": {
    title: "Capacity Planning",
    desc: "Resource planning, workload distribution and ghost activity templates.",
    sections: ["Resource Planner", "Ghost Activities", "Operator Availability"],
  },
  "project-management": {
    title: "Project Management",
    desc: "Cross-study project tracking with leaders and milestones.",
    sections: ["Project List", "Project Detail", "Milestones"],
  },
  reports: {
    title: "Reports",
    desc: "Generate, schedule and download regulatory and operational reports.",
    sections: ["Report Generator", "Scheduled Reports", "Run History"],
  },
  "study-templates": {
    title: "Study Templates",
    desc: "Manage reusable activity templates for repeatable study types.",
    sections: ["Template Library", "Versioning", "Publishing"],
  },
  "study-configuration": {
    title: "Study Configuration",
    desc: "Configure study types, trial types and reference tables.",
    sections: ["Study Types", "Activity Categories", "Trial Types"],
  },
  "eurofins-websites": {
    title: "Eurofins WebSites",
    desc: "Quick-launch directory for sister Eurofins web portals.",
    sections: ["Bookmarks", "SSO Targets"],
  },
  "hello-world": {
    title: "Hello World",
    desc: "Plugin scaffold for new module development.",
    sections: ["Demo Page"],
  },
};

export default function GenericModule({ moduleKey }) {
  const info = MODULE_INFO[moduleKey] || { title: moduleKey, desc: "", sections: [] };
  return (
    <div className="h-full overflow-auto p-6 bg-slate-50" data-testid={`generic-${moduleKey}`}>
      <div className="max-w-3xl">
        <h2 className="text-xl font-semibold tracking-tight">{info.title}</h2>
        <p className="text-sm text-slate-500 mt-1">{info.desc}</p>
        <Card className="mt-6 p-6 rounded-sm border-dashed">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-sm bg-slate-100 grid place-items-center">
              <Wrench className="size-5 text-slate-500" />
            </div>
            <div>
              <div className="text-sm font-semibold">Module scaffolded</div>
              <p className="text-xs text-slate-500 mt-1">
                Pages defined: {info.sections.join(" · ")}. CRUD endpoints are available under /api.
              </p>
              <ul className="mt-3 text-xs text-slate-600 list-disc pl-5 space-y-1">
                {info.sections.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
