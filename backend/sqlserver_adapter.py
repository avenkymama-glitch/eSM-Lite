"""
SQL Server adapter for Eurofins eSM.

Activated when env `DB_BACKEND=sqlserver`. Otherwise the app uses MongoDB.

Connection is built from .env (any of the following):
  DB_BACKEND=sqlserver
  SQLSERVER_HOST=ITWW007LAP28947   # or 192.168.x.x or sql.eurofins.com
  SQLSERVER_PORT=1433
  SQLSERVER_DB=Eurodat507_EU_ESM_AS10
  SQLSERVER_USER=esm_app
  SQLSERVER_PASSWORD=*****
  SQLSERVER_DRIVER=pymssql          # or pyodbc
  SQLSERVER_TRUST_CERT=true

Why both drivers?
  - pymssql: no ODBC dependency; works out of the box on Linux containers.
  - pyodbc:  requires `ODBC Driver 18 for SQL Server` installed on the host
             but provides better Windows-auth + Always-Encrypted support.

Public surface mirrors a Motor-style "collection" so the rest of server.py
can call `db['studies'].find(...)` regardless of backend.
"""
from __future__ import annotations

import os
import re
from typing import Any, Dict, List, Optional
from urllib.parse import quote_plus
from datetime import datetime, timezone

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine


# ------------------------- collection -> table mapping -------------------------
# Maps the logical NoSQL "collection name" used throughout server.py to the
# Eurodat507_EU_ESM_AS10 SQL Server table that holds it. Extend as you wire
# more modules to the SQL schema.
COLLECTION_TABLE_MAP: Dict[str, str] = {
    "studies":                  "dbo.Studies",
    "activities":               "dbo.Activities",
    "deviations":               "dbo.Local_Deviations",
    "local_deviations":         "dbo.Local_Deviations",
    "clients":                  "dbo.Clients",
    "contacts":                 "dbo.Contacts",
    "currencies":               "dbo.Currencies",
    "legal_entities":           "dbo.LegalEntities",
    "samples":                  "dbo.Samples",
    "materials":                "dbo.Materials",
    "containers":               "dbo.Containers",
    "shipments":                "dbo.Shipments",
    "weighings":                "dbo.WeighingSessions",
    "contracts":                "dbo.Contracts",
    "invoices":                 "dbo.Invoices",
    "quotations":               "dbo.Quotations",
    "wip_reports":              "dbo.WipReports",
    "timesheets":               "dbo.Timesheets",
    "projects":                 "dbo.Projects",
    "study_templates":          "dbo.StudyTemplates",
    "study_types":              "dbo.TypesOfStudies",
    "operators":                "dbo.Operators",
    "business_units":           "dbo.BusinessUnits",
    "languages":                "dbo.Languages",
    "audit_trail":              "dbo.Local_AuditsTrailsEntries",
    "local_audits":             "dbo.Local_Audits",
    "local_audits_findings":    "dbo.Local_AuditsFindings",
    "studies_statuses":         "dbo.StudiesStatuses",
    "activities_statuses":      "dbo.ActivitiesStatuses",
    "types_of_studies":         "dbo.TypesOfStudies",
    "types_of_activities":      "dbo.TypesOfActivities",
    "countries":                "dbo.Countries",
    "sites":                    "dbo.Sites",
    "studies_clients":          "dbo.StudiesClients",
    "studies_countries":        "dbo.StudiesCountries",
    "studies_analytical_units": "dbo.StudiesAnalyticalUnits",
    "rights":                   "dbo.Rights",
    "user_groups":              "dbo.UserGroups",
    "hazards":                  "dbo.Hazards",
}


def is_enabled() -> bool:
    return os.environ.get("DB_BACKEND", "mongodb").lower() == "sqlserver"


def _build_url() -> str:
    host = os.environ.get("SQLSERVER_HOST", "localhost")
    port = os.environ.get("SQLSERVER_PORT", "1433")
    db   = os.environ.get("SQLSERVER_DB", "Eurodat507_EU_ESM_AS10")
    user = os.environ.get("SQLSERVER_USER", "")
    pwd  = os.environ.get("SQLSERVER_PASSWORD", "")
    driver = os.environ.get("SQLSERVER_DRIVER", "pymssql").lower()
    trust = os.environ.get("SQLSERVER_TRUST_CERT", "true").lower() == "true"

    if driver == "pyodbc":
        odbc = (
            f"DRIVER={{ODBC Driver 18 for SQL Server}};"
            f"SERVER={host},{port};DATABASE={db};UID={user};PWD={pwd};"
            f"TrustServerCertificate={'yes' if trust else 'no'};Encrypt=yes;"
        )
        return f"mssql+pyodbc:///?odbc_connect={quote_plus(odbc)}"
    # default pymssql
    return f"mssql+pymssql://{quote_plus(user)}:{quote_plus(pwd)}@{host}:{port}/{db}"


_engine: Optional[Engine] = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = create_engine(_build_url(), pool_pre_ping=True, future=True)
    return _engine


# ------------------------- async-style collection facade -------------------------
def _to_dict(row) -> Dict[str, Any]:
    """SQLAlchemy Row -> dict, ISO-stringify datetimes so JSON serialization works."""
    out: Dict[str, Any] = {}
    for k, v in row._mapping.items():
        out[k] = v.isoformat() if isinstance(v, datetime) else v
    # Normalise primary-key alias so frontend `id` field always exists.
    if "id" not in out and "Id" in out:
        out["id"] = out["Id"]
    return out


_SAFE_IDENT = re.compile(r"^[A-Za-z0-9_]+$")


def _q(ident: str) -> str:
    """Quote a SQL Server identifier safely (whitelist a-zA-Z0-9_)."""
    if not _SAFE_IDENT.match(ident.replace(".", "")):
        raise ValueError(f"unsafe identifier: {ident}")
    return ".".join(f"[{p}]" for p in ident.split("."))


class _SqlServerCollection:
    """Tiny Motor-like wrapper: only the calls server.py actually uses."""

    def __init__(self, table: str):
        self.table = table

    # ---- read helpers used by server.py ----
    async def find(self, flt: Optional[Dict[str, Any]] = None, *_args, **_kwargs):
        return _Cursor(self.table, flt or {})

    async def find_one(self, flt: Dict[str, Any], *_a, **_kw) -> Optional[Dict[str, Any]]:
        sql, params = _where(flt)
        with get_engine().connect() as conn:
            row = conn.execute(text(f"SELECT TOP 1 * FROM {_q(self.table)} {sql}"), params).first()
        return _to_dict(row) if row else None

    async def count_documents(self, flt: Dict[str, Any]) -> int:
        sql, params = _where(flt)
        with get_engine().connect() as conn:
            n = conn.execute(text(f"SELECT COUNT(*) FROM {_q(self.table)} {sql}"), params).scalar()
        return int(n or 0)

    async def insert_one(self, doc: Dict[str, Any]) -> None:
        cols = [c for c in doc.keys() if _SAFE_IDENT.match(c)]
        placeholders = ", ".join(f":{c}" for c in cols)
        with get_engine().begin() as conn:
            conn.execute(
                text(f"INSERT INTO {_q(self.table)} ({', '.join(_q(c) for c in cols)}) VALUES ({placeholders})"),
                doc,
            )

    async def update_one(self, flt: Dict[str, Any], update: Dict[str, Any]) -> None:
        setdoc = update.get("$set", update) if isinstance(update, dict) else {}
        sets = ", ".join(f"{_q(k)} = :u_{k}" for k in setdoc if _SAFE_IDENT.match(k))
        params = {f"u_{k}": v for k, v in setdoc.items() if _SAFE_IDENT.match(k)}
        where_sql, where_params = _where(flt, prefix="w_")
        params.update(where_params)
        with get_engine().begin() as conn:
            conn.execute(text(f"UPDATE {_q(self.table)} SET {sets} {where_sql}"), params)

    async def delete_one(self, flt: Dict[str, Any]) -> None:
        sql, params = _where(flt)
        with get_engine().begin() as conn:
            conn.execute(text(f"DELETE FROM {_q(self.table)} {sql}"), params)

    async def aggregate(self, _pipeline, *_a, **_kw):
        # We don't translate Mongo aggregation pipelines. Aggregations should be
        # done via dedicated SQL endpoints in server.py for the SQL backend.
        return _Cursor(self.table, {}, limit=0)


class _Cursor:
    def __init__(self, table: str, flt: Dict[str, Any], limit: int = 0, skip: int = 0,
                 sort_field: Optional[str] = None, sort_dir: int = 1):
        self.table, self.flt = table, flt
        self.lim, self.sk, self.sf, self.sd = limit, skip, sort_field, sort_dir

    def sort(self, field: str, direction: int = 1):
        self.sf, self.sd = field, direction
        return self

    def skip(self, n: int):
        self.sk = n
        return self

    def limit(self, n: int):
        self.lim = n
        return self

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        where_sql, params = _where(self.flt)
        order_sql = ""
        if self.sf and _SAFE_IDENT.match(self.sf):
            order_sql = f" ORDER BY [{self.sf}] {'ASC' if self.sd >= 0 else 'DESC'}"
        else:
            order_sql = " ORDER BY 1"
        page_sql = ""
        if self.sk or self.lim or length:
            top = length or self.lim or 100
            page_sql = f" OFFSET {self.sk} ROWS FETCH NEXT {top} ROWS ONLY"
        sql = f"SELECT * FROM {_q(self.table)} {where_sql}{order_sql}{page_sql}"
        with get_engine().connect() as conn:
            rows = conn.execute(text(sql), params).fetchall()
        return [_to_dict(r) for r in rows]


def _where(flt: Dict[str, Any], prefix: str = "p_") -> tuple[str, Dict[str, Any]]:
    """Translate the very limited Mongo filter shape used in server.py into SQL."""
    if not flt:
        return "", {}
    clauses: List[str] = []
    params: Dict[str, Any] = {}
    for i, (k, v) in enumerate(flt.items()):
        if not _SAFE_IDENT.match(k):
            continue
        if isinstance(v, dict) and "$ne" in v:
            key = f"{prefix}{i}"
            clauses.append(f"([{k}] IS NULL OR [{k}] <> :{key})")
            params[key] = v["$ne"]
        elif isinstance(v, dict) and "$regex" in v:
            key = f"{prefix}{i}"
            clauses.append(f"[{k}] LIKE :{key}")
            params[key] = f"%{v['$regex']}%"
        else:
            key = f"{prefix}{i}"
            clauses.append(f"[{k}] = :{key}")
            params[key] = v
    return ("WHERE " + " AND ".join(clauses)) if clauses else "", params


# ------------------------- public DB facade -------------------------
class SqlServerDB:
    """Drop-in for `db = motor_client[DB_NAME]` so server.py reads `db['studies']`."""

    def __getitem__(self, name: str) -> _SqlServerCollection:
        return _SqlServerCollection(COLLECTION_TABLE_MAP.get(name, f"dbo.{name}"))

    def __getattr__(self, name: str) -> _SqlServerCollection:
        return self[name]

    async def command(self, *_a, **_kw):
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"ok": 1.0}


def get_db() -> SqlServerDB:
    return SqlServerDB()
