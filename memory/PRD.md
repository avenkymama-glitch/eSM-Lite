# Eurofins eSM — PRD & Progress Log

## Problem Statement (verbatim summary)
Build Eurofins eSM (Electronic Study Management) — an enterprise-grade LIMS that **mimics a native Windows Desktop application** (WPF/WinForms look) running in the browser. The user supplied screenshots of the real Windows eSM and asked the UI to match exactly.

## Tech Stack (adapted to Emergent platform)
- Frontend: React 19 + React Router + Shadcn UI + Tailwind + lucide-react
- Backend: FastAPI (single file `/app/backend/server.py`) + Motor (async MongoDB) + PyJWT + bcrypt
- DB: MongoDB (seeded on backend startup)
- Auth: JWT, 4 environments (DEV/QA/PROD/AS01) with environment-specific login flows

## User Personas
1. **Senior Study Director (AS01 - Alex Schmidt)** — Full access across BUs
2. **Quality Manager (MD02 - Marie Dubois)** — Approves deviations
3. **Lab Technician (JM03 - James Miller)** — Records weighings, samples

## Demo Credentials (`/app/memory/test_credentials.md`)
- DEV: any operator + BU, no password. e.g. `AS01` + `AS-FR`
- PROD/AS01: `AS01` / `eurofins123` (or `MD02`, `JM03`)

## What's Implemented (12-Jun-2026)

### Iteration 2 — Module-Driven Ribbons + Real DB Persistence (latest)
- **Module-specific ribbons** declared in `/app/frontend/src/lib/ribbons.js`. Top tabs rebuild when the user navigates:
  - Finance: **Service Mode | Development | Quote | Contract | Reports | SD Interco Invoice** (default `Quote` with groups Views/Quote/Actions/Master and buttons Search · New · Edit · Amend · Export Quote · Copy to new draft · Global Master List)
  - Project Management: **... | Home** (Create Project, Add Study, My Studies, My Phases)
  - Studies & Activities: Studies tab with Search/New/Edit/Close + Add Activity/Log Deviation/Audit Trail + Print/Export
  - Reports: Development default (Helpers: Show Inspector/Trace Sources, Testing, Mockup Commands)
  - Dashboard/Home: only the global Service Mode + Development tabs
- **No hard-coded data anywhere** — everything fetched from MongoDB:
  - Home > **Recent** now reads `/api/recent-items` (driven by per-operator audit trail of CREATE/UPDATE/VIEW)
  - Home > **Messages** now reads `/api/audit-trail/recent` (no mock)
  - Dashboard reads `/api/dashboard/user-view` (4 quadrants: my active studies / activities today / activities next 7 days / my overdue)
  - Reports reads `/api/reports/catalog`
- **Search-on-top + Grid-below pattern** for every list page using shared `SearchPanel` + `EsmGrid` components — matches the Windows screenshots ("Search Options" collapsible + "Other Criteria" + "Drag a column header here to group by that column." hint + per-column filter icons).
- **New / Edit dialogs save to MongoDB** via `POST /api/{collection}/create` and the new record appears in the grid **and** in Home > Recent immediately (audit trail wires it up).
- **Track-view endpoint** `POST /api/recent-items/track` is called when a user opens a study/sample/etc., so opened items also surface in Home > Recent.

### Iteration 1 — Windows Desktop Shell
- Dark blue title bar with full window title `WU5V, eSM Stable (... on ITWW007LAP28947) IT/DEV`
- Sidebar with 18 modules, colored bullet icons, « collapse, active item highlight
- Single-module-at-a-time navigation (no tab accumulation)
- Status bar with Connected indicator + env + DB + audit snippet

### Modules (all wired to live MongoDB data + New persistence)
Home · Audit Trail · Dashboard · Finance (Quote/Contract/Reports/SD Interco Invoice) · Project Management · Reports · Hello World · Study Clients · Eurofins Web Site · Materials · Weighing Sessions · Specimen Management · Storage & Shipments · Capacity Planning · Studies & Activities · Study Templates · Study Configuration · Timesheet

### Backend
- `/api/auth/{bootstrap,login,me}` (DEV/QA/PROD/AS01 flows + JWT)
- Generic CRUD `/api/{collection}/{list|<id>|create|update|delete}` for 28 collections
- `/api/dashboard/kpis`, `/api/dashboard/user-view`, `/api/audit-trail/recent`, `/api/recent-items`, `/api/recent-items/track`, `/api/search/global`, `/api/reports/catalog`, `/api/modules`
- Auto-seed unchanged (24 studies, 5 clients, 6 materials, 30 samples, 8 contracts, 14 invoices, 5 quotations, etc.)

### Testing
- **35/35 backend pytest pass** (`/app/backend/tests/backend_test.py` + `test_iteration2_new_endpoints.py`)
- **Frontend Playwright: 100% critical flows pass** (login, module-ribbon rebuild, new-record persistence end-to-end, Home Recent live updates, sidebar collapse, logout)

- ✅ Dark blue **title bar** with full window title `WU5V, eSM Stable (... on ITWW007LAP28947) IT/DEV`
- ✅ Quick-access toolbar (Save/Refresh/Undo/Settings) + Minimize/Maximize/Close
- ✅ **Ribbon top tabs**: Service Mode | Development
- ✅ **Ribbon groups**: Localization · Documents · Testing · Deployment (exact buttons per screenshots — Remove, Show Locals, Migrate to SharePoint, Clear Module/Content Cache, Rights, Raise Exception, Trace Sources, Activate/Deactivate ViewModelHub, Check Deployment)
- ✅ **Sidebar** with module header (e.g. "Home" / "Audit Trail" / "Studies & Activities") + « collapse + flat list of 18 modules with colored icons
- ✅ **Single-module navigation** (no workspace tabs accumulation — per user request)
- ✅ **Status bar**: Connected indicator, env, DB, user@BU, last 3 audit events

### Modules
- ✅ **Home**: Welcome, Recent (linked studies), Messages (mock log table), User Configuration (settings form)
- ✅ **Audit Trail**: Overview diagram (Database / Audit Trail Processor with red warning / eSM Audit Trail Connector with Browser+Monitor URLs) + Log Entries grid
- ✅ **Studies & Activities**: 24 seeded studies, faceted filters, sortable/filterable columns, CSV export, row click → Sheet with Header/Activities/Deviations/Audits sub-tabs
- ✅ **Finance**: Invoice Center / Contract Manager / Quotations / WIP Report
- ✅ **Specimen Management, Storage & Shipments, Materials, Study Clients, Weighing Sessions, Timesheet, Dashboard** — full data grids
- ✅ **Generic stubs** for: Project Management, Reports, Hello World, Eurofins Web Site, Capacity Planning, Study Templates, Study Configuration

### Backend
- ✅ `/api/auth/{bootstrap,login,me}` with DEV/QA/PROD/AS01 flows + JWT
- ✅ Generic CRUD `/api/{collection}/{list|<id>|create|update|delete}` for 28 collections
- ✅ `/api/dashboard/kpis`, `/api/audit-trail/recent`, `/api/search/global`, `/api/modules`
- ✅ Auto-seed: 3 operators, 3 BUs, 5 clients, 24 studies, 36 activities, 10 deviations, 6 materials, 30 samples, 15 containers, 8 shipments, 6 weighings, 8 contracts, 14 invoices, 5 quotations, 3 timesheets, 4 projects

### Testing
- ✅ 26/26 backend pytest tests pass (`/app/backend/tests/backend_test.py`)
- ✅ Frontend Playwright smoke 100% pass

## Backlog / Future Phases
### P0
- Real CRUD forms for "New Study", "New Invoice", "New Sample" (currently read-only)
- Wire the 7 stub modules (Project Management, Reports, Capacity Planning, etc.) to seeded backend data

### P1
- "Add Activity" / "Log Deviation" workflows inside Study Detail sheet
- Permissions: Rights table is seeded but not enforced in UI (button gating)
- Real WIP report generation (currently mocked from contracts)
- Login page restyle to match Windows desktop login (currently blue-gradient enterprise login)

### P2
- File attachments on Studies and Samples (object storage)
- Export to PDF / Excel beyond CSV
- Multilingual (FR/DE) — i18n scaffold only
- Activity Gantt view
- Resource Planner calendar
