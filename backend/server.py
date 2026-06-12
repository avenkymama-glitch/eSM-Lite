"""
Eurofins eSM (Electronic Study Management) - LIMS Backend
Single-file FastAPI server with MongoDB persistence and module-based routers.
"""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os
import uuid
import logging
import jwt
import bcrypt
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ---- DB backend selector (mongodb | sqlserver) ----
DB_BACKEND = os.environ.get("DB_BACKEND", "mongodb").lower()

if DB_BACKEND == "sqlserver":
    # Read straight from Eurodat507_EU_ESM_AS10 SQL Server.
    # Auto-seeding is skipped — the schema is expected to already exist.
    from sqlserver_adapter import get_db as _get_sql_db, get_engine as _get_sql_engine
    db = _get_sql_db()
    client = None  # no motor client
    mongo_url = None
else:
    mongo_url = os.environ["MONGO_URL"]
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET", "eurofins-esm-dev-secret-key-change-in-prod")
JWT_ALG = "HS256"
JWT_TTL_HOURS = 12

app = FastAPI(
    title="Eurofins eSM API",
    version="1.1.0",
    description=(
        "**Eurofins eSM (Electronic Study Management)** - Enterprise LIMS backend.\n\n"
        "MongoDB-backed FastAPI service mirroring the `Eurodat507_EU_ESM_AS10` SQL Server schema.\n\n"
        "## Key concepts\n"
        "- **Auth**: JWT bearer tokens issued by `/api/auth/login` (12h TTL).\n"
        "- **Generic CRUD**: every business collection is exposed via "
        "`/api/{collection}/list|create|{id}` (whitelisted in `LIST_COLLECTIONS`).\n"
        "- **Aggregates**: `/api/studies/{id}/detail` returns the full study graph in one call.\n"
        "- **Audit Trail**: every write is recorded in `audit_trail` and surfaced via `/api/audit-trail/recent`.\n\n"
        "Auth: send `Authorization: Bearer <token>` for every endpoint except `/auth/login`, "
        "`/auth/bootstrap`, `/health`."
    ),
    openapi_tags=[
        {"name": "Auth", "description": "Login, bootstrap, identity."},
        {"name": "Dashboard", "description": "KPI tiles, recent items, user-view panes."},
        {"name": "Studies", "description": "Studies, activities, deviations, audits."},
        {"name": "CRUD", "description": "Generic per-collection list / get / create / update / delete."},
        {"name": "Search", "description": "Global cross-collection search."},
        {"name": "System", "description": "Health & meta."},
    ],
)
api = APIRouter(prefix="/api")


@app.get("/api/health", tags=["System"])
async def health() -> Dict[str, Any]:
    """Liveness probe. Reports DB connectivity + seed version."""
    try:
        await db.command("ping")
        meta = await db.meta.find_one({"id": "seed-marker"}, {"_id": 0})
        return {
            "status": "ok",
            "service": "eurofins-esm-api",
            "version": "1.1.0",
            "db": "up",
            "seed_version": (meta or {}).get("seed_version"),
            "timestamp": now_iso(),
        }
    except Exception as exc:
        return {"status": "degraded", "db": "down", "error": str(exc), "timestamp": now_iso()}

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("esm")


# ---------- Models ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


class Token(BaseModel):
    token: str
    operator: Dict[str, Any]
    business_unit: Dict[str, Any]
    environment: str
    db_name: str


class LoginIn(BaseModel):
    operator_code: str
    business_unit_id: str
    language: str = "en"
    password: Optional[str] = None
    target_operator_code: Optional[str] = None
    environment: str = "DEV"  # DEV | QA | PROD | AS01


# ---------- Helpers ----------
def make_token(payload: Dict[str, Any]) -> str:
    payload = {**payload, "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_TTL_HOURS)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def decode_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}")


async def get_current_user(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    return decode_token(authorization.split(" ", 1)[1])


def strip_id(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if doc is None:
        return None
    doc.pop("_id", None)
    return doc


async def audit(operator_code: str, action: str, module: str, details: str = "") -> None:
    entry = {
        "id": new_id(),
        "operator_code": operator_code,
        "action": action,
        "module": module,
        "details": details,
        "timestamp": now_iso(),
    }
    await db.audit_trail.insert_one(entry)


# ---------- Auth helpers ----------
async def _resolve_operator_and_bu(body: LoginIn) -> tuple[Dict[str, Any], Dict[str, Any]]:
    op = await db.operators.find_one({"operator_code": body.operator_code, "is_deleted": False})
    if not op:
        raise HTTPException(status_code=401, detail="Operator not found")

    bu = await db.business_units.find_one({"id": body.business_unit_id, "is_deleted": False})
    if not bu:
        raise HTTPException(status_code=400, detail="Business unit not found")

    if body.business_unit_id not in op.get("business_units", []):
        raise HTTPException(status_code=403, detail="Operator not authorized for this Business Unit")

    return op, bu


def _check_password(plaintext: str, hashed: str) -> bool:
    return bcrypt.checkpw(plaintext.encode(), hashed.encode())


async def _authenticate_for_env(env: str, body: LoginIn, op: Dict[str, Any]) -> Dict[str, Any]:
    """Return the acting operator according to the environment rules."""
    if env == "DEV":
        return op
    if env == "QA":
        if not body.password or not body.target_operator_code:
            raise HTTPException(status_code=400, detail="QA requires target_operator_code + password")
        target = await db.operators.find_one(
            {"operator_code": body.target_operator_code, "is_deleted": False}
        )
        if not target:
            raise HTTPException(status_code=401, detail="Target operator not found")
        if not _check_password(body.password, target["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid password for target operator")
        return target
    # PROD / AS01
    if not body.password:
        raise HTTPException(status_code=400, detail="Password required")
    if not _check_password(body.password, op["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid password")
    return op


async def _build_login_response(
    acting_op: Dict[str, Any], op: Dict[str, Any], bu: Dict[str, Any], body: LoginIn, env: str
) -> Token:
    perms = await db.rights.find({"operator_code": acting_op["operator_code"]}).to_list(500)
    token = make_token({
        "operator_code": acting_op["operator_code"],
        "operator_name": acting_op["name"],
        "business_unit_id": bu["id"],
        "business_unit_name": bu["name"],
        "environment": env,
        "language": body.language,
        "logged_by": op["operator_code"],
    })
    await audit(op["operator_code"], "LOGIN", "Auth", f"env={env} as={acting_op['operator_code']}")
    return Token(
        token=token,
        operator={
            "code": acting_op["operator_code"],
            "name": acting_op["name"],
            "email": acting_op.get("email"),
            "title": acting_op.get("title"),
            "rights": [strip_id(p) for p in perms],
        },
        business_unit={"id": bu["id"], "name": bu["name"], "code": bu["code"]},
        environment=env,
        db_name=os.environ.get("DB_NAME", "esm"),
    )


# ---------- Auth ----------
@api.post("/auth/login", response_model=Token, tags=["Auth"])
async def login(body: LoginIn) -> Token:
    op, bu = await _resolve_operator_and_bu(body)
    env = body.environment.upper()
    acting_op = await _authenticate_for_env(env, body, op)
    return await _build_login_response(acting_op, op, bu, body, env)


@api.get("/auth/bootstrap")
async def bootstrap() -> Dict[str, Any]:
    bus = await db.business_units.find({"is_deleted": False}, {"_id": 0}).to_list(100)
    langs = await db.languages.find({}, {"_id": 0}).to_list(20)
    return {"business_units": bus, "languages": langs, "environments": ["DEV", "QA", "PROD", "AS01"]}


@api.get("/auth/me")
async def me(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    return user


# ---------- Dashboard / KPIs / Search (must be BEFORE generic CRUD to avoid route shadowing) ----------
@api.get("/dashboard/kpis")
async def dashboard_kpis_route(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    studies = await db.studies.count_documents({"is_deleted": {"$ne": True}})
    open_studies = await db.studies.count_documents({"is_deleted": {"$ne": True}, "status": "Active"})
    invoices = await db.invoices.count_documents({"is_deleted": {"$ne": True}, "status": "Pending"})
    samples = await db.samples.count_documents({"is_deleted": {"$ne": True}})
    materials = await db.materials.count_documents({"is_deleted": {"$ne": True}})
    deviations = await db.deviations.count_documents({"is_deleted": {"$ne": True}, "status": "Open"})
    cv = await db.contracts.aggregate(
        [{"$match": {"is_deleted": {"$ne": True}}}, {"$group": {"_id": None, "total": {"$sum": "$value"}}}]
    ).to_list(1)
    total_contract_value = cv[0]["total"] if cv else 0
    return {
        "active_studies": open_studies,
        "total_studies": studies,
        "pending_invoices": invoices,
        "registered_samples": samples,
        "materials_in_stock": materials,
        "open_deviations": deviations,
        "total_contract_value": total_contract_value,
    }


@api.get("/audit-trail/recent")
async def audit_recent_route(limit: int = 50, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, List[Dict[str, Any]]]:
    rows = await db.audit_trail.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return {"items": rows}


_CODE_FIELDS: tuple[str, ...] = (
    "study_code", "project_code", "invoice_code", "contract_code",
    "quote_code", "material_code", "sample_code", "client_code", "code",
)


def _pick_code(doc: Dict[str, Any], fallback: str) -> str:
    for field in _CODE_FIELDS:
        val = doc.get(field)
        if val:
            return val
    return fallback


async def _resolve_recent_doc(collection: str, item_id: str) -> Optional[Dict[str, Any]]:
    if collection not in LIST_COLLECTIONS:
        return None
    return await db[collection].find_one({"id": item_id}, {"_id": 0})


def _build_recent_entry(doc: Dict[str, Any], collection: str, item_id: str, audit_row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "collection": collection,
        "id": item_id,
        "code": _pick_code(doc, item_id[:8]),
        "title": doc.get("title") or doc.get("name") or "",
        "action": audit_row["action"],
        "timestamp": audit_row["timestamp"],
    }


@api.get("/recent-items")
async def recent_items_route(limit: int = 25, user=Depends(get_current_user)) -> Dict[str, List[Dict[str, Any]]]:
    """Recent items touched by the current operator (drives Home > Recent)."""
    rows = await db.audit_trail.find(
        {"operator_code": user["operator_code"], "action": {"$in": ["CREATE", "UPDATE", "VIEW"]}},
        {"_id": 0},
    ).sort("timestamp", -1).limit(200).to_list(200)

    seen: set[str] = set()
    out: List[Dict[str, Any]] = []
    for r in rows:
        key = r.get("details") or ""
        if not key or key in seen:
            continue
        seen.add(key)
        collection, _, item_id = key.partition(":")
        if not item_id:
            continue
        doc = await _resolve_recent_doc(collection, item_id)
        if doc:
            out.append(_build_recent_entry(doc, collection, item_id, r))
        if len(out) >= limit:
            break
    return {"items": out}


@api.post("/recent-items/track")
async def track_view(body: Dict[str, Any], user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, bool]:
    """Frontend calls this when a user opens/views an item to record it in recent."""
    collection = body.get("collection")
    item_id = body.get("id")
    if not collection or not item_id:
        raise HTTPException(status_code=400, detail="collection and id required")
    await audit(user["operator_code"], "VIEW", collection, f"{collection}:{item_id}")
    return {"ok": True}


@api.get("/dashboard/user-view")
async def dashboard_user_view(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, List[Dict[str, Any]]]:
    """Returns the 4-quadrant data for the dashboard: my active studies, activities today,
    activities next 7 days, my overdue activities. Filters by operator where applicable."""
    op = user["operator_code"]
    my_studies = await db.studies.find(
        {"is_deleted": {"$ne": True}, "status": {"$in": ["Active", "Draft"]}, "director": op},
        {"_id": 0},
    ).limit(100).to_list(100)
    # Fallback: if user has no studies as director, show all active
    if not my_studies:
        my_studies = await db.studies.find(
            {"is_deleted": {"$ne": True}, "status": "Active"}, {"_id": 0}
        ).limit(50).to_list(50)

    today_iso = datetime.now(timezone.utc).date().isoformat()
    next_week_iso = (datetime.now(timezone.utc).date() + timedelta(days=7)).isoformat()

    activities_today = await db.activities.find(
        {"is_deleted": {"$ne": True}, "start_date": {"$lte": today_iso}, "end_date": {"$gte": today_iso}},
        {"_id": 0},
    ).limit(50).to_list(50)

    activities_week = await db.activities.find(
        {"is_deleted": {"$ne": True}, "start_date": {"$lte": next_week_iso}, "end_date": {"$gte": today_iso}},
        {"_id": 0},
    ).limit(100).to_list(100)

    overdue = await db.activities.find(
        {"is_deleted": {"$ne": True}, "end_date": {"$lt": today_iso}, "status": {"$ne": "Completed"}},
        {"_id": 0},
    ).limit(50).to_list(50)

    return {
        "my_active_studies": my_studies,
        "activities_today": activities_today,
        "activities_next_7_days": activities_week,
        "my_overdue_activities": overdue,
    }


@api.get("/reports/catalog")
async def reports_catalog(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """Returns the catalog of available report definitions, grouped."""
    return {
        "groups": [
            {
                "name": "eSM Finance Reports",
                "reports": [
                    "BUManager_IntercoInvoice",
                    "BUManager_SponsorInvoice",
                    "CancelledActivityWithRevenue",
                    "ContractStudyReport",
                    "ContractsWhereAllocatedRevenueNotEqualTo100Percentage",
                    "QuotationListWithRevenueValues",
                    "QuotationListWithRevenueValues_V1(SU+TS+Estimated Hours)",
                    "QuotationListWithRevenueValues_VI(SU+TS)",
                    "Quoted Estimated Hours vs Actual Study Hours",
                    "QuoteForecast_SBU Values Matrix",
                    "QuoteForecast_TestSystem",
                    "Revenue Change Audit Report",
                ],
            },
            {
                "name": "Specimen Logistics Reports",
                "reports": [
                    "ShipmentsByDestination",
                    "ContainersByLocation",
                    "SamplesAtRisk",
                    "ColdChainAlerts",
                ],
            },
            {
                "name": "Studies Management Reports",
                "reports": [
                    "StudiesByStatus",
                    "ActiveStudiesPerDirector",
                    "DeviationSummary",
                    "AuditFindings",
                    "ProtocolAmendmentLog",
                ],
            },
        ]
    }


@api.get("/search/global")
async def global_search_route(q: str, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, List[Dict[str, Any]]]:
    results: List[Dict[str, Any]] = []
    targets = [
        ("studies", "study_code", "Studies"),
        ("clients", "client_code", "Clients"),
        ("materials", "material_code", "Materials"),
        ("samples", "sample_code", "Samples"),
        ("invoices", "invoice_code", "Invoices"),
        ("contracts", "contract_code", "Contracts"),
    ]
    for col, code_field, label in targets:
        flt = {
            "is_deleted": {"$ne": True},
            "$or": [
                {code_field: {"$regex": q, "$options": "i"}},
                {"name": {"$regex": q, "$options": "i"}},
                {"title": {"$regex": q, "$options": "i"}},
            ],
        }
        rows = await db[col].find(flt, {"_id": 0}).limit(5).to_list(5)
        for r in rows:
            results.append({
                "module": label,
                "collection": col,
                "id": r.get("id"),
                "code": r.get(code_field) or r.get("code"),
                "title": r.get("title") or r.get("name") or "",
            })
    return {"results": results}


@api.get("/modules")
async def modules_route(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, List[Dict[str, str]]]:
    return {"modules": MODULES}


# ---------- Studies aggregate / detail ----------
@api.get("/studies/{study_id}/detail")
async def study_detail_route(study_id: str, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """Returns a full study aggregate: header + activities tree + clients + countries + analytical units + audits + deviations."""
    study = await db.studies.find_one({"id": study_id, "is_deleted": {"$ne": True}}, {"_id": 0})
    if not study:
        raise HTTPException(status_code=404, detail="Study not found")
    code = study["study_code"]
    activities = await db.activities.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(500)
    deviations = await db.deviations.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(200)
    audits = await db.local_audits.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(100)
    audit_ids = [a["id"] for a in audits]
    findings = await db.local_audits_findings.find(
        {"audit_id": {"$in": audit_ids}, "is_deleted": {"$ne": True}}, {"_id": 0}
    ).to_list(500) if audit_ids else []
    sclients = await db.studies_clients.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(50)
    scountries = await db.studies_countries.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(50)
    sunits = await db.studies_analytical_units.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(50)
    samples = await db.samples.find({"study_code": code, "is_deleted": {"$ne": True}}, {"_id": 0}).to_list(200)
    await audit(user["operator_code"], "VIEW", "Studies", f"studies:{study_id}")
    return {
        "study": study,
        "activities": activities,
        "deviations": deviations,
        "audits": audits,
        "audit_findings": findings,
        "clients": sclients,
        "countries": scountries,
        "analytical_units": sunits,
        "samples": samples,
    }


@api.get("/activities/by-study/{study_code}")
async def activities_by_study(study_code: str, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, List[Dict[str, Any]]]:
    """Returns activities for the given study, sorted by hierarchy (parent first)."""
    rows = await db.activities.find(
        {"study_code": study_code, "is_deleted": {"$ne": True}}, {"_id": 0}
    ).sort([("parent_code", 1), ("activity_code", 1)]).to_list(500)
    return {"items": rows}


# ---------- Generic CRUD factory ----------
LIST_COLLECTIONS = {
    "studies": ("StudiesActivities", "study_code"),
    "activities": ("StudiesActivities", "activity_code"),
    "deviations": ("StudiesActivities", "code"),
    "clients": ("StudyClients", "client_code"),
    "partners": ("StudyClients", "partner_code"),
    "materials": ("Materials", "material_code"),
    "hazards": ("Materials", "code"),
    "samples": ("SpecimenManagement", "sample_code"),
    "containers": ("StorageShipment", "container_code"),
    "shipments": ("StorageShipment", "tracking_number"),
    "weighings": ("WeighingSession", "session_code"),
    "contracts": ("Finance", "contract_code"),
    "invoices": ("Finance", "invoice_code"),
    "quotations": ("Finance", "quote_code"),
    "wip_reports": ("Finance", "report_code"),
    "timesheets": ("Timesheet", "week_start"),
    "projects": ("ProjectManagement", "project_code"),
    "study_templates": ("StudyTemplates", "code"),
    "study_types": ("StudyConfiguration", "code"),
    "reports": ("Reports", "code"),
    "scheduled_reports": ("Reports", "code"),
    "operators": ("Home", "operator_code"),
    "audit_trail": ("AuditTrail", "id"),
    "dashboard_kpis": ("Dashboard", "code"),
    "websites": ("EurofinsWebSites", "code"),
    "capacity": ("CapacityPlanning", "code"),
    "ghost_activities": ("CapacityPlanning", "code"),
    "hello": ("HelloWorld", "code"),
    # SQL-mirror lookups + link tables
    "studies_statuses": ("StudyConfiguration", "code"),
    "activities_statuses": ("StudyConfiguration", "code"),
    "types_of_studies": ("StudyConfiguration", "code"),
    "types_of_activities": ("StudyConfiguration", "code"),
    "countries": ("StudyConfiguration", "iso2"),
    "sites": ("StudyConfiguration", "code"),
    "studies_clients": ("StudyClients", "study_code"),
    "studies_countries": ("StudyConfiguration", "study_code"),
    "studies_analytical_units": ("StudyConfiguration", "study_code"),
    "local_audits": ("AuditTrail", "audit_code"),
    "local_audits_findings": ("AuditTrail", "audit_id"),
    "contacts": ("StudyClients", "contact_code"),
    "currencies": ("StudyConfiguration", "currency_code"),
    "legal_entities": ("StudyConfiguration", "legal_entity_code"),
    "local_deviation_statuses": ("StudyConfiguration", "code"),
    "local_deviation_categories": ("StudyConfiguration", "code"),
    "local_deviation_reasons": ("StudyConfiguration", "code"),
}


@api.get("/{collection}/list")
async def list_items(
    collection: str,
    page: int = 1,
    page_size: int = 25,
    q: Optional[str] = None,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if collection not in LIST_COLLECTIONS:
        raise HTTPException(status_code=404, detail=f"Unknown collection {collection}")
    coll = db[collection]
    flt: Dict[str, Any] = {"is_deleted": {"$ne": True}}
    if q:
        flt["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"code": {"$regex": q, "$options": "i"}},
            {LIST_COLLECTIONS[collection][1]: {"$regex": q, "$options": "i"}},
            {"title": {"$regex": q, "$options": "i"}},
        ]
    total = await coll.count_documents(flt)
    cursor = coll.find(flt, {"_id": 0}).sort("created_on", -1).skip((page - 1) * page_size).limit(page_size)
    items = await cursor.to_list(page_size)
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@api.get("/{collection}/{item_id}")
async def get_item(collection: str, item_id: str, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if collection not in LIST_COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    doc = await db[collection].find_one({"id": item_id, "is_deleted": {"$ne": True}}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return doc


@api.post("/{collection}/create")
async def create_item(collection: str, body: Dict[str, Any], user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if collection not in LIST_COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    doc = {
        **body,
        "id": new_id(),
        "is_deleted": False,
        "created_on": now_iso(),
        "created_by": user["operator_code"],
        "modified_on": now_iso(),
        "modified_by": user["operator_code"],
        "row_version": new_id(),
    }
    await db[collection].insert_one(doc)
    await audit(user["operator_code"], "CREATE", LIST_COLLECTIONS[collection][0], f"{collection}:{doc['id']}")
    doc.pop("_id", None)
    return doc


@api.put("/{collection}/{item_id}")
async def update_item(collection: str, item_id: str, body: Dict[str, Any], user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if collection not in LIST_COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    existing = await db[collection].find_one({"id": item_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Not found")
    if body.get("row_version") and existing.get("row_version") and body["row_version"] != existing["row_version"]:
        raise HTTPException(status_code=409, detail="Concurrency conflict – record changed by another user")
    update = {
        **{k: v for k, v in body.items() if k not in ("id", "_id", "created_on", "created_by")},
        "modified_on": now_iso(),
        "modified_by": user["operator_code"],
        "row_version": new_id(),
    }
    await db[collection].update_one({"id": item_id}, {"$set": update})
    await audit(user["operator_code"], "UPDATE", LIST_COLLECTIONS[collection][0], f"{collection}:{item_id}")
    doc = await db[collection].find_one({"id": item_id}, {"_id": 0})
    return doc


@api.delete("/{collection}/{item_id}")
async def delete_item(collection: str, item_id: str, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, bool]:
    if collection not in LIST_COLLECTIONS:
        raise HTTPException(status_code=404, detail="Unknown collection")
    res = await db[collection].update_one(
        {"id": item_id}, {"$set": {"is_deleted": True, "modified_on": now_iso(), "modified_by": user["operator_code"]}}
    )
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Not found")
    await audit(user["operator_code"], "DELETE", LIST_COLLECTIONS[collection][0], f"{collection}:{item_id}")
    return {"ok": True}


# ---------- Module config ----------
MODULES = [
    {"key": "home", "name": "Home", "icon": "Home", "group": "Workspace"},
    {"key": "dashboard", "name": "Dashboard", "icon": "LayoutDashboard", "group": "Workspace"},
    {"key": "studies-activities", "name": "Studies & Activities", "icon": "FlaskConical", "group": "Operations"},
    {"key": "finance", "name": "Finance", "icon": "Banknote", "group": "Business"},
    {"key": "specimen-management", "name": "Specimen Management", "icon": "TestTube", "group": "Operations"},
    {"key": "storage-shipment", "name": "Storage & Shipment", "icon": "Truck", "group": "Operations"},
    {"key": "weighing-session", "name": "Weighing Session", "icon": "Scale", "group": "Operations"},
    {"key": "materials", "name": "Materials", "icon": "Beaker", "group": "Operations"},
    {"key": "study-clients", "name": "Study Clients", "icon": "Users", "group": "Business"},
    {"key": "timesheet", "name": "Timesheet", "icon": "Clock", "group": "Workspace"},
    {"key": "capacity-planning", "name": "Capacity Planning", "icon": "CalendarRange", "group": "Workspace"},
    {"key": "project-management", "name": "Project Management", "icon": "FolderKanban", "group": "Workspace"},
    {"key": "reports", "name": "Reports", "icon": "FileBarChart", "group": "Business"},
    {"key": "audit-trail", "name": "Audit Trail", "icon": "ShieldCheck", "group": "Admin"},
    {"key": "study-templates", "name": "Study Templates", "icon": "FileText", "group": "Admin"},
    {"key": "study-configuration", "name": "Study Configuration", "icon": "Settings2", "group": "Admin"},
    {"key": "eurofins-websites", "name": "Eurofins WebSites", "icon": "Globe", "group": "Admin"},
    {"key": "hello-world", "name": "Hello World", "icon": "Sparkles", "group": "Admin"},
]


@api.get("/modules-list-deprecated")
async def modules(user=Depends(get_current_user)):
    return {"modules": MODULES}


# ---------- Seed helpers (split per entity for readability) ----------
async def _seed_languages_and_business_units() -> List[Dict[str, Any]]:
    await db.languages.insert_many([
        {"code": "en", "name": "English"},
        {"code": "fr", "name": "Français"},
        {"code": "de", "name": "Deutsch"},
    ])
    bus = [
        {"id": new_id(), "code": "AS-FR", "name": "AgroScience France", "country": "France", "is_deleted": False},
        {"id": new_id(), "code": "AS-DE", "name": "AgroScience Germany", "country": "Germany", "is_deleted": False},
        {"id": new_id(), "code": "PHA-UK", "name": "Pharma Discovery UK", "country": "United Kingdom", "is_deleted": False},
    ]
    await db.business_units.insert_many(bus)
    return bus


async def _seed_operators_and_rights(bus: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    pw_hash = bcrypt.hashpw(b"eurofins123", bcrypt.gensalt()).decode()
    operators = [
        {
            "id": new_id(), "operator_code": "AS01", "name": "Alex Schmidt",
            "email": "alex.schmidt@eurofins.example", "title": "Senior Study Director",
            "password_hash": pw_hash, "business_units": [b["id"] for b in bus],
            "is_deleted": False,
        },
        {
            "id": new_id(), "operator_code": "MD02", "name": "Marie Dubois",
            "email": "marie.dubois@eurofins.example", "title": "Quality Manager",
            "password_hash": pw_hash, "business_units": [bus[0]["id"]],
            "is_deleted": False,
        },
        {
            "id": new_id(), "operator_code": "JM03", "name": "James Miller",
            "email": "james.miller@eurofins.example", "title": "Lab Technician",
            "password_hash": pw_hash, "business_units": [bus[2]["id"]],
            "is_deleted": False,
        },
    ]
    await db.operators.insert_many(operators)
    await db.rights.insert_many(
        [{"operator_code": o["operator_code"], "right": r} for o in operators for r in ["READ", "WRITE", "APPROVE"]]
    )
    return operators


async def _seed_clients() -> List[Dict[str, Any]]:
    """Mirror dbo.Clients with rich CRM fields."""
    names = ["BASF SE", "Bayer CropScience", "Syngenta AG", "Corteva Agriscience", "FMC Corp"]
    countries = ["DE", "DE", "CH", "US", "US"]
    cities = ["Ludwigshafen", "Monheim am Rhein", "Basel", "Indianapolis", "Philadelphia"]
    zips = ["67056", "40789", "4002", "46268", "19104"]
    streets = ["Carl-Bosch-Str. 38", "Alfred-Nobel-Str. 50", "Schwarzwaldallee 215", "9330 Zionsville Rd", "2929 Walnut St"]
    vats = ["DE149945001", "DE119819537", "CHE-116.305.598", "US-46-3489156", "US-23-6090020"]
    legal_holdings = ["BASF Group", "Bayer Group", "Syngenta Holdings", "Corteva Inc.", "FMC Industries"]
    salesmen = ["AS01", "MD02", "JM03", "AS01", "MD02"]
    asm = ["AS01", "AS01", "MD02", "JM03", "AS01"]
    categories = ["Tier-1 Strategic", "Tier-1 Strategic", "Tier-2 Growth", "Tier-1 Strategic", "Tier-2 Growth"]
    payment_terms = [30, 45, 60, 30, 30]
    clients = [
        {
            "id": new_id(),
            "client_code": f"CL{1001 + i}", "name": n, "client_name": n,
            "internal_name": n.split()[0],
            "address_line_1": streets[i], "address_line_2": "", "address_line_3": "",
            "city": cities[i], "state": "", "zip_code": zips[i],
            "country": countries[i], "country_iso2": countries[i],
            "phone": f"+{(49, 49, 41, 1, 1)[i]} 30 5555 {1000 + i:04d}",
            "fax": f"+{(49, 49, 41, 1, 1)[i]} 30 5555 {2000 + i:04d}",
            "email": f"contact@{n.split()[0].lower()}.example.com",
            "vat": vats[i],
            "vat_number_in_europe": vats[i],
            "official_client_tax_number": f"TAX-{10001 + i}",
            "language_code": "en",
            "currency_code": "EUR" if countries[i] in ("DE", "CH", "FR") else "USD",
            "credit_limit": (i + 1) * 500000.0,
            "credit_history": ["AAA", "AA", "A", "BBB"][i % 4],
            "delay_of_payment_days": payment_terms[i],
            "payment_terms_in_days": payment_terms[i],
            "annual_discount": [0.0, 2.5, 5.0, 0.0, 3.0][i],
            "default_eas_discount_percentage": [0.0, 1.5, 3.0, 0.0, 2.0][i],
            "salesman_responsible": salesmen[i],
            "asm_responsible": asm[i],
            "holding_name": legal_holdings[i],
            "legal_national_holding_number": f"LNH-{20000 + i}",
            "legal_national_site_number": f"LNS-{30000 + i}",
            "global_location_number": f"GLN-{4000000000000 + i}",
            "eori_number": f"EORI{i:08d}",
            "client_category": categories[i],
            "industry_sector_code": ["AGRI-CROP", "AGRI-CROP", "AGRI-CROP", "AGRI-CROP", "INDUSTRIAL"][i],
            "type_of_client_activity_code": ["CHEMICAL", "CHEMICAL", "CHEMICAL", "CHEMICAL", "INDUSTRIAL"][i],
            "is_master_client": True,
            "is_partner": i % 3 == 0,
            "is_active": True,
            "is_blocked": False,
            "is_centrally_managed": True,
            "comment": f"Strategic enterprise client onboarded for multi-year studies. {legal_holdings[i]} parent organisation.",
            "comment_for_ar": "AR communications via primary contact only.",
            "comment_for_invoice": "Invoicing per master service agreement; consolidate by month.",
            "crm_account_id": f"CRM-ACC-{50000 + i}",
            "crm_client_code": f"CRMCL{1001 + i}",
            "row_guid": new_id(),
            "is_deleted": False, "created_on": now_iso(),
        }
        for i, n in enumerate(names)
    ]
    await db.clients.insert_many(clients)
    return clients


async def _seed_contacts(clients: List[Dict[str, Any]]) -> None:
    """Mirror dbo.Contacts — primary + alternate contact per client."""
    first_names = ["Hans", "Emma", "Lucas", "Sophie", "Mark", "Anna", "Tom", "Lena"]
    last_names = ["Becker", "Schneider", "Martin", "Hoffmann", "Brown", "Schmidt", "Williams", "Müller"]
    titles = ["Procurement Manager", "Regulatory Affairs Director", "QA Lead", "R&D Manager", "Clinical Operations Director"]
    rows: List[Dict[str, Any]] = []
    for i, c in enumerate(clients):
        for j in range(2):
            fn = first_names[(i + j) % len(first_names)]
            ln = last_names[(i + j) % len(last_names)]
            rows.append({
                "id": new_id(),
                "client_code": c["client_code"], "client_name": c["client_name"],
                "contact_code": f"CT-{c['client_code']}-{j + 1}",
                "contact_first_name": fn, "contact_last_name": ln,
                "contact_name": f"{fn} {ln}",
                "contact_position": titles[(i + j) % len(titles)],
                "job_title": titles[(i + j) % len(titles)],
                "greeting": ["Mr.", "Ms.", "Dr.", "Prof."][(i + j) % 4],
                "direct_phone_line": f"{c['phone'][:-4]}{2100 + i * 10 + j:04d}",
                "cell_phone": f"+49 173 {(i + 1) * 1000 + j}",
                "email": f"{fn.lower()}.{ln.lower()}@{c['client_name'].split()[0].lower()}.example.com",
                "address_line_1": c["address_line_1"], "city": c["city"], "zip_code": c["zip_code"],
                "country": c["country"], "country_iso2": c["country_iso2"],
                "is_identical_as_client_address": True,
                "is_active": True, "is_logged_by_default": j == 0,
                "is_primary": j == 0,
                "comment": f"{'Primary' if j == 0 else 'Backup'} contact for studies & invoicing.",
                "priority_level": "High" if j == 0 else "Standard",
                "row_guid": new_id(),
                "is_deleted": False, "created_on": now_iso(),
            })
    await db.contacts.insert_many(rows)


async def _seed_currencies_and_legal_entities() -> None:
    """Mirror dbo.Currencies + dbo.LegalEntities."""
    await db.currencies.insert_many([
        {"id": new_id(), "currency_code": c, "currency_name": n,
         "short_name": s, "euro_rate": r, "exchange_rate": r,
         "is_deleted": False, "created_on": now_iso()}
        for c, n, s, r in [
            ("EUR", "Euro", "€", 1.0),
            ("USD", "US Dollar", "$", 0.92),
            ("GBP", "British Pound", "£", 1.17),
            ("CHF", "Swiss Franc", "CHF", 1.04),
            ("JPY", "Japanese Yen", "¥", 0.0061),
        ]
    ])
    await db.legal_entities.insert_many([
        {
            "id": new_id(),
            "legal_entity_code": code,
            "legal_entity_name": name,
            "legal_entity_internal_name": internal,
            "legal_entity_external_name": external,
            "email_address": email,
            "sales_email": sales_email,
            "default_tat": 21,
            "vat_number_in_europe": vat,
            "web_site": website,
            "field_of_expertise": expertise,
            "is_not_in_use": False,
            "is_partner_confidential_by_default": False,
            "is_do_not_receive_revenue": False,
            "row_guid": new_id(),
            "is_deleted": False, "created_on": now_iso(),
        }
        for code, name, internal, external, email, sales_email, vat, website, expertise in [
            ("EU-EUROFINS-FR", "Eurofins France SAS", "EUROFINS-FR", "Eurofins Agro-Sciences France",
             "operations@eurofins-fr.example", "sales@eurofins-fr.example", "FR12345678901", "https://eurofins.fr",
             "Residue chemistry, GLP study management"),
            ("EU-EUROFINS-DE", "Eurofins Deutschland GmbH", "EUROFINS-DE", "Eurofins Agro-Sciences Germany",
             "operations@eurofins-de.example", "sales@eurofins-de.example", "DE123456789", "https://eurofins.de",
             "Eco-toxicology, regulatory consulting"),
            ("EU-EUROFINS-UK", "Eurofins UK Ltd.", "EUROFINS-UK", "Eurofins Discovery Pharma UK",
             "operations@eurofins-uk.example", "sales@eurofins-uk.example", "GB123456789", "https://eurofins.co.uk",
             "Pharmacology, ADME, bio-analytics"),
        ]
    ])


async def _seed_deviations_deep(studies: List[Dict[str, Any]], operators: List[Dict[str, Any]]) -> None:
    """Mirror dbo.Local_Deviations + Local_DeviationStatuses + Local_DeviationCategories + Local_DeviationReasons."""
    await db.local_deviation_statuses.insert_many([
        {"id": new_id(), "code": c, "name": c, "is_deleted": False}
        for c in ["Open", "In Review", "Approved", "Rejected", "Closed"]
    ])
    await db.local_deviation_categories.insert_many([
        {"id": new_id(), "code": c, "name": c, "is_deleted": False}
        for c in ["Protocol", "GLP", "Equipment", "Personnel", "Environmental", "Documentation"]
    ])
    reasons = [
        ("PROT-AMD", "Protocol Amendment", "Approved sponsor-driven protocol change requiring revalidation."),
        ("TEMP-EX", "Temperature Excursion", "Storage temperature deviation outside acceptance range."),
        ("EQUIP-CAL", "Equipment Calibration Overdue", "Scheduled calibration missed for analytical balance."),
        ("STAFF-AVAIL", "Personnel Unavailable", "Assigned personnel unavailable; activity reassigned."),
        ("DOC-MISS", "Documentation Missing", "Required signature or counter-signature missing."),
    ]
    await db.local_deviation_reasons.insert_many([
        {"id": new_id(), "code": c, "name": n, "details": d, "root_cause": d.split(".")[0],
         "is_deleted": False, "created_on": now_iso()}
        for c, n, d in reasons
    ])
    impact_options = ["None", "Low", "Medium", "High", "Critical"]
    glp_status = ["GLP Compliant", "Minor non-conformance", "Significant non-conformance"]
    devs: List[Dict[str, Any]] = []
    for i in range(min(20, len(studies) * 2)):
        s = studies[i % len(studies)]
        r = reasons[i % len(reasons)]
        devs.append({
            "id": new_id(),
            "code": f"DEV-{1001 + i}",
            "deviation_code": f"DEV-{1001 + i}",
            "study_id": s["id"], "study_code": s["study_code"],
            "category": ["Protocol", "GLP", "Equipment", "Personnel", "Environmental", "Documentation"][i % 6],
            "reason_code": r[0], "reason_name": r[1],
            "reason": r[2],
            "description_details": f"During the {['initiation', 'execution', 'reporting'][i % 3]} phase of {s['study_code']}, the team identified: {r[2]}",
            "reported_on": f"2026-{(2 + (i % 6)):02d}-{(5 + (i % 20)):02d}",
            "reported_by": operators[i % len(operators)]["operator_code"],
            "reported_by_name": operators[i % len(operators)]["name"],
            "impact_on_glp": glp_status[i % 3],
            "impact_on_study_trial_result": impact_options[i % len(impact_options)],
            "impact_on_study_trial_continuation": impact_options[(i + 1) % len(impact_options)],
            "impact": impact_options[i % len(impact_options)],
            "glp_reasoning": "Verified per SOP-QA-014; no impact on data integrity.",
            "results_reasoning": "Outcome unaffected — within acceptance criteria.",
            "continuation_reasoning": "Trial continues without remediation.",
            "is_sponsor_informed": i % 2 == 0,
            "is_deviation_reported": True,
            "status": ["Open", "In Review", "Approved", "Closed"][i % 4],
            "deviation_reference": f"PROT-{2026000 + i}-AMD-{i % 3}",
            "deviation_reference_type": "Protocol Amendment" if i % 3 == 0 else "SOP Update",
            "row_guid": new_id(),
            "is_deleted": False, "created_on": now_iso(),
        })
    await db.deviations.delete_many({})  # replace simple seed
    await db.deviations.insert_many(devs)


# (duplicate guard removed)


async def _seed_studies(clients: List[Dict[str, Any]], operators: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    statuses = ["Active", "Draft", "On Hold", "Completed", "Archived"]
    types = ["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"]
    patterns = ["GLP", "Non-GLP", "GCP", "Regulatory", "Research"]
    facilities = ["FR-LYO-01", "DE-MAI-02", "UK-CAM-01", "FR-NIC-03"]
    zones = ["EU North", "EU South", "EU Central", "Mediterranean", "Atlantic"]
    sub_bus = ["Crop Protection", "Plant Pathology", "Eco-Tox", "Residue Chem", "Bio-Analytics"]
    studies = [
        {
            "id": new_id(), "study_code": f"S2026-{2001 + i}",
            "title": f"{types[i % len(types)]} Study #{i + 1} - {clients[i % len(clients)]['name']}",
            "client_code": clients[i % len(clients)]["client_code"],
            "client_name": clients[i % len(clients)]["name"],
            "study_type": types[i % len(types)],
            "study_pattern": patterns[i % len(patterns)],
            "status": statuses[i % len(statuses)],
            "year": 2026,
            "start_date": "2026-01-15",
            "end_date": "2026-12-30",
            "director": operators[0]["operator_code"],
            "director_name": operators[0]["name"],
            "monitor": operators[1]["operator_code"],
            "monitor_name": operators[1]["name"],
            "qa_director": operators[2]["operator_code"],
            "sponsor_study_code": f"SP-{4500 + i}",
            "client_long_ref": f"{clients[i % len(clients)]['client_code']}-LRF-{2000 + i}",
            "lead_sub_business_unit": sub_bus[i % len(sub_bus)],
            "test_facility": facilities[i % len(facilities)],
            "study_zone": zones[i % len(zones)],
            "gln_compliance": "Compliant" if i % 2 == 0 else "Non-Compliant",
            "regulatory_classification": ["EPA", "EFSA", "OECD"][i % 3],
            "estimated_hours": (i + 1) * 220,
            "actual_hours": (i + 1) * 180 if i % 3 == 0 else 0,
            "revenue_total": (i + 1) * 75000.0,
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(24)
    ]
    await db.studies.insert_many(studies)
    return studies


async def _seed_activities(studies: List[Dict[str, Any]], operators: List[Dict[str, Any]]) -> None:
    # Build a hierarchical activity tree for each study:
    #   Root: "Phase" (Field, Lab, Reporting) → child "Activity" → leaf "Task"
    categories = ["Field", "Laboratory", "Reporting", "QA", "Logistics"]
    statuses = ["In Progress", "Planned", "Completed", "On Hold", "Cancelled"]
    trial_types = ["Field Trial", "GreenHouse", "Lab Test", "Tank Mix"]
    positions = ["P1", "P2", "P3", "P4"]
    acts: List[Dict[str, Any]] = []
    for s in studies:
        # Phase-level (parent)
        for p_idx, phase in enumerate(["Field Phase", "Lab Analysis", "Report Drafting"]):
            parent_code = f"{s['study_code']}-P{p_idx + 1}"
            parent_id = new_id()
            acts.append({
                "id": parent_id, "activity_code": parent_code,
                "parent_id": None, "parent_code": None,
                "study_id": s["id"], "study_code": s["study_code"],
                "name": phase,
                "category": categories[p_idx],
                "status": statuses[p_idx % len(statuses)],
                "trial_type": trial_types[p_idx % len(trial_types)],
                "position": positions[p_idx % len(positions)],
                "workload_h": [120, 80, 40][p_idx],
                "operator_code": operators[p_idx % len(operators)]["operator_code"],
                "operator_name": operators[p_idx % len(operators)]["name"],
                "start_date": "2026-02-01", "end_date": "2026-04-30",
                "progress_pct": [40, 20, 0][p_idx],
                "level": 0,
                "is_deleted": False, "created_on": now_iso(),
            })
            # Task-level children (2 per phase)
            for t_idx in range(2):
                acts.append({
                    "id": new_id(),
                    "activity_code": f"{parent_code}-T{t_idx + 1}",
                    "parent_id": parent_id, "parent_code": parent_code,
                    "study_id": s["id"], "study_code": s["study_code"],
                    "name": f"{phase} — Task {t_idx + 1}",
                    "category": categories[p_idx],
                    "status": statuses[(p_idx + t_idx) % len(statuses)],
                    "trial_type": trial_types[(p_idx + t_idx) % len(trial_types)],
                    "position": positions[t_idx % len(positions)],
                    "workload_h": [60, 40, 20][p_idx],
                    "operator_code": operators[(p_idx + t_idx) % len(operators)]["operator_code"],
                    "operator_name": operators[(p_idx + t_idx) % len(operators)]["name"],
                    "start_date": "2026-02-15", "end_date": "2026-04-15",
                    "progress_pct": [25, 10, 0][p_idx],
                    "level": 1,
                    "is_deleted": False, "created_on": now_iso(),
                })
    await db.activities.insert_many(acts)


async def _seed_lookups_and_links(studies: List[Dict[str, Any]], clients: List[Dict[str, Any]], operators: List[Dict[str, Any]]) -> None:
    """Mirror Eurodat SQL lookup + link tables that the UI needs."""
    # Lookup: studies_statuses (dbo.StudiesStatuses)
    await db.studies_statuses.insert_many([
        {"id": new_id(), "code": s, "name": s, "color": c, "is_deleted": False}
        for s, c in [("Active", "#43a047"), ("Draft", "#9e9e9e"),
                     ("On Hold", "#fb8c00"), ("Completed", "#1565c0"),
                     ("Archived", "#7b1fa2"), ("Cancelled", "#e53935")]
    ])
    # Lookup: activities_statuses
    await db.activities_statuses.insert_many([
        {"id": new_id(), "code": s, "name": s, "is_deleted": False}
        for s in ["In Progress", "Planned", "Completed", "On Hold", "Cancelled"]
    ])
    # Lookup: types_of_studies (dbo.TypesOfStudies)
    await db.types_of_studies.insert_many([
        {"id": new_id(), "code": t, "name": t, "regulatory": True, "is_deleted": False}
        for t in ["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"]
    ])
    # Lookup: types_of_activities (dbo.TypesOfActivities)
    await db.types_of_activities.insert_many([
        {"id": new_id(), "code": c, "name": c, "is_deleted": False}
        for c in ["Field", "Laboratory", "Reporting", "QA", "Logistics"]
    ])
    # Lookup: countries (dbo.Countries)
    await db.countries.insert_many([
        {"id": new_id(), "iso2": c, "name": n, "continent": "EU", "is_deleted": False}
        for c, n in [("FR", "France"), ("DE", "Germany"), ("UK", "United Kingdom"),
                     ("ES", "Spain"), ("IT", "Italy"), ("NL", "Netherlands"),
                     ("BE", "Belgium"), ("AT", "Austria"), ("CH", "Switzerland"),
                     ("PT", "Portugal")]
    ])
    # Lookup: sites (dbo.Sites)
    await db.sites.insert_many([
        {"id": new_id(), "code": c, "name": n, "country": ctry, "is_deleted": False}
        for c, n, ctry in [
            ("FR-LYO-01", "Lyon Test Facility", "FR"),
            ("DE-MAI-02", "Mainz Lab Center", "DE"),
            ("UK-CAM-01", "Cambridge Research", "UK"),
            ("FR-NIC-03", "Nice Field Station", "FR"),
        ]
    ])
    # studies_clients: roles per client per study (dbo.StudiesClients + ClientsRolesForStudies)
    roles = ["Sponsor", "Co-Sponsor", "Test Site", "Sponsor Liaison"]
    await db.studies_clients.insert_many([
        {
            "id": new_id(),
            "study_id": s["id"], "study_code": s["study_code"],
            "client_code": clients[(i + j) % len(clients)]["client_code"],
            "client_name": clients[(i + j) % len(clients)]["name"],
            "role": roles[j % len(roles)],
            "is_deleted": False,
        }
        for i, s in enumerate(studies) for j in range(2)
    ])
    # studies_countries (dbo.StudiesCountries)
    country_codes = ["FR", "DE", "UK", "ES", "IT", "NL"]
    await db.studies_countries.insert_many([
        {
            "id": new_id(),
            "study_id": s["id"], "study_code": s["study_code"],
            "country_iso2": country_codes[(i + j) % len(country_codes)],
            "is_primary": j == 0,
            "is_deleted": False,
        }
        for i, s in enumerate(studies) for j in range(2)
    ])
    # studies_analytical_units (dbo.StudiesAnalyticalUnits)
    units = ["AU-Residue-01", "AU-Tox-02", "AU-Ecotox-03", "AU-Meta-04", "AU-Form-05"]
    await db.studies_analytical_units.insert_many([
        {
            "id": new_id(),
            "study_id": s["id"], "study_code": s["study_code"],
            "analytical_unit_code": units[i % len(units)],
            "analytical_unit_name": units[i % len(units)].replace("-", " "),
            "estimated_hours": (i + 1) * 24,
            "is_deleted": False,
        }
        for i, s in enumerate(studies)
    ])
    # local_audits (dbo.Local_Audits + dbo.Local_StudiesAudits)
    audit_categories = ["Internal", "Sponsor", "Regulatory", "Self-Inspection"]
    audit_records: List[Dict[str, Any]] = []
    for i, s in enumerate(studies):
        audit_records.append({
            "id": new_id(),
            "audit_code": f"AUD-{8000 + i}",
            "study_id": s["id"], "study_code": s["study_code"],
            "category": audit_categories[i % len(audit_categories)],
            "auditor_operator_code": operators[i % len(operators)]["operator_code"],
            "scheduled_date": "2026-03-15",
            "status": ["Scheduled", "In Progress", "Closed"][i % 3],
            "findings_count": (i % 3),
            "is_deleted": False, "created_on": now_iso(),
        })
    await db.local_audits.insert_many(audit_records)
    # audit findings
    finding_descs = [
        "Temperature log gap in Freezer-3",
        "Missing signature on protocol amendment",
        "Calibration overdue for Mettler-2",
        "Sample storage exceeded retention period",
    ]
    finding_records: List[Dict[str, Any]] = []
    for a in audit_records:
        for j in range(a["findings_count"]):
            finding_records.append({
                "id": new_id(),
                "audit_id": a["id"], "audit_code": a["audit_code"],
                "study_code": a["study_code"],
                "category": ["Minor", "Major", "Critical"][j % 3],
                "description": finding_descs[(j + a["findings_count"]) % len(finding_descs)],
                "status": ["Open", "Resolved"][j % 2],
                "is_deleted": False, "created_on": now_iso(),
            })
    if finding_records:
        await db.local_audits_findings.insert_many(finding_records)


async def _seed_deviations(studies: List[Dict[str, Any]]) -> None:
    devs = [
        {
            "id": new_id(), "code": f"DEV-{i + 1001}",
            "study_code": studies[i % len(studies)]["study_code"],
            "category": ["Protocol", "GLP", "Equipment"][i % 3],
            "reason": "Temperature excursion in storage room",
            "impact": ["Low", "Medium", "High"][i % 3],
            "status": ["Open", "In Review", "Closed"][i % 3],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(10)
    ]
    await db.deviations.insert_many(devs)


async def _seed_materials_and_hazards() -> None:
    names = ["Glyphosate", "Atrazine", "Acetone", "Methanol", "Sodium Chloride", "Buffer pH 7"]
    mats = [
        {
            "id": new_id(), "material_code": f"M-{500 + i}", "name": n, "category": "Chemical",
            "batch": f"BCH{2026000 + i}", "expiry": "2027-06-30",
            "ghs_class": ["GHS07", "GHS08", "GHS02"][i % 3],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i, n in enumerate(names)
    ]
    await db.materials.insert_many(mats)
    await db.hazards.insert_many([
        {"id": new_id(), "code": c, "name": n, "is_deleted": False, "created_on": now_iso()}
        for c, n in [
            ("GHS01", "Explosive"), ("GHS02", "Flammable"), ("GHS06", "Toxic"),
            ("GHS07", "Harmful"), ("GHS08", "Health Hazard"), ("GHS09", "Environmental Hazard"),
        ]
    ])


async def _seed_specimens(clients: List[Dict[str, Any]], studies: List[Dict[str, Any]]) -> None:
    samples = [
        {
            "id": new_id(), "sample_code": f"SMP-{60000 + i}",
            "client_code": clients[i % len(clients)]["client_code"],
            "study_code": studies[i % len(studies)]["study_code"],
            "matrix": ["Soil", "Water", "Plant", "Blood"][i % 4],
            "status": ["Received", "In Storage", "Tested", "Archived"][i % 4],
            "priority": ["Normal", "High", "Urgent"][i % 3],
            "received_on": "2026-02-01", "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(30)
    ]
    await db.samples.insert_many(samples)


async def _seed_storage_and_logistics(operators: List[Dict[str, Any]]) -> None:
    await db.containers.insert_many([
        {
            "id": new_id(), "container_code": f"C-{700 + i}",
            "type": ["Vial", "Tube", "Box", "Bag"][i % 4],
            "location": f"Freezer-{(i % 6) + 1}",
            "temperature_c": [-80, -20, 4, 25][i % 4],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(15)
    ])
    await db.shipments.insert_many([
        {
            "id": new_id(), "tracking_number": f"DHL{900000 + i}",
            "destination": ["Mainz, DE", "Lyon, FR", "Cambridge, UK"][i % 3],
            "carrier": ["DHL", "FedEx", "UPS"][i % 3],
            "sent_on": "2026-02-10",
            "status": ["In Transit", "Delivered", "Pending"][i % 3],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(8)
    ])
    await db.weighings.insert_many([
        {
            "id": new_id(), "session_code": f"WS-{4000 + i}",
            "operator_code": operators[i % len(operators)]["operator_code"],
            "balance": f"Mettler-{i + 1}", "samples_count": (i + 3) * 2,
            "started_on": "2026-02-12T08:30:00",
            "status": ["Open", "Completed", "Calibrating"][i % 3],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(6)
    ])


async def _seed_finance(clients: List[Dict[str, Any]]) -> None:
    await db.contracts.insert_many([
        {
            "id": new_id(), "contract_code": f"CT-{3000 + i}",
            "client_code": clients[i % len(clients)]["client_code"],
            "client_name": clients[i % len(clients)]["name"],
            "value": (i + 1) * 125000.0, "currency": "EUR",
            "status": ["Active", "Draft", "Closed"][i % 3],
            "signed_on": "2026-01-10",
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(8)
    ])
    await db.invoices.insert_many([
        {
            "id": new_id(), "invoice_code": f"INV-{6000 + i}",
            "client_code": clients[i % len(clients)]["client_code"],
            "client_name": clients[i % len(clients)]["name"],
            "amount": (i + 1) * 18500.0,
            "tax": (i + 1) * 18500.0 * 0.2,
            "total": (i + 1) * 18500.0 * 1.2,
            "currency": "EUR",
            "status": ["Pending", "Paid", "Overdue", "Sent"][i % 4],
            "issued_on": "2026-02-01",
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(14)
    ])
    await db.quotations.insert_many([
        {
            "id": new_id(), "quote_code": f"Q-{8000 + i}",
            "client_code": clients[i % len(clients)]["client_code"],
            "total": (i + 1) * 42000.0, "valid_until": "2026-06-30",
            "status": ["Sent", "Accepted", "Draft"][i % 3],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i in range(5)
    ])


async def _seed_workforce(operators: List[Dict[str, Any]]) -> None:
    await db.timesheets.insert_many([
        {
            "id": new_id(), "week_start": "2026-02-10",
            "operator_code": op["operator_code"],
            "total_hours": 38 + i, "status": "Submitted",
            "is_deleted": False, "created_on": now_iso(),
        }
        for i, op in enumerate(operators)
    ])
    await db.projects.insert_many([
        {
            "id": new_id(), "project_code": f"P-{500 + i}", "name": f"Project {n}",
            "leader": operators[i % len(operators)]["operator_code"],
            "status": ["Active", "Planned", "Closed"][i % 3],
            "is_deleted": False, "created_on": now_iso(),
        }
        for i, n in enumerate(["Mercury", "Apollo", "Atlas", "Orion"])
    ])


async def _seed_initial_audit_event() -> None:
    await db.audit_trail.insert_one({
        "id": new_id(),
        "operator_code": "SYSTEM",
        "action": "SEED",
        "module": "System",
        "details": "Initial demo data seeded",
        "timestamp": now_iso(),
    })


# ---------- Seed orchestrator ----------
SEED_VERSION = 6  # bump to force-reseed; checked against meta.seed_version

async def seed() -> None:
    meta = await db.meta.find_one({"id": "seed-marker"})
    if meta and meta.get("seed_version") == SEED_VERSION:
        return
    # Wipe collections we own so the new schema replaces old data cleanly.
    log.info("Reseeding eSM demo data (version %s)...", SEED_VERSION)
    for col in [
        "languages", "business_units", "operators", "rights", "clients", "contacts",
        "studies", "activities", "deviations", "materials", "hazards", "samples",
        "containers", "shipments", "weighings", "contracts", "invoices",
        "quotations", "timesheets", "projects", "audit_trail",
        "studies_statuses", "activities_statuses", "types_of_studies",
        "types_of_activities", "countries", "sites", "studies_clients",
        "studies_countries", "studies_analytical_units", "local_audits",
        "local_audits_findings", "currencies", "legal_entities",
        "local_deviation_statuses", "local_deviation_categories", "local_deviation_reasons",
    ]:
        await db[col].delete_many({})
    bus = await _seed_languages_and_business_units()
    operators = await _seed_operators_and_rights(bus)
    clients = await _seed_clients()
    await _seed_contacts(clients)
    await _seed_currencies_and_legal_entities()
    studies = await _seed_studies(clients, operators)
    await _seed_activities(studies, operators)
    await _seed_deviations(studies)
    await _seed_deviations_deep(studies, operators)
    await _seed_materials_and_hazards()
    await _seed_specimens(clients, studies)
    await _seed_storage_and_logistics(operators)
    await _seed_finance(clients)
    await _seed_workforce(operators)
    await _seed_lookups_and_links(studies, clients, operators)
    await _seed_initial_audit_event()
    await db.meta.update_one(
        {"id": "seed-marker"},
        {"$set": {"id": "seed-marker", "seed_version": SEED_VERSION, "seeded_on": now_iso()}},
        upsert=True,
    )
    log.info("Seeding complete.")


@app.on_event("startup")
async def on_startup() -> None:
    if DB_BACKEND == "sqlserver":
        log.info("DB_BACKEND=sqlserver — connecting to live SQL Server; skipping auto-seed.")
        try:
            await db.command("ping")
            log.info("SQL Server connection OK.")
        except Exception as e:
            log.error(f"SQL Server connection failed: {e}")
        return
    try:
        await seed()
    except Exception as e:
        log.error(f"Seed failed: {e}")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    if client is not None:
        client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
