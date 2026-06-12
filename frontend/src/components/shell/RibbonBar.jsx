import React, { useEffect } from "react";
import { useSession } from "../../lib/session";
import { useLocation } from "react-router-dom";
import * as Icons from "lucide-react";
import { getRibbonTabsForModule, getRibbonGroupsForTab, dispatchAction } from "../../lib/ribbons";

function RibbonButton({ label, icon, size, color, actionKey }) {
  const Icon = Icons[icon] || Icons.Circle;
  const testid = `ribbon-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const onClick = () => actionKey && dispatchAction(actionKey);
  if (size === "lg") {
    return (
      <button className="ribbon-btn-lg" data-testid={testid} title={label} onClick={onClick}>
        <span className="ribbon-btn-lg-icon">
          <Icon className="size-7" style={{ color }} strokeWidth={1.5} />
        </span>
        <span className="leading-tight text-center max-w-[68px]">{label}</span>
      </button>
    );
  }
  return (
    <button className="ribbon-btn-sm" data-testid={testid} title={label} onClick={onClick}>
      <Icon className="size-3.5" style={{ color }} strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  );
}

export default function RibbonBar() {
  const { activeRibbonTab, setActiveRibbonTab } = useSession();
  const location = useLocation();
  const moduleKey = location.pathname.split("/")[2] || "home";
  const { globalTabs, moduleTabs, defaultTab } = getRibbonTabsForModule(moduleKey);

  // When module changes, reset active ribbon tab to that module's default
  useEffect(() => {
    setActiveRibbonTab(defaultTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleKey]);

  const groups = getRibbonGroupsForTab(moduleKey, activeRibbonTab);

  return (
    <div className="shrink-0">
      <div className="h-7 flex items-end bg-[#e8e2d0] px-1 border-b border-[#c8c0a8]">
        <div className="w-12 h-full bg-[#4a7cb8]" />
        <div className="flex items-end h-full">
          {[...globalTabs, ...moduleTabs].map((t) => (
            <div
              key={t.key}
              onClick={() => setActiveRibbonTab(t.key)}
              data-testid={`ribbon-tab-${t.key}`}
              className={`ribbon-top-tab ${activeRibbonTab === t.key ? "ribbon-top-tab-active" : ""}`}
            >
              {t.label}
            </div>
          ))}
        </div>
      </div>

      <div className="ribbon-body flex items-stretch min-h-[92px]">
        {groups.map((g) => {
          const smallBtns = g.buttons.filter((b) => b[2] === "sm");
          const largeBtns = g.buttons.filter((b) => b[2] === "lg");
          return (
            <div key={g.name} className="ribbon-group">
              <div className="ribbon-group-content">
                {largeBtns.map(([label, icon, size, color, actionKey]) => (
                  <RibbonButton key={label} label={label} icon={icon} size={size} color={color} actionKey={actionKey} />
                ))}
                {smallBtns.length > 0 && (
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 px-1 py-0.5">
                    {smallBtns.map(([label, icon, size, color, actionKey]) => (
                      <RibbonButton key={label} label={label} icon={icon} size={size} color={color} actionKey={actionKey} />
                    ))}
                  </div>
                )}
              </div>
              <div className="ribbon-group-label">{g.name}</div>
            </div>
          );
        })}
        <div className="flex-1" />
      </div>
    </div>
  );
}
