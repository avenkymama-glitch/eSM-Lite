import React from "react";
import {
  FileCog,
  Activity,
  UserCheck,
  Users,
  Globe,
  ListChecks,
  Database,
  Layers,
} from "lucide-react";

function Card({ icon: Icon, title, lines, testid }) {
  return (
    <div className="flex items-start gap-4 hover:bg-[#fff4d0] p-3 cursor-pointer" data-testid={testid}>
      <Icon className="size-12 text-[#4a7cb8] shrink-0" strokeWidth={1.2} />
      <div className="text-[12.5px]">
        <div className="font-semibold text-slate-800 mb-1">{title}</div>
        {lines.map((l) => (
          <div key={l} className="text-[#1565c0] hover:underline">{l}</div>
        ))}
      </div>
    </div>
  );
}

export default function StudyConfigurationPage() {
  return (
    <div className="h-full flex flex-col workspace overflow-auto" data-testid="study-configuration-page">
      <div className="px-6 pt-4 pb-2">
        <h1 className="text-[20px] font-semibold text-slate-800">Home View</h1>
      </div>
      <div className="px-6 pb-8 space-y-6">
        {/* Functions section */}
        <section>
          <div className="border-b border-[#c8c0a8] pb-1 mb-3">
            <span className="text-[14px] font-semibold text-[#4a7cb8]">Functions</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-2">
            <Card
              icon={FileCog}
              title="Study Configuration"
              lines={["Additional Fields", "Categories", "Type of Study"]}
              testid="card-study-config"
            />
            <Card
              icon={Activity}
              title="Activity Configuration"
              lines={["Additional Fields", "Categories", "Activity Breakdown Structure"]}
              testid="card-activity-config"
            />
            <Card
              icon={UserCheck}
              title="User - BU Mapping"
              lines={[]}
              testid="card-user-bu"
            />
            <Card
              icon={Users}
              title="User - User Group Mapping"
              lines={[]}
              testid="card-user-group"
            />
            <Card
              icon={Globe}
              title="Country Scope Mapping"
              lines={[]}
              testid="card-country-scope"
            />
          </div>
        </section>

        {/* Database Oriented section */}
        <section>
          <div className="border-b border-[#c8c0a8] pb-1 mb-3">
            <span className="text-[14px] font-semibold text-[#4a7cb8]">Database Oriented</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-2">
            <Card
              icon={ListChecks}
              title="Additional Fields"
              lines={["Study Additional Fields", "Activity Additional Fields"]}
              testid="card-additional-fields"
            />
            <Card
              icon={Database}
              title="CboValues"
              lines={["Manage"]}
              testid="card-cbo-values"
            />
            <Card
              icon={Layers}
              title="Categories"
              lines={["Type of Study"]}
              testid="card-categories"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
