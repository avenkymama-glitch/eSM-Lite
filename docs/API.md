# API Reference

The Eurofins eSM backend exposes a versioned REST API rooted at `/api`.
Interactive documentation is auto-served:

| URL              | Description                              |
|------------------|------------------------------------------|
| `/docs`          | Swagger UI (try-it-out)                  |
| `/redoc`         | ReDoc reference                          |
| `/openapi.json`  | Raw OpenAPI 3.1 schema                   |

## Conventions

- **Authentication**: JWT bearer token issued by `POST /api/auth/login`.
  Send `Authorization: Bearer <token>` on every other route.
- **Pagination**: `?page=1&page_size=25` on every list endpoint.
- **Search**: `?q=<keyword>` performs case-insensitive search across `name`, `code`, primary code-field, `title`.
- **Soft-delete**: rows with `is_deleted=true` are excluded from `list`.
- **Timestamps**: ISO 8601 UTC strings (`"2026-02-12T08:00:00+00:00"`).

## Core endpoints

| Method | Path                                  | Purpose                                       |
|--------|---------------------------------------|------------------------------------------------|
| POST   | `/api/auth/login`                     | Exchange operator code + BU + password for JWT |
| GET    | `/api/auth/bootstrap`                 | List BUs + languages + environments            |
| GET    | `/api/auth/me`                        | Current operator profile                       |
| GET    | `/api/health`                         | Liveness + DB connectivity                     |
| GET    | `/api/modules`                        | List modules the current user can access       |
| GET    | `/api/dashboard/kpis`                 | Headline KPIs                                  |
| GET    | `/api/dashboard/user-view`            | Personalised dashboard panes                   |
| GET    | `/api/audit-trail/recent?limit=50`    | Recent audit-trail rows                        |
| GET    | `/api/recent-items`                   | Items recently opened by the current operator  |
| POST   | `/api/recent-items/track`             | Record an open/edit event                      |
| GET    | `/api/search/global?q=…`              | Cross-collection search                        |
| GET    | `/api/reports/catalog`                | Available report definitions                   |
| GET    | `/api/studies/{id}/detail`            | Full study aggregate (activities, deviations…) |
| GET    | `/api/activities/by-study/{code}`     | Hierarchical activities for one study          |

## Generic CRUD (per collection)

Every whitelisted collection (see `LIST_COLLECTIONS` in `server.py`) supports:

| Method | Path                              | Purpose          |
|--------|-----------------------------------|------------------|
| GET    | `/api/{collection}/list`          | Paginated list   |
| GET    | `/api/{collection}/{id}`          | Read one         |
| POST   | `/api/{collection}/create`        | Create           |
| PUT    | `/api/{collection}/{id}`          | Update (partial) |
| DELETE | `/api/{collection}/{id}`          | Soft delete      |

Whitelisted collections include: `studies`, `activities`, `deviations`, `clients`,
`contacts`, `materials`, `samples`, `containers`, `shipments`, `weighings`,
`contracts`, `invoices`, `quotations`, `wip_reports`, `timesheets`, `projects`,
`study_templates`, `study_types`, `operators`, `audit_trail`, `dashboard_kpis`,
`websites`, `capacity`, `currencies`, `legal_entities`, `studies_clients`,
`studies_countries`, `studies_analytical_units`, `local_audits`,
`local_audits_findings`, `studies_statuses`, `activities_statuses`,
`types_of_studies`, `types_of_activities`, `countries`, `sites`.

## SQL Server adapter

When `DB_BACKEND=sqlserver`, every collection above is mapped to the corresponding
`dbo.<Table>` in `Eurodat507_EU_ESM_AS10`. The mapping is declared in
`backend/sqlserver_adapter.py → COLLECTION_TABLE_MAP`. Extend it if you add
new collections.

## Example session

```bash
API=http://localhost:8001/api

# 1. Bootstrap → pick a Business Unit
BU=$(curl -s $API/auth/bootstrap | jq -r '.business_units[0].id')

# 2. Login → JWT
TOKEN=$(curl -s -X POST $API/auth/login \
  -H 'Content-Type: application/json' \
  -d "{\"environment\":\"PROD\",\"operator_code\":\"AS01\",
       \"business_unit_id\":\"$BU\",\"password\":\"eurofins123\"}" \
  | jq -r .token)

# 3. Read studies
curl -s -H "Authorization: Bearer $TOKEN" "$API/studies/list?page_size=5" | jq

# 4. Aggregate one study
STUDY=$(curl -s -H "Authorization: Bearer $TOKEN" "$API/studies/list?page_size=1" | jq -r .items[0].id)
curl -s -H "Authorization: Bearer $TOKEN" $API/studies/$STUDY/detail | jq
```
