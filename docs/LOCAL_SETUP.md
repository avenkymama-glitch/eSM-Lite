# Local Setup Guide

This guide walks you through running **Eurofins eSM** on your own machine.
Two modes are supported:

1. **Demo mode** — uses local MongoDB with auto-seeded sample data (fastest, no SQL Server needed).
2. **Live SQL Server mode** — connects to your actual `Eurodat507_EU_ESM_AS10` database.

---

## 1. Prerequisites

| Tool       | Version | Install                                                          |
|------------|---------|-------------------------------------------------------------------|
| Python     | 3.11+   | <https://www.python.org/downloads/>                              |
| Node.js    | 20 LTS  | <https://nodejs.org/>                                            |
| Yarn       | 1.22+   | `npm install -g yarn`                                            |
| MongoDB    | 6+      | (demo mode only) <https://www.mongodb.com/try/download/community>|
| SQL Server | 2019+   | (live mode only) — usually already provisioned by Eurofins IT     |
| Git        | latest  | <https://git-scm.com/>                                            |

> Optional but recommended: a Python virtual environment (`python -m venv .venv`).

---

## 2. Clone & install

```bash
git clone <your-repo-url> esm
cd esm
```

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

### Frontend

```bash
cd ../frontend
yarn install
# create .env if not present:
echo 'REACT_APP_BACKEND_URL=http://localhost:8001' > .env
```

---

## 3. Pick your DB mode

### 3a — Demo (MongoDB) — fastest

Edit `backend/.env`:

```dotenv
DB_BACKEND=mongodb
MONGO_URL=mongodb://localhost:27017
DB_NAME=eurofins_esm
JWT_SECRET=change-me-to-a-long-random-string
```

Start MongoDB locally (`mongod`) then start the backend (next section).
On first start, the backend auto-seeds 24 studies / 216 activities / clients /
deviations / etc. — see logs for `"Reseeding eSM demo data..."`.

### 3b — Live SQL Server (`Eurodat507_EU_ESM_AS10`)

Edit `backend/.env`:

```dotenv
DB_BACKEND=sqlserver
SQLSERVER_HOST=ITWW007LAP28947
SQLSERVER_PORT=1433
SQLSERVER_DB=Eurodat507_EU_ESM_AS10
SQLSERVER_USER=esm_app
SQLSERVER_PASSWORD=*****
SQLSERVER_DRIVER=pymssql     # or pyodbc (needs ODBC Driver 18)
SQLSERVER_TRUST_CERT=true
JWT_SECRET=change-me-to-a-long-random-string
```

#### Verifying SQL Server connectivity from your laptop

```bash
# pymssql way (no ODBC needed)
python - <<'PY'
import pymssql
conn = pymssql.connect(server="ITWW007LAP28947", port=1433,
                       user="esm_app", password="*****",
                       database="Eurodat507_EU_ESM_AS10")
print(conn.execute_scalar("SELECT TOP 1 study_code FROM dbo.Studies"))
PY
```

If that prints a value, the backend will too.

#### Installing the ODBC driver (only if `SQLSERVER_DRIVER=pyodbc`)

| OS         | Command                                                                                      |
|------------|----------------------------------------------------------------------------------------------|
| Ubuntu/Debian | `curl https://packages.microsoft.com/keys/microsoft.asc \| sudo apt-key add - && sudo curl https://packages.microsoft.com/config/ubuntu/22.04/prod.list \| sudo tee /etc/apt/sources.list.d/mssql-release.list && sudo ACCEPT_EULA=Y apt-get install -y msodbcsql18` |
| macOS      | `brew tap microsoft/mssql-release https://github.com/Microsoft/homebrew-mssql-release && brew install msodbcsql18` |
| Windows    | Download from <https://learn.microsoft.com/sql/connect/odbc/download-odbc-driver-for-sql-server> |

---

## 4. Run

Open **two terminals**.

**Terminal 1 — backend**

```bash
cd backend
source .venv/bin/activate
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

Expected log:

```
INFO  Uvicorn running on http://0.0.0.0:8001
INFO  esm: DB_BACKEND=sqlserver — connecting to live SQL Server; skipping auto-seed.
INFO  esm: SQL Server connection OK.
```

**Terminal 2 — frontend**

```bash
cd frontend
yarn start
```

Open <http://localhost:3000> → login with credentials from `memory/test_credentials.md`.

---

## 5. Sanity checks

```bash
curl http://localhost:8001/api/health
# {"status":"ok","db":"up", ...}

curl http://localhost:8001/docs
# Swagger UI HTML
```

Browse to `http://localhost:8001/docs` for the interactive API explorer.

---

## 6. Troubleshooting

| Symptom                                            | Fix                                                                                                            |
|----------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| `pymssql.OperationalError: Adaptive Server connection failed` | Wrong host/port, firewall blocking 1433, or SQL Server not allowing TCP/IP. Enable TCP in **SQL Server Configuration Manager → Protocols**. |
| `IM002 Driver not found` (pyodbc)                  | ODBC Driver 18 not installed — see section 3b above.                                                            |
| Frontend shows "Network error"                     | `REACT_APP_BACKEND_URL` in `frontend/.env` doesn't match the running backend. Update + restart `yarn start`.    |
| `Login failed`                                     | Operator codes / passwords live in `memory/test_credentials.md` for demo mode. In live mode the user must exist in `dbo.Operators`. |
| Auto-seed loops on every restart                   | Mongo isn't persisting. Make sure `MONGO_URL` points to a real running mongod with a data dir, not in-memory.   |
| Stuck on splash screen                             | Check browser devtools → Network — look for failing `/api/auth/bootstrap` calls.                                |

---

## 7. Tests

```bash
cd backend && pytest -q             # 51 specs
cd frontend && yarn test            # React tests
```

---

## Next steps

- Read **[DEPLOYMENT.md](DEPLOYMENT.md)** for production rollout.
- Read **[API.md](API.md)** for the full endpoint reference.
