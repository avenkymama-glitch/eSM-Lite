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

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ.get("JWT_SECRET", "eurofins-esm-dev-secret-key-change-in-prod")
JWT_ALG = "HS256"
JWT_TTL_HOURS = 12

app = FastAPI(title="Eurofins eSM API", version="1.0.0")
api = APIRouter(prefix="/api")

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
@api.post("/auth/login", response_model=Token)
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


# ---------- Generic CRUD factory ----------
LIST_COLLECTIONS = {
    "studies": ("StudiesActivities", "study_code"),
    "activities": ("StudiesActivities", "activity_code"),
    "deviations": ("StudiesActivities", "code"),
    "clients": ("StudyClients", "client_code"),
    "partners": ("StudyClients", "partner_code"),
    "contacts": ("StudyClients", "name"),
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


# ---------- Seed ----------
async def seed() -> None:
    if await db.operators.count_documents({}) > 0:
        return
    log.info("Seeding eSM demo data...")

    # Languages & BUs
    await db.languages.insert_many(
        [{"code": "en", "name": "English"}, {"code": "fr", "name": "Français"}, {"code": "de", "name": "Deutsch"}]
    )
    bus = [
        {"id": new_id(), "code": "AS-FR", "name": "AgroScience France", "country": "France", "is_deleted": False},
        {"id": new_id(), "code": "AS-DE", "name": "AgroScience Germany", "country": "Germany", "is_deleted": False},
        {"id": new_id(), "code": "PHA-UK", "name": "Pharma Discovery UK", "country": "United Kingdom", "is_deleted": False},
    ]
    await db.business_units.insert_many(bus)

    pw_hash = bcrypt.hashpw(b"eurofins123", bcrypt.gensalt()).decode()
    operators = [
        {
            "id": new_id(),
            "operator_code": "AS01",
            "name": "Alex Schmidt",
            "email": "alex.schmidt@eurofins.example",
            "title": "Senior Study Director",
            "password_hash": pw_hash,
            "business_units": [bus[0]["id"], bus[1]["id"], bus[2]["id"]],
            "is_deleted": False,
        },
        {
            "id": new_id(),
            "operator_code": "MD02",
            "name": "Marie Dubois",
            "email": "marie.dubois@eurofins.example",
            "title": "Quality Manager",
            "password_hash": pw_hash,
            "business_units": [bus[0]["id"]],
            "is_deleted": False,
        },
        {
            "id": new_id(),
            "operator_code": "JM03",
            "name": "James Miller",
            "email": "james.miller@eurofins.example",
            "title": "Lab Technician",
            "password_hash": pw_hash,
            "business_units": [bus[2]["id"]],
            "is_deleted": False,
        },
    ]
    await db.operators.insert_many(operators)
    await db.rights.insert_many(
        [{"operator_code": o["operator_code"], "right": r} for o in operators for r in ["READ", "WRITE", "APPROVE"]]
    )

    # Clients
    clients = []
    for i, n in enumerate(["BASF SE", "Bayer CropScience", "Syngenta AG", "Corteva Agriscience", "FMC Corp"]):
        clients.append(
            {
                "id": new_id(),
                "client_code": f"CL{1001 + i}",
                "name": n,
                "country": ["DE", "DE", "CH", "US", "US"][i],
                "vat": f"VAT{10001 + i}",
                "is_deleted": False,
                "created_on": now_iso(),
            }
        )
    await db.clients.insert_many(clients)

    # Studies
    statuses = ["Active", "Draft", "On Hold", "Completed", "Archived"]
    types = ["Residue", "Efficacy", "Toxicology", "Ecotox", "Metabolism"]
    studies = []
    for i in range(24):
        studies.append(
            {
                "id": new_id(),
                "study_code": f"S2026-{2001 + i}",
                "title": f"{types[i % len(types)]} Study #{i + 1}",
                "client_code": clients[i % len(clients)]["client_code"],
                "client_name": clients[i % len(clients)]["name"],
                "study_type": types[i % len(types)],
                "status": statuses[i % len(statuses)],
                "year": 2026,
                "start_date": "2026-01-15",
                "end_date": "2026-12-30",
                "director": operators[0]["operator_code"],
                "is_deleted": False,
                "created_on": now_iso(),
            }
        )
    await db.studies.insert_many(studies)

    # Activities
    acts = []
    for s in studies[:12]:
        for j in range(3):
            acts.append(
                {
                    "id": new_id(),
                    "activity_code": f"{s['study_code']}-A{j + 1}",
                    "study_id": s["id"],
                    "study_code": s["study_code"],
                    "name": ["Field Phase", "Lab Analysis", "Report Drafting"][j],
                    "status": ["In Progress", "Planned", "Planned"][j],
                    "workload_h": [120, 80, 40][j],
                    "start_date": "2026-02-01",
                    "end_date": "2026-04-30",
                    "is_deleted": False,
                    "created_on": now_iso(),
                }
            )
    await db.activities.insert_many(acts)

    # Deviations
    devs = [
        {
            "id": new_id(),
            "code": f"DEV-{i + 1001}",
            "study_code": studies[i % len(studies)]["study_code"],
            "category": ["Protocol", "GLP", "Equipment"][i % 3],
            "reason": "Temperature excursion in storage room",
            "impact": ["Low", "Medium", "High"][i % 3],
            "status": ["Open", "In Review", "Closed"][i % 3],
            "is_deleted": False,
            "created_on": now_iso(),
        }
        for i in range(10)
    ]
    await db.deviations.insert_many(devs)

    # Materials
    mats = []
    for i, n in enumerate(["Glyphosate", "Atrazine", "Acetone", "Methanol", "Sodium Chloride", "Buffer pH 7"]):
        mats.append(
            {
                "id": new_id(),
                "material_code": f"M-{500 + i}",
                "name": n,
                "category": "Chemical",
                "batch": f"BCH{2026000 + i}",
                "expiry": "2027-06-30",
                "ghs_class": ["GHS07", "GHS08", "GHS02"][i % 3],
                "is_deleted": False,
                "created_on": now_iso(),
            }
        )
    await db.materials.insert_many(mats)
    await db.hazards.insert_many(
        [
            {"id": new_id(), "code": c, "name": n, "is_deleted": False, "created_on": now_iso()}
            for c, n in [
                ("GHS01", "Explosive"),
                ("GHS02", "Flammable"),
                ("GHS06", "Toxic"),
                ("GHS07", "Harmful"),
                ("GHS08", "Health Hazard"),
                ("GHS09", "Environmental Hazard"),
            ]
        ]
    )

    # Samples
    samples = []
    for i in range(30):
        samples.append(
            {
                "id": new_id(),
                "sample_code": f"SMP-{60000 + i}",
                "client_code": clients[i % len(clients)]["client_code"],
                "study_code": studies[i % len(studies)]["study_code"],
                "matrix": ["Soil", "Water", "Plant", "Blood"][i % 4],
                "status": ["Received", "In Storage", "Tested", "Archived"][i % 4],
                "priority": ["Normal", "High", "Urgent"][i % 3],
                "received_on": "2026-02-01",
                "is_deleted": False,
                "created_on": now_iso(),
            }
        )
    await db.samples.insert_many(samples)

    # Containers & Shipments
    await db.containers.insert_many(
        [
            {
                "id": new_id(),
                "container_code": f"C-{700 + i}",
                "type": ["Vial", "Tube", "Box", "Bag"][i % 4],
                "location": f"Freezer-{(i % 6) + 1}",
                "temperature_c": [-80, -20, 4, 25][i % 4],
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i in range(15)
        ]
    )
    await db.shipments.insert_many(
        [
            {
                "id": new_id(),
                "tracking_number": f"DHL{900000 + i}",
                "destination": ["Mainz, DE", "Lyon, FR", "Cambridge, UK"][i % 3],
                "carrier": ["DHL", "FedEx", "UPS"][i % 3],
                "sent_on": "2026-02-10",
                "status": ["In Transit", "Delivered", "Pending"][i % 3],
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i in range(8)
        ]
    )
    await db.weighings.insert_many(
        [
            {
                "id": new_id(),
                "session_code": f"WS-{4000 + i}",
                "operator_code": operators[i % len(operators)]["operator_code"],
                "balance": f"Mettler-{i + 1}",
                "samples_count": (i + 3) * 2,
                "started_on": "2026-02-12T08:30:00",
                "status": ["Open", "Completed", "Calibrating"][i % 3],
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i in range(6)
        ]
    )

    # Finance
    await db.contracts.insert_many(
        [
            {
                "id": new_id(),
                "contract_code": f"CT-{3000 + i}",
                "client_code": clients[i % len(clients)]["client_code"],
                "client_name": clients[i % len(clients)]["name"],
                "value": (i + 1) * 125000.0,
                "currency": "EUR",
                "status": ["Active", "Draft", "Closed"][i % 3],
                "signed_on": "2026-01-10",
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i in range(8)
        ]
    )
    await db.invoices.insert_many(
        [
            {
                "id": new_id(),
                "invoice_code": f"INV-{6000 + i}",
                "client_code": clients[i % len(clients)]["client_code"],
                "client_name": clients[i % len(clients)]["name"],
                "amount": (i + 1) * 18500.0,
                "tax": (i + 1) * 18500.0 * 0.2,
                "total": (i + 1) * 18500.0 * 1.2,
                "currency": "EUR",
                "status": ["Pending", "Paid", "Overdue", "Sent"][i % 4],
                "issued_on": "2026-02-01",
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i in range(14)
        ]
    )
    await db.quotations.insert_many(
        [
            {
                "id": new_id(),
                "quote_code": f"Q-{8000 + i}",
                "client_code": clients[i % len(clients)]["client_code"],
                "total": (i + 1) * 42000.0,
                "valid_until": "2026-06-30",
                "status": ["Sent", "Accepted", "Draft"][i % 3],
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i in range(5)
        ]
    )

    # Timesheet
    await db.timesheets.insert_many(
        [
            {
                "id": new_id(),
                "week_start": "2026-02-10",
                "operator_code": op["operator_code"],
                "total_hours": 38 + i,
                "status": "Submitted",
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i, op in enumerate(operators)
        ]
    )

    # Projects
    await db.projects.insert_many(
        [
            {
                "id": new_id(),
                "project_code": f"P-{500 + i}",
                "name": f"Project {n}",
                "leader": operators[i % len(operators)]["operator_code"],
                "status": ["Active", "Planned", "Closed"][i % 3],
                "is_deleted": False,
                "created_on": now_iso(),
            }
            for i, n in enumerate(["Mercury", "Apollo", "Atlas", "Orion"])
        ]
    )

    # Audit seed
    await db.audit_trail.insert_many(
        [
            {
                "id": new_id(),
                "operator_code": "SYSTEM",
                "action": "SEED",
                "module": "System",
                "details": "Initial demo data seeded",
                "timestamp": now_iso(),
            }
        ]
    )

    log.info("Seeding complete.")


@app.on_event("startup")
async def on_startup() -> None:
    try:
        await seed()
    except Exception as e:
        log.error(f"Seed failed: {e}")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
