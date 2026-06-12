// Module-specific ribbon configurations.
// Each module declares the top tabs it adds (besides Service Mode / Development)
// and the ribbon groups+buttons shown when each tab is active.
//
// Button shape: [label, lucide-icon-name, "lg"|"sm", color, actionKey?]
// actionKey is dispatched on the document as a CustomEvent so module pages can listen.

const GLOBAL_TABS = {
  "service-mode": {
    label: "Service Mode",
    groups: [
      { name: "Localization", buttons: [["Import", "Globe", "lg", "#2196F3"], ["Remove", "MinusCircle", "sm", "#e53935"], ["Show Locals", "Search", "sm", "#1565C0"]] },
      { name: "Documents", buttons: [["Migrate to SharePoint", "Upload", "sm", "#4a7cb8"]] },
      { name: "Testing", buttons: [
        ["Clear Module Cache", "Trash2", "sm", "#e53935"],
        ["Rights", "KeyRound", "sm", "#1565C0"],
        ["Clear Content Cache", "Trash2", "sm", "#e53935"],
        ["Raise Exception", "AlertTriangle", "sm", "#e65100"],
        ["Trace Sources", "FileSearch", "sm", "#4a7cb8"],
        ["Deactivate ViewModelHub", "PowerOff", "sm", "#757575"],
        ["Activate ViewModelHub", "Power", "sm", "#43a047"],
      ] },
      { name: "Deployment", buttons: [["Check Deployment", "Diamond", "lg", "#7b1fa2"]] },
    ],
  },
  development: {
    label: "Development",
    groups: [
      { name: "Helpers", buttons: [["Show Inspector", "ScanLine", "sm", "#1565C0"], ["Trace Sources", "FileSearch", "sm", "#4a7cb8"]] },
      { name: "Testing", buttons: [["Clear Module Cache", "Trash2", "sm", "#e53935"], ["Clear Content Cache", "Trash2", "sm", "#e53935"]] },
      { name: "Mockup Commands", buttons: [
        ["Test Selector", "MousePointer2", "sm", "#1565C0"],
        ["Test Mail Subsystem", "Mail", "sm", "#4a7cb8"],
        ["Dialog Window", "AppWindow", "sm", "#1565C0"],
        ["TOS - Custom View", "Layout", "sm", "#7b1fa2"],
      ] },
    ],
  },
};

const MODULE_RIBBONS = {
  finance: {
    tabs: ["quote", "contract", "fin-reports", "sd-interco-invoice"],
    defaultTab: "quote",
    pages: {
      quote: {
        label: "Quote",
        groups: [
          { name: "Views", buttons: [["Search", "Search", "lg", "#c89b3c", "finance.quote.search"]] },
          { name: "Quote", buttons: [
            ["New", "FilePlus2", "lg", "#43a047", "finance.quote.new"],
            ["Edit", "Pencil", "lg", "#1565C0", "finance.quote.edit"],
            ["Amend", "FileEdit", "lg", "#7b1fa2", "finance.quote.amend"],
          ] },
          { name: "Actions", buttons: [
            ["Export Quote", "Upload", "lg", "#4a7cb8", "finance.quote.export"],
            ["Copy to new draft", "Copy", "lg", "#4a7cb8", "finance.quote.copy"],
          ] },
          { name: "Master", buttons: [["Global Master List", "List", "sm", "#1565C0"]] },
        ],
      },
      contract: {
        label: "Contract",
        groups: [
          { name: "Views", buttons: [["Search", "Search", "lg", "#c89b3c", "finance.contract.search"]] },
          { name: "Contract", buttons: [
            ["New", "FilePlus2", "lg", "#43a047", "finance.contract.new"],
            ["Edit", "Pencil", "lg", "#1565C0", "finance.contract.edit"],
            ["Approve", "CheckCheck", "lg", "#43a047", "finance.contract.approve"],
          ] },
          { name: "Actions", buttons: [["Print", "Printer", "lg", "#4a7cb8"], ["Export PDF", "FileDown", "sm", "#4a7cb8"]] },
        ],
      },
      "fin-reports": {
        label: "Reports",
        groups: [
          { name: "Reports", buttons: [["Run", "Play", "lg", "#43a047"], ["Schedule", "CalendarClock", "lg", "#4a7cb8"], ["Download PDF", "FileDown", "sm", "#4a7cb8"]] },
        ],
      },
      "sd-interco-invoice": {
        label: "SD Interco Invoice",
        groups: [
          { name: "Invoice", buttons: [["Generate", "Receipt", "lg", "#43a047", "finance.invoice.new"], ["Approve", "CheckCheck", "lg", "#1565C0", "finance.invoice.approve"], ["Export Axapta", "Upload", "lg", "#7b1fa2"]] },
        ],
      },
    },
  },
  "project-management": {
    tabs: ["pm-home"],
    defaultTab: "pm-home",
    pages: {
      "pm-home": {
        label: "Home",
        groups: [
          { name: "Project", buttons: [
            ["Create Project", "FolderPlus", "lg", "#43a047", "pm.create"],
            ["Add Study", "FilePlus2", "lg", "#1565C0", "pm.add-study"],
            ["My Studies", "ClipboardList", "lg", "#4a7cb8", "pm.my-studies"],
            ["My Phases", "ListChecks", "lg", "#7b1fa2", "pm.my-phases"],
          ] },
        ],
      },
    },
  },
  "studies-activities": {
    tabs: ["studies"],
    defaultTab: "studies",
    pages: {
      studies: {
        label: "Studies",
        groups: [
          { name: "Studies", buttons: [
            ["Search", "Search", "lg", "#c89b3c", "studies.search"],
            ["New", "FilePlus2", "lg", "#43a047", "studies.new"],
            ["Edit", "Pencil", "lg", "#1565C0", "studies.edit"],
            ["Close", "X", "lg", "#e53935", "studies.close"],
          ] },
          { name: "Records", buttons: [
            ["Add Activity", "ListPlus", "lg", "#1565C0", "studies.add-activity"],
            ["Log Deviation", "AlertTriangle", "lg", "#e65100", "studies.deviation"],
            ["Audit Trail", "ShieldCheck", "lg", "#c89b3c", "studies.audit"],
          ] },
          { name: "Output", buttons: [["Print Report", "Printer", "sm", "#4a7cb8"], ["Export Excel", "FileSpreadsheet", "sm", "#43a047"]] },
        ],
      },
    },
  },
  "study-clients": {
    tabs: ["clients"],
    defaultTab: "clients",
    pages: {
      clients: {
        label: "Clients",
        groups: [
          { name: "Clients", buttons: [
            ["Search", "Search", "lg", "#c89b3c", "clients.search"],
            ["New Client", "UserPlus", "lg", "#43a047", "clients.new"],
            ["Edit", "Pencil", "lg", "#1565C0", "clients.edit"],
            ["Merge", "Combine", "lg", "#7b1fa2"],
          ] },
          { name: "Contacts", buttons: [["Add Contact", "Contact", "lg", "#1565C0", "clients.add-contact"], ["Set Primary", "Star", "sm", "#c89b3c"]] },
        ],
      },
    },
  },
  materials: {
    tabs: ["materials-tab"],
    defaultTab: "materials-tab",
    pages: {
      "materials-tab": {
        label: "Materials",
        groups: [
          { name: "Materials", buttons: [
            ["Search", "Search", "lg", "#c89b3c", "materials.search"],
            ["Add Material", "Plus", "lg", "#43a047", "materials.new"],
            ["Edit Batch", "Pencil", "lg", "#1565C0", "materials.edit"],
            ["View SDS", "FileText", "lg", "#4a7cb8"],
            ["Print Label", "Tag", "lg", "#7b1fa2"],
          ] },
        ],
      },
    },
  },
  "specimen-management": {
    tabs: ["samples"],
    defaultTab: "samples",
    pages: {
      samples: {
        label: "Samples",
        groups: [
          { name: "Sample", buttons: [
            ["Search", "Search", "lg", "#c89b3c", "samples.search"],
            ["Register", "Plus", "lg", "#43a047", "samples.new"],
            ["Print Label", "Tag", "lg", "#7b1fa2"],
            ["Split", "Split", "lg", "#1565C0"],
            ["Archive", "Archive", "lg", "#4a7cb8"],
          ] },
        ],
      },
    },
  },
  "storage-shipment": {
    tabs: ["storage", "shipping"],
    defaultTab: "storage",
    pages: {
      storage: {
        label: "Storage",
        groups: [{ name: "Container", buttons: [
          ["New Container", "Package", "lg", "#43a047", "containers.new"],
          ["Move", "ArrowRightLeft", "lg", "#1565C0"],
          ["Inventory", "ClipboardList", "lg", "#4a7cb8"],
        ] }],
      },
      shipping: {
        label: "Shipping",
        groups: [{ name: "Shipment", buttons: [
          ["Create", "PackagePlus", "lg", "#43a047", "shipments.new"],
          ["Track", "MapPin", "lg", "#1565C0"],
          ["Print Manifest", "FileText", "lg", "#4a7cb8"],
        ] }],
      },
    },
  },
  "weighing-session": {
    tabs: ["weighing"],
    defaultTab: "weighing",
    pages: {
      weighing: {
        label: "Weighing",
        groups: [{ name: "Session", buttons: [
          ["Start Session", "Play", "lg", "#43a047", "weighing.start"],
          ["Record Weight", "Scale", "lg", "#1565C0", "weighing.record"],
          ["Calibrate Balance", "Settings", "lg", "#7b1fa2"],
          ["End Session", "Square", "lg", "#e53935"],
        ] }],
      },
    },
  },
  timesheet: {
    tabs: ["ts"],
    defaultTab: "ts",
    pages: {
      ts: {
        label: "Timesheet",
        groups: [{ name: "Entries", buttons: [
          ["Add Entry", "Plus", "lg", "#43a047", "ts.new"],
          ["Submit Week", "Send", "lg", "#1565C0", "ts.submit"],
          ["Approve", "CheckCheck", "lg", "#7b1fa2", "ts.approve"],
        ] }],
      },
    },
  },
  "audit-trail": {
    tabs: ["at"],
    defaultTab: "at",
    pages: {
      at: {
        label: "Audit",
        groups: [{ name: "Filter", buttons: [
          ["By Date", "Calendar", "lg", "#1565C0"],
          ["By User", "User", "lg", "#4a7cb8"],
          ["Export CSV", "FileDown", "lg", "#43a047", "audit.export"],
          ["View JSON", "Braces", "lg", "#7b1fa2"],
        ] }],
      },
    },
  },
  reports: {
    tabs: [],
    defaultTab: "development",
  },
  dashboard: {
    tabs: [],
    defaultTab: "service-mode",
  },
  home: {
    tabs: [],
    defaultTab: "service-mode",
  },
};

export function getRibbonTabsForModule(moduleKey) {
  const m = MODULE_RIBBONS[moduleKey] || { tabs: [] };
  const moduleTabs = (m.tabs || []).map((t) => ({ key: t, label: m.pages[t].label }));
  return {
    globalTabs: [
      { key: "service-mode", label: "Service Mode" },
      { key: "development", label: "Development" },
    ],
    moduleTabs,
    defaultTab: m.defaultTab || "service-mode",
  };
}

export function getRibbonGroupsForTab(moduleKey, tabKey) {
  if (GLOBAL_TABS[tabKey]) return GLOBAL_TABS[tabKey].groups;
  const m = MODULE_RIBBONS[moduleKey];
  if (m && m.pages && m.pages[tabKey]) return m.pages[tabKey].groups;
  return [];
}

export function dispatchAction(actionKey) {
  if (!actionKey) return;
  document.dispatchEvent(new CustomEvent("esm:action", { detail: { key: actionKey } }));
}
