# Deployment Guide

Three supported deployment models — pick whichever matches your infrastructure.

| Model              | Best for                                       | Effort | DB target                           |
|--------------------|------------------------------------------------|--------|--------------------------------------|
| **A. Docker Compose** (recommended) | Internal Eurofins servers / on-prem | Low    | SQL Server (Eurodat507_EU_ESM_AS10) |
| **B. systemd + nginx** | Dedicated Linux VM                          | Medium | SQL Server                          |
| **C. Cloud hosted** | Public preview / demos                       | Low    | MongoDB (Atlas)                     |

---

## A. Docker Compose (production)

### A1. Provided `docker-compose.yml`

Create this at the repo root:

```yaml
version: "3.9"
services:
  backend:
    build: ./backend
    environment:
      DB_BACKEND: sqlserver
      SQLSERVER_HOST: ${SQLSERVER_HOST}
      SQLSERVER_PORT: ${SQLSERVER_PORT:-1433}
      SQLSERVER_DB: ${SQLSERVER_DB}
      SQLSERVER_USER: ${SQLSERVER_USER}
      SQLSERVER_PASSWORD: ${SQLSERVER_PASSWORD}
      SQLSERVER_DRIVER: pymssql
      JWT_SECRET: ${JWT_SECRET}
      CORS_ORIGINS: ${CORS_ORIGINS:-*}
    ports:
      - "8001:8001"
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      args:
        REACT_APP_BACKEND_URL: ${PUBLIC_API_URL}
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped
```

### A2. Backend Dockerfile

`backend/Dockerfile`:

```dockerfile
FROM python:3.11-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ unixodbc-dev curl gnupg \
 && curl https://packages.microsoft.com/keys/microsoft.asc | apt-key add - \
 && curl https://packages.microsoft.com/config/debian/12/prod.list > /etc/apt/sources.list.d/mssql-release.list \
 && ACCEPT_EULA=Y apt-get install -y msodbcsql18 \
 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8001
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
```

### A3. Frontend Dockerfile

`frontend/Dockerfile`:

```dockerfile
# build stage
FROM node:20-alpine AS build
WORKDIR /app
ARG REACT_APP_BACKEND_URL
ENV REACT_APP_BACKEND_URL=$REACT_APP_BACKEND_URL
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN yarn build

# run stage
FROM nginx:1.27-alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

`frontend/nginx.conf`:

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;
  location / { try_files $uri /index.html; }
  location /api/ { proxy_pass http://backend:8001; }
}
```

### A4. Deploy

```bash
cp .env.example .env        # at repo root — fill in the SQL Server creds
docker compose up -d --build
docker compose logs -f backend
```

---

## B. systemd + nginx (bare VM)

1. SSH into your Linux VM (Ubuntu 22.04+).
2. Install: `python3.11-venv`, `nodejs 20`, `nginx`.
3. Clone repo to `/opt/esm`.
4. Backend service `/etc/systemd/system/esm-backend.service`:

```ini
[Unit]
Description=Eurofins eSM Backend
After=network.target

[Service]
WorkingDirectory=/opt/esm/backend
EnvironmentFile=/opt/esm/backend/.env
ExecStart=/opt/esm/backend/.venv/bin/uvicorn server:app --host 0.0.0.0 --port 8001
Restart=on-failure
User=esm

[Install]
WantedBy=multi-user.target
```

5. Build frontend:

```bash
cd /opt/esm/frontend
yarn install && yarn build
sudo cp -r build/* /var/www/esm/
```

6. nginx site `/etc/nginx/sites-available/esm`:

```nginx
server {
  listen 80;
  server_name esm.eurofins.local;
  root /var/www/esm;
  index index.html;
  location / { try_files $uri /index.html; }
  location /api/ { proxy_pass http://127.0.0.1:8001; }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/esm /etc/nginx/sites-enabled/
sudo systemctl enable --now esm-backend nginx
```

---

## C. Cloud hosted (demo / preview)

Use the existing Emergent / cloud preview pod which already runs:
- backend on port 8001 (supervisord)
- frontend on port 3000 (yarn start with hot-reload)
- MongoDB locally
- Ingress forwards `*/api/*` → backend, everything else → frontend

No changes needed. Just push to the platform.

---

## Operational checklist

| Concern              | Recommended setup                                                  |
|----------------------|--------------------------------------------------------------------|
| HTTPS                | Terminate TLS at nginx / Eurofins reverse-proxy / load-balancer.    |
| Logs                 | `journalctl -u esm-backend -f` (systemd) or `docker compose logs -f`. |
| Backups              | SQL Server full backup nightly + transaction-log every 30 min.      |
| Monitoring           | `/api/health` from your monitoring agent every 30 s.                |
| Secret management    | Inject `.env` from your secret store (Vault / Azure Key Vault).     |
| Updates              | `git pull && docker compose up -d --build` (or `systemctl restart esm-backend`). |
| Rollback             | Tag releases; redeploy a previous image.                            |

---

## Smoke test after deploy

```bash
# auth
curl -s -X POST https://esm.eurofins.local/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"environment":"PROD","operator_code":"AS01",
       "business_unit_id":"<bu-uuid-from-bootstrap>","password":"eurofins123"}' \
  | jq .token

# health
curl https://esm.eurofins.local/api/health
```

If both succeed, the app is up.
