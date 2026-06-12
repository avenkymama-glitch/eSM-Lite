"""Eurofins eSM backend smoke + integration tests."""
from __future__ import annotations

import os
from typing import Any, Dict

import pytest
import requests

BASE_URL: str = os.environ.get(
    "REACT_APP_BACKEND_URL", "https://esm-study-management.preview.emergentagent.com"
).rstrip("/")
API: str = f"{BASE_URL}/api"


# ---------- Fixtures ----------
@pytest.fixture(scope="module")
def session() -> requests.Session:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def bootstrap(session: requests.Session) -> Dict[str, Any]:
    r = session.get(f"{API}/auth/bootstrap")
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def dev_login(session: requests.Session, bootstrap: Dict[str, Any]) -> Dict[str, Any]:
    bu_id = bootstrap["business_units"][0]["id"]
    r = session.post(
        f"{API}/auth/login",
        json={"operator_code": "AS01", "business_unit_id": bu_id, "language": "en", "environment": "DEV"},
    )
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def auth_session(session: requests.Session, dev_login: Dict[str, Any]) -> requests.Session:
    session.headers.update({"Authorization": f"Bearer {dev_login['token']}"})
    return session


# ---------- Auth ----------
class TestAuth:
    def test_bootstrap(self, bootstrap: Dict[str, Any]) -> None:
        assert "business_units" in bootstrap and len(bootstrap["business_units"]) >= 3
        assert "languages" in bootstrap and len(bootstrap["languages"]) >= 3
        assert "DEV" in bootstrap["environments"]

    def test_login_dev_no_password(self, dev_login: Dict[str, Any]) -> None:
        assert "token" in dev_login
        assert dev_login["environment"] == "DEV"
        assert dev_login["operator"]["code"] == "AS01"
        assert dev_login["business_unit"]["id"]

    def test_login_prod_with_password(self, session: requests.Session, bootstrap: Dict[str, Any]) -> None:
        bu_id = bootstrap["business_units"][0]["id"]
        r = session.post(
            f"{API}/auth/login",
            json={
                "operator_code": "AS01",
                "business_unit_id": bu_id,
                "language": "en",
                "password": "eurofins123",
                "environment": "PROD",
            },
        )
        assert r.status_code == 200, r.text
        assert r.json()["environment"] == "PROD"

    def test_login_prod_bad_password(self, session: requests.Session, bootstrap: Dict[str, Any]) -> None:
        bu_id = bootstrap["business_units"][0]["id"]
        r = session.post(
            f"{API}/auth/login",
            json={
                "operator_code": "AS01",
                "business_unit_id": bu_id,
                "language": "en",
                "password": "wrong",
                "environment": "PROD",
            },
        )
        assert r.status_code == 401

    def test_login_unknown_operator(self, session: requests.Session, bootstrap: Dict[str, Any]) -> None:
        bu_id = bootstrap["business_units"][0]["id"]
        r = session.post(
            f"{API}/auth/login",
            json={"operator_code": "ZZZZ", "business_unit_id": bu_id, "environment": "DEV"},
        )
        assert r.status_code == 401

    def test_me_requires_auth(self, session: requests.Session) -> None:
        clean = requests.Session()
        r = clean.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- Dashboard / modules / audit ----------
class TestDashboard:
    def test_kpis(self, auth_session: requests.Session) -> None:
        r = auth_session.get(f"{API}/dashboard/kpis")
        assert r.status_code == 200, r.text
        d = r.json()
        for k in [
            "active_studies",
            "total_studies",
            "pending_invoices",
            "registered_samples",
            "materials_in_stock",
            "open_deviations",
            "total_contract_value",
        ]:
            assert k in d
        assert d["total_studies"] == 24
        assert isinstance(d["total_contract_value"], (int, float))

    def test_modules(self, auth_session: requests.Session) -> None:
        r = auth_session.get(f"{API}/modules")
        assert r.status_code == 200
        mods = r.json()["modules"]
        assert len(mods) == 18
        keys = {m["key"] for m in mods}
        assert {"home", "dashboard", "studies-activities", "finance", "audit-trail"}.issubset(keys)

    def test_audit_recent(self, auth_session: requests.Session) -> None:
        r = auth_session.get(f"{API}/audit-trail/recent", params={"limit": 50})
        assert r.status_code == 200
        items = r.json()["items"]
        assert isinstance(items, list) and len(items) >= 1
        assert any(it.get("action") == "LOGIN" for it in items)


# ---------- List endpoints ----------
@pytest.mark.parametrize(
    "collection,expected_min",
    [
        ("studies", 24),
        ("clients", 5),
        ("materials", 6),
        ("samples", 30),
        ("invoices", 14),
        ("contracts", 8),
        ("quotations", 5),
        ("timesheets", 3),
        ("shipments", 8),
        ("containers", 15),
        ("weighings", 6),
        ("activities", 36),
        ("deviations", 10),
    ],
)
def test_list_endpoints(auth_session: requests.Session, collection: str, expected_min: int) -> None:
    r = auth_session.get(f"{API}/{collection}/list", params={"page_size": 200})
    assert r.status_code == 200, f"{collection}: {r.text}"
    body = r.json()
    assert "items" in body and "total" in body
    assert body["total"] >= expected_min, f"{collection} total={body['total']} < {expected_min}"
    for item in body["items"][:3]:
        assert "_id" not in item


def test_list_unknown_collection(auth_session: requests.Session) -> None:
    r = auth_session.get(f"{API}/nonexistent/list")
    assert r.status_code == 404


def test_list_requires_auth() -> None:
    r = requests.get(f"{API}/studies/list")
    assert r.status_code == 401


# ---------- Search ----------
class TestSearch:
    def test_global_search_glyphosate(self, auth_session: requests.Session) -> None:
        r = auth_session.get(f"{API}/search/global", params={"q": "Glyphosate"})
        assert r.status_code == 200
        results = r.json()["results"]
        assert any(x["module"] == "Materials" for x in results)


# ---------- CRUD ----------
class TestCRUD:
    def test_create_get_update_delete_study(self, auth_session: requests.Session) -> None:
        payload: Dict[str, Any] = {
            "study_code": "TEST_S-9999",
            "title": "TEST study",
            "status": "Draft",
            "study_type": "Residue",
        }
        r = auth_session.post(f"{API}/studies/create", json=payload)
        assert r.status_code == 200, r.text
        created = r.json()
        sid: str = created["id"]
        assert created["study_code"] == "TEST_S-9999"

        r = auth_session.get(f"{API}/studies/{sid}")
        assert r.status_code == 200
        assert r.json()["title"] == "TEST study"

        r = auth_session.put(f"{API}/studies/{sid}", json={"title": "TEST updated"})
        assert r.status_code == 200
        assert r.json()["title"] == "TEST updated"

        r = auth_session.delete(f"{API}/studies/{sid}")
        assert r.status_code == 200

        r = auth_session.get(f"{API}/studies/{sid}")
        assert r.status_code == 404
