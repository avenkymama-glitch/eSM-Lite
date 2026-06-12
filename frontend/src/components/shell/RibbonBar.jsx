import React from "react";
import { useSession } from "../../lib/session";
import * as Icons from "lucide-react";

// Ribbon definitions per top-tab, per module.
// Buttons are grouped; each button is [label, IconName, size("lg"|"sm"), color]
const RIBBONS = {
  "service-mode": [
    { group: "Localization", buttons: [["Import", "Globe", "lg", "#2196F3"], ["Remove", "MinusCircle", "sm", "#e53935"], ["Show Locals", "Search", "sm", "#1565C0"]] },
    { group: "Documents", buttons: [["Migrate to SharePoint", "Upload", "sm", "#4a7cb8"]] },
    { group: "Testing", buttons: [
      ["Clear Module Cache", "Trash2", "sm", "#e53935"],
      ["Rights", "KeyRound", "sm", "#1565C0"],
      ["Clear Content Cache", "Trash2", "sm", "#e53935"],
      ["Raise Exception", "AlertTriangle", "sm", "#e65100"],
      ["Trace Sources", "FileSearch", "sm", "#4a7cb8"],
      ["Deactivate ViewModelHub", "PowerOff", "sm", "#757575"],
      ["Activate ViewModelHub", "Power", "sm", "#43a047"],
    ] },
    { group: "Deployment", buttons: [["Check Deployment", "Diamond", "lg", "#7b1fa2"]] },
  ],
  development: [
    { group: "Build", buttons: [["Compile", "Hammer", "lg", "#1565C0"], ["Run", "Play", "lg", "#43a047"]] },
    { group: "Debug", buttons: [["Breakpoint", "Circle", "sm", "#e53935"], ["Step Over", "ArrowRightCircle", "sm", "#4a7cb8"], ["Step Into", "ArrowDownCircle", "sm", "#4a7cb8"]] },
    { group: "Tools", buttons: [["Console", "Terminal", "sm", "#1f3d5e"], ["Profiler", "Activity", "sm", "#7b1fa2"]] },
  ],
};

function RibbonButton({ label, icon, size, color }) {
  const Icon = Icons[icon] || Icons.Circle;
  const testid = `ribbon-${label.toLowerCase().replace(/\s+/g, "-")}`;
  if (size === "lg") {
    return (
      <button className="ribbon-btn-lg" data-testid={testid} title={label}>
        <span className="ribbon-btn-lg-icon">
          <Icon className="size-7" style={{ color }} strokeWidth={1.5} />
        </span>
        <span className="leading-tight text-center max-w-[68px]">{label}</span>
      </button>
    );
  }
  return (
    <button className="ribbon-btn-sm" data-testid={testid} title={label}>
      <Icon className="size-3.5" style={{ color }} strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  );
}

export default function RibbonBar() {
  const { activeRibbonTab, setActiveRibbonTab } = useSession();
  const groups = RIBBONS[activeRibbonTab] || RIBBONS["service-mode"];

  return (
    <div className="shrink-0">
      {/* Ribbon top tabs row */}
      <div className="h-7 flex items-end bg-[#e8e2d0] px-1 border-b border-[#c8c0a8]">
        <div className="w-12 h-full bg-[#4a7cb8]" />
        <div className="flex items-end h-full">
          {[
            ["service-mode", "Service Mode"],
            ["development", "Development"],
          ].map(([k, label]) => (
            <div
              key={k}
              onClick={() => setActiveRibbonTab(k)}
              data-testid={`ribbon-tab-${k}`}
              className={`ribbon-top-tab ${activeRibbonTab === k ? "ribbon-top-tab-active" : ""}`}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      {/* Ribbon body */}
      <div className="ribbon-body flex items-stretch min-h-[92px]">
        {groups.map((g) => {
          const smallBtns = g.buttons.filter((b) => b[2] === "sm");
          const largeBtns = g.buttons.filter((b) => b[2] === "lg");
          // Layout: large icons left, small icons in stacked rows on right
          // For groups with many small buttons (e.g., Testing), arrange in 3-col grid
          return (
            <div key={g.group} className="ribbon-group">
              <div className="ribbon-group-content">
                {largeBtns.map(([label, icon, size, color]) => (
                  <RibbonButton key={label} label={label} icon={icon} size={size} color={color} />
                ))}
                {smallBtns.length > 0 && (
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 px-1 py-0.5">
                    {smallBtns.map(([label, icon, size, color]) => (
                      <RibbonButton key={label} label={label} icon={icon} size={size} color={color} />
                    ))}
                  </div>
                )}
              </div>
              <div className="ribbon-group-label">{g.group}</div>
            </div>
          );
        })}
        <div className="flex-1" />
      </div>
    </div>
  );
}
