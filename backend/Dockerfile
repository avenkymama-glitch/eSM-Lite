FROM python:3.11-slim

WORKDIR /app

# System deps:
# - curl/gnupg for adding the Microsoft package signing key (msodbcsql18 for pyodbc)
# - gcc/g++ to build pymssql wheels on architectures Microsoft doesn't ship for
# - unixodbc-dev for pyodbc
RUN apt-get update && apt-get install -y --no-install-recommends \
        gcc g++ curl gnupg ca-certificates unixodbc-dev \
 && curl -fsSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor -o /etc/apt/keyrings/microsoft.gpg \
 && echo "deb [signed-by=/etc/apt/keyrings/microsoft.gpg] https://packages.microsoft.com/debian/12/prod bookworm main" \
        > /etc/apt/sources.list.d/mssql-release.list \
 && apt-get update \
 && ACCEPT_EULA=Y apt-get install -y msodbcsql18 \
 && rm -rf /var/lib/apt/lists/*

# Python deps
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# App
COPY . .

EXPOSE 8001

# Use a real ASGI server; do NOT enable --reload in production.
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001", "--proxy-headers"]
