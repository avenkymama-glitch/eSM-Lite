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
    tabs: ["studies-home", "specimen-actions", "qa"],
    defaultTab: "studies-home",
    pages: {
      "studies-home": {
        label: "Home",
        groups: [
          { name: "Views by Study", buttons: [
            ["Study List", "List", "lg", "#c89b3c", "studies.view.list"],
            ["Activity Tree", "GitBranch", "lg", "#1565C0", "studies.view.activity-tree"],
            ["Activity Treelist", "ListTree", "lg", "#1565C0", "studies.view.activity-treelist"],
          ] },
          { name: "Views by Activity", buttons: [
            ["Activity List", "ClipboardList", "lg", "#43a047", "studies.view.activity-list"],
            ["Activity Timeline", "GanttChart", "lg", "#4a7cb8", "studies.view.activity-timeline"],
            ["Field Trial View", "Tractor", "lg", "#558b2f", "studies.view.field-trial"],
          ] },
          { name: "New Study", buttons: [
            ["From Template", "FileCheck2", "sm", "#43a047", "studies.new.template"],
            ["From Existing", "Copy", "sm", "#1565C0", "studies.new.existing"],
            ["Blank Study", "FilePlus2", "sm", "#43a047", "studies.new"],
            ["Entry Forms", "FormInput", "sm", "#7b1fa2", "studies.entry-forms"],
          ] },
          { name: "Study Actions", buttons: [
            ["Clone", "Copy", "sm", "#1565C0", "studies.clone"],
            ["Recalculate", "RefreshCw", "sm", "#4a7cb8", "studies.recalc"],
            ["Apply pattern", "Stamp", "sm", "#7b1fa2", "studies.pattern"],
            ["Link materials", "Link", "sm", "#1565C0", "studies.link-materials"],
            ["New material", "Plus", "sm", "#43a047", "studies.new-material"],
            ["Cancel Study", "Ban", "sm", "#e53935", "studies.cancel"],
          ] },
          { name: "Miscellaneous Actions", buttons: [
            ["SCE View", "Eye", "sm", "#1565C0", "studies.sce"],
            ["Link Phase to CP", "Link2", "sm", "#4a7cb8", "studies.phase-cp"],
            ["Link Study To Project", "Link", "sm", "#4a7cb8", "studies.link-project"],
            ["Import EDP File", "FileDown", "sm", "#43a047", "studies.import-edp"],
            ["Import EDE File", "FileDown", "sm", "#43a047", "studies.import-ede"],
            ["Validate Study(s)", "CheckCheck", "sm", "#43a047", "studies.validate"],
            ["Add Time Spent", "Clock", "sm", "#c89b3c", "studies.time"],
            ["Master Schedule", "CalendarRange", "sm", "#4a7cb8", "studies.schedule"],
            ["Add Users to Activity", "UserPlus", "sm", "#1565C0", "studies.add-users"],
            ["Send NPS Survey", "Send", "sm", "#7b1fa2", "studies.nps"],
            ["Request WS", "Scale", "sm", "#558b2f", "studies.request-ws"],
          ] },
          { name: "Global Study Actions", buttons: [
            ["Global Master List", "List", "sm", "#1565C0", "studies.global-master"],
            ["PI Export", "Upload", "sm", "#4a7cb8", "studies.pi-export"],
            ["SD Export", "Upload", "sm", "#4a7cb8", "studies.sd-export"],
          ] },
        ],
      },
      "specimen-actions": {
        label: "Specimen Actions",
        groups: [
          { name: "Specimen", buttons: [
            ["Register Specimen", "TestTube", "lg", "#00838f", "specimen.register"],
            ["Link to Study", "Link", "lg", "#1565C0", "specimen.link"],
            ["Print Labels", "Tag", "lg", "#7b1fa2", "specimen.labels"],
          ] },
        ],
      },
      qa: {
        label: "QA",
        groups: [
          { name: "Audits", buttons: [
            ["Schedule Audit", "CalendarClock", "lg", "#c89b3c", "qa.schedule"],
            ["Log Finding", "AlertTriangle", "lg", "#e65100", "qa.finding"],
            ["Close Audit", "CheckCheck", "lg", "#43a047", "qa.close"],
          ] },
        ],
      },
    },
  },
  "study-templates": {
    tabs: ["st-home"],
    defaultTab: "st-home",
    pages: {
      "st-home": {
        label: "Home",
        groups: [
          { name: "Views", buttons: [
            ["Study List", "List", "lg", "#c89b3c", "st.view.list"],
            ["Activity Tree", "GitBranch", "lg", "#1565C0", "st.view.tree"],
          ] },
          { name: "Template", buttons: [
            ["Create Template", "FilePlus2", "lg", "#43a047", "st.create"],
          ] },
          { name: "Data Migration", buttons: [
            ["Import", "FileDown", "sm", "#1565C0", "st.import"],
            ["Export", "Upload", "sm", "#4a7cb8", "st.export"],
          ] },
        ],
      },
    },
  },
  "study-configuration": {
    tabs: ["sc-home"],
    defaultTab: "sc-home",
    pages: {
      "sc-home": {
        label: "Home",
        groups: [
          { name: "Views", buttons: [
            ["previous Screen", "ArrowLeft", "lg", "#c89b3c", "sc.back"],
            ["CboValues", "Database", "lg", "#4a7cb8", "sc.cbo"],
            ["Study Fields", "ListChecks", "lg", "#1565C0", "sc.study-fields"],
            ["Activity Fields", "ListChecks", "lg", "#1565C0", "sc.activity-fields"],
            ["Type Of Study", "FolderTree", "lg", "#c89b3c", "sc.type-of-study"],
            ["Study Categories", "Layers", "lg", "#7b1fa2", "sc.study-cat"],
            ["Activity Breakdown Structure", "Network", "lg", "#4a7cb8", "sc.abs"],
            ["Activity Categories", "Layers", "lg", "#7b1fa2", "sc.activity-cat"],
          ] },
          { name: "Items", buttons: [
            ["New items", "FilePlus2", "lg", "#43a047", "sc.new"],
            ["Delete", "X", "lg", "#e53935", "sc.delete"],
          ] },
          { name: "Related to Type of Study", buttons: [
            ["Approve", "CheckCheck", "sm", "#43a047", "sc.approve"],
            ["Cancel", "X", "sm", "#e53935", "sc.cancel"],
            ["Owner", "User", "sm", "#1565C0", "sc.owner"],
            ["Finish", "Flag", "sm", "#c89b3c", "sc.finish"],
          ] },
        ],
      },
    },
  },
  timesheet: {
    tabs: ["ts-home"],
    defaultTab: "ts-home",
    pages: {
      "ts-home": {
        label: "Home",
        groups: [
          { name: "Workspace", buttons: [
            ["My Timesheets", "ClipboardList", "lg", "#c89b3c", "ts.my"],
            ["Non-eSM Activities", "Clock", "lg", "#7b1fa2", "ts.non-esm"],
          ] },
          { name: "Planning", buttons: [
            ["Planned Hours", "CalendarClock", "sm", "#4a7cb8", "ts.planned"],
            ["Non-Working Period", "CalendarOff", "sm", "#e53935", "ts.nwp"],
          ] },
          { name: "Actions", buttons: [
            ["Copy all activities from previous week", "CopyPlus", "lg", "#1565C0", "ts.copy-prev"],
          ] },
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
    tabs: ["storages", "shipments", "scan", "configuration"],
    defaultTab: "storages",
    pages: {
      storages: {
        label: "Storages",
        groups: [
          { name: "Views", buttons: [
            ["Search", "Search", "lg", "#c89b3c", "storage.search"],
            ["Browse", "FolderSearch", "lg", "#1565C0", "storage.browse"],
          ] },
          { name: "Actions", buttons: [
            ["New", "Plus", "lg", "#43a047", "storage.new"],
            ["Bulk Create", "PackagePlus", "lg", "#1565C0", "storage.bulk"],
            ["Delete", "X", "lg", "#e53935", "storage.delete"],
            ["Print Barcodes", "Printer", "lg", "#7b1fa2", "storage.print"],
          ] },
        ],
      },
      shipments: {
        label: "Shipments",
        groups: [
          { name: "Views", buttons: [
            ["Search", "Search", "lg", "#c89b3c", "shipment.search"],
            ["Browse", "FolderSearch", "lg", "#1565C0", "shipment.browse"],
          ] },
          { name: "Shipment", buttons: [
            ["Create", "PackagePlus", "lg", "#43a047", "shipments.new"],
            ["Track", "MapPin", "lg", "#1565C0", "shipment.track"],
            ["Print Manifest", "FileText", "lg", "#4a7cb8", "shipment.manifest"],
          ] },
        ],
      },
      scan: {
        label: "Scan",
        groups: [{ name: "Scan", buttons: [
          ["Start Scan", "ScanLine", "lg", "#43a047", "storage.scan.start"],
          ["Reconcile", "CheckCheck", "lg", "#1565C0", "storage.scan.reconcile"],
        ] }],
      },
      configuration: {
        label: "Configuration",
        groups: [{ name: "Setup", buttons: [
          ["Storage Types", "Layers", "lg", "#1565C0", "storage.config.types"],
          ["Label Formats", "Tag", "lg", "#7b1fa2", "storage.config.labels"],
        ] }],
      },
    },
  },
  "capacity-planning": {
    tabs: ["cp-home"],
    defaultTab: "cp-home",
    pages: {
      "cp-home": {
        label: "Home",
        groups: [
          { name: "Views", buttons: [
            ["Activities", "ClipboardList", "lg", "#c89b3c", "cp.view.activities"],
            ["Studies", "FlaskConical", "lg", "#1565C0", "cp.view.studies"],
            ["Operators", "Users", "lg", "#43a047", "cp.view.operators"],
            ["Operators in Subunits", "UsersRound", "lg", "#7b1fa2", "cp.view.op-subunits"],
            ["Reservations", "Calendar", "lg", "#4a7cb8", "cp.view.reservations"],
            ["Routine work", "Repeat", "lg", "#1565C0", "cp.view.routine"],
            ["Equipment", "Wrench", "lg", "#558b2f", "cp.view.equipment"],
            ["Equipment Categories", "Layers", "lg", "#7b1fa2", "cp.view.eq-cat"],
            ["Holidays", "CalendarOff", "lg", "#e53935", "cp.view.holidays"],
          ] },
        ],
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
