# Eurofins eSM — PRD & Progress Log

## Problem Statement
Build Eurofins eSM (Electronic Study Management) — an enterprise LIMS that **mimics a native Windows Desktop application** (WPF/WinForms look) running in the browser. Backed by MongoDB collections that mirror the Eurodat SQL Server schema (`Eurodat507_EU_ESM_AS10`).

## Tech Stack
- Frontend: React 19 + React Router + Shadcn UI + Tailwind + lucide-react
- Backend: FastAPI single-file `/app/backend/server.py` + Motor (async MongoDB) + PyJWT + bcrypt
- DB: MongoDB (auto-seeded, SEED_VERSION=4)
- Auth: JWT with 4 environments (DEV/QA/PROD/AS01)

## User Personas
1. Senior Study Director (AS01 - Alex Schmidt) — Full access
2. Quality Manager (MD02 - Marie Dubois) — Approves deviations
3. Lab Technician (JM03 - James Miller) — Records weighings

## Demo Credentials (`/app/memory/test_credentials.md`)
- DEV: any operator + BU, no password. e.g. `AS01` + `AS-FR`
- PROD/AS01: `AS01` / `eurofins123` (or `MD02`, `JM03`)

## What's Implemented

### Iteration 3 — SQL Schema Mirror + Real-Data Detail Views (latest, 12-Feb-2026)
- **Mirrored Eurodat SQL Server schema in MongoDB** (`Eurodat507_EU_ESM_AS10` shape):
  - Enriched `studies` columns: sponsor_study_code, client_long_ref, lead_sub_business_unit, test_facility, study_zone, study_pattern, monitor, qa_director, gln_compliance, regulatory_classification, estimated_hours, actual_hours, revenue_total
  - Enriched `activities` with parent/child hierarchy (parent_id, parent_code, level, trial_type, category, position, progress_pct, operator_code)
  - New lookup collections: `studies_statuses`, `activities_statuses`, `types_of_studies`, `types_of_activities`, `countries`, `sites`
  - New link tables: `studies_clients` (with role: Sponsor/Co-Sponsor/Test Site), `studies_countries` (multi-country with is_primary), `studies_analytical_units`
  - New audit tables: `local_audits` + `local_audits_findings` (per-study, multi-finding)
- **Study Detail aggregate endpoint** `GET /api/studies/{id}/detail` — returns study header + activities tree + deviations + audits + findings + clients + countries + analytical units + samples in one round-trip
- **Activities-by-study** `GET /api/activities/by-study/{study_code}` — hierarchical sort by parent_code
- **Checkbox row selection** in `EsmGrid` with select-all, indeterminate state, selection counter, highlight
- **View switching** in Studies & Activities: List ↔ Activity Tree ↔ Activity Treelist ↔ Activity Timeline (Gantt) ↔ Activity List ↔ Field Trial View
- **`ActivityTree` component**: collapsible hierarchical tree with status chips, hours, progress %, operator name
- **`StudyDetailsPanel` component**: 8 sections matching SQL: Header, Clients, Countries, Analytical Units, Audits, Audit Findings, Deviations, Samples
- **`useRibbonAction` hook**: centralised `esm:action` event listener, ref-fresh handler avoids stale closures
- **Empty-selection guard**: clicking Activity Tree/Timeline/etc. without selecting rows shows toast and stays on list
- **Wired ribbon actions**: Studies → Tree/Treelist/Timeline/List/Field Trial/Blank Study/Clone/Validate/Cancel/PI Export/SD Export/Global Master List/Recalculate
- **CSV Export** with all SQL columns

### Iteration 2 — Module-Driven Ribbons + Real DB Persistence
- Module-specific ribbon configurations (`/app/frontend/src/lib/ribbons.js`)
- Search-on-top + Grid-below pattern with shared `SearchPanel`/`EsmGrid`
- Home > Recent reads `/api/recent-items`; Messages reads `/api/audit-trail/recent`
- Dashboard reads `/api/dashboard/user-view`; Reports reads `/api/reports/catalog`
- New/Edit dialogs persist via `POST /api/{collection}/create`

### Iteration 1 — Windows Desktop Shell
- Title bar `WU5V, eSM Stable (... on ITWW007LAP28947) IT/DEV`
- Sidebar with 18 modules, colored bullet icons, « collapse
- Single-module-at-a-time navigation; status bar with audit snippet

## Backend Tests
- **51/51 pytest pass** (`/app/backend/tests/`):
  - `backend_test.py` (26 tests — original)
  - `test_iteration2_new_endpoints.py` (9 tests)
  - `test_iteration3_studies_detail.py` (16 tests — new SQL-mirror collections + study detail aggregate + create flow)

## Frontend E2E Tests (Playwright)
- All view-switching flows pass (Tree/Treelist/Timeline/List/Field Trial/Blank Study)
- Selection counter + empty-selection guard verified
- StudyDetailsPanel renders all 6 SQL-mirror sections
- All 24 studies have activities + audits (after SEED_VERSION=4 fix)

## Backlog / Future Phases

### P0
- Refactor `server.py` (1118 LOC → split into routers/seed modules) — exceeds 700-line guideline
- Pydantic write models for `/studies/create` (StudyCreate / StudyUpdate)

### P1
- Replace `studies[:N]` slices in seed with full iteration (DONE for activities + audits)
- Edit Study dialog wired to `PUT /api/studies/{id}`
- Permissions: Rights table seeded but not enforced in UI
- Fix `react-hooks/exhaustive-deps` warnings in Finance.jsx, StudyTemplates.jsx
- Wire remaining ribbon buttons in: Specimen Management, Materials, Capacity Planning, Weighing Session, Project Management, Reports

### P2
- Real WIP report PDF generation
- File attachments on Studies/Samples (object storage)
- Multilingual (FR/DE) — i18n scaffold only
- Mongo `$lookup` pipeline for `/studies/{id}/detail` (replace N+1)
- Login page restyle to match Windows desktop login
