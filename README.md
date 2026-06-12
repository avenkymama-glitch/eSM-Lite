# Eurofins eSM — Electronic Study Management

Enterprise **Laboratory Information Management System (LIMS)** that mimics the native
Windows desktop **eSM** application (WPF/Ribbon look-and-feel) but runs entirely in
the browser.

> Built to mirror the SQL Server schema `Eurodat507_EU_ESM_AS10`.

---

## Tech stack

| Layer       | Technology                                                                              |
|-------------|------------------------------------------------------------------------------------------|
| Frontend    | React 19, React Router, Tailwind, Shadcn/UI, lucide-react, axios, sonner                |
| Backend     | FastAPI (Python 3.11), Uvicorn, JWT auth, bcrypt                                        |
| **Database**| **Configurable** — MongoDB (default / preview)  **or**  Microsoft SQL Server (production) |
| ORM/driver  | Motor (async MongoDB) · SQLAlchemy 2 + pymssql / pyodbc                                  |
| Tests       | Pytest (backend, 51 specs), Playwright (frontend e2e)                                    |
| Docs        | OpenAPI / Swagger auto-served at `/docs` and `/redoc`                                   |
| Code-quality| SonarQube via `sonar-project.properties`                                                |

---

## Repository layout

```
/app
├── backend/
│   ├── server.py              # FastAPI app, routes, seed orchestrator
│   ├── sqlserver_adapter.py   # SQL Server drop-in (when DB_BACKEND=sqlserver)
│   ├── requirements.txt
│   ├── .env                   # active env (real values, NOT committed)
│   ├── .env.example           # template — copy to .env
│   └── tests/                 # pytest suite (51 passing)
├── frontend/
│   ├── src/
│   │   ├── modules/           # 16 module pages (Studies, Finance, Specimen, …)
│   │   ├── components/        # EsmGrid, ActivityTree, StudyDetailsPanel, ribbon, sidebar
│   │   ├── lib/               # api client, session, useRibbonAction hook
│   │   └── pages/             # Login, Shell
│   ├── package.json
│   └── .env                   # contains REACT_APP_BACKEND_URL
├── docs/
│   ├── LOCAL_SETUP.md         # step-by-step local install (Windows / macOS / Linux)
│   ├── DEPLOYMENT.md          # production deployment guide
│   └── API.md                 # API conventions & key endpoints
├── sonar-project.properties   # SonarQube config (run from repo root)
└── README.md                  # ← you are here
```

---

## Quick start (5 minutes, demo data on MongoDB)

```bash
# clone
git clone <your-repo> esm && cd esm

# backend
cd backend
cp .env.example .env                # default DB_BACKEND=mongodb works out of the box
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# frontend (new terminal)
cd ../frontend
yarn install
# edit .env: REACT_APP_BACKEND_URL=http://localhost:8001
yarn start
```

Open <http://localhost:3000>. Login as `AS01` / BU `AS-FR` / password `eurofins123`
(`PROD` env) — see `memory/test_credentials.md`.

---

## Production: point to real SQL Server (`Eurodat507_EU_ESM_AS10`)

Edit `backend/.env`:

```dotenv
DB_BACKEND=sqlserver
SQLSERVER_HOST=ITWW007LAP28947       # internal host reachable from this backend
SQLSERVER_PORT=1433
SQLSERVER_DB=Eurodat507_EU_ESM_AS10
SQLSERVER_USER=esm_app
SQLSERVER_PASSWORD=*****             # keep secret
SQLSERVER_DRIVER=pymssql             # or "pyodbc" if you've installed ODBC 18
SQLSERVER_TRUST_CERT=true
```

Restart backend — startup logs should say:

```
DB_BACKEND=sqlserver — connecting to live SQL Server; skipping auto-seed.
SQL Server connection OK.
```

Verify:

```bash
curl http://localhost:8001/api/health
# => {"status":"ok","db":"up","seed_version":null, ...}
```

The frontend automatically picks up the real data via the same `/api/{collection}/list`
endpoints — no frontend changes required.

> ⚠️ The cloud preview pod for this app **cannot** reach internal hosts like
> `ITWW007LAP28947`. SQL Server mode is intended for self-hosted deployment
> inside the Eurofins network (or a VPN-connected machine).

For full step-by-step instructions see **[docs/LOCAL_SETUP.md](docs/LOCAL_SETUP.md)**
and **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

---

## API & Swagger

| URL                    | Description                                |
|------------------------|--------------------------------------------|
| `/docs`                | Swagger UI (interactive, try-it-out)       |
| `/redoc`               | ReDoc (read-only, prettier reference)      |
| `/openapi.json`        | Raw OpenAPI 3.1 schema                     |
| `/api/health`          | Liveness + DB connectivity probe           |
| `/api/auth/login`      | POST — issues JWT                          |
| `/api/{collection}/list` | GET — generic list with pagination + `q` |
| `/api/studies/{id}/detail` | GET — full study aggregate (activities, deviations, audits, samples) |

Auth: every protected route expects `Authorization: Bearer <token>`.

---

## Testing

```bash
# backend (51 specs)
cd backend && pytest -q

# frontend e2e
cd frontend && yarn test:e2e
```

CI hint: a working test command is already wired into `package.json` (`yarn test`)
and pytest discovers `backend/tests/`.

---

## Code quality with SonarQube

`sonar-project.properties` ships at the repo root. Point your SonarQube scanner at it:

```bash
# one-time, requires a SonarQube server URL + token
sonar-scanner -Dsonar.host.url=https://sonar.yourcompany.com -Dsonar.token=$SONAR_TOKEN
```

See **[sonar-project.properties](sonar-project.properties)** for full configuration.

---

## Login credentials (demo)

| Env   | Operator | BU     | Password       |
|-------|----------|--------|-----------------|
| DEV   | `AS01`   | `AS-FR`| _(none)_        |
| PROD  | `AS01`   | `AS-FR`| `eurofins123`   |
| PROD  | `MD02`   | `AS-FR`| `eurofins123`   |
| PROD  | `JM03`   | `AS-FR`| `eurofins123`   |

---

## License

Internal Eurofins project. © Eurofins Scientific — all rights reserved.
