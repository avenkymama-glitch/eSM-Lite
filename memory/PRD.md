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

### Shell (Windows Desktop look)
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
