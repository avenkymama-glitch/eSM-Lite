"""Tests for iteration-2 new endpoints: recent-items, dashboard/user-view, reports/catalog."""
from __future__ import annotations

import os
from typing import Any, Dict

import pytest
import requests

BASE_URL: str = os.environ.get(
    "REACT_APP_BACKEND_URL", "https://esm-study-management.preview.emergentagent.com"
).rstrip("/")
API: str = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def auth() -> requests.Session:
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    boot = s.get(f"{API}/auth/bootstrap").json()
    bu_id = boot["business_units"][0]["id"]
    r = s.post(
        f"{API}/auth/login",
        json={"operator_code": "AS01", "business_unit_id": bu_id, "language": "en", "environment": "DEV"},
    )
    assert r.status_code == 200, r.text
    s.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return s


class TestReportsCatalog:
    def test_catalog_returns_groups(self, auth: requests.Session) -> None:
        r = auth.get(f"{API}/reports/catalog")
        assert r.status_code == 200, r.text
        data = r.json()
        assert "groups" in data
        names = {g["name"] for g in data["groups"]}
        assert "eSM Finance Reports" in names
        assert "Specimen Logistics Reports" in names
        assert "Studies Management Reports" in names
        fin = next(g for g in data["groups"] if g["name"] == "eSM Finance Reports")
        assert len(fin["reports"]) >= 10

    def test_catalog_requires_auth(self) -> None:
        r = requests.get(f"{API}/reports/catalog")
        assert r.status_code == 401


class TestDashboardUserView:
    def test_user_view_shape(self, auth: requests.Session) -> None:
        r = auth.get(f"{API}/dashboard/user-view")
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ["my_active_studies", "activities_today", "activities_next_7_days", "my_overdue_activities"]:
            assert k in d
            assert isinstance(d[k], list)

    def test_user_view_requires_auth(self) -> None:
        r = requests.get(f"{API}/dashboard/user-view")
        assert r.status_code == 401


class TestRecentItems:
    def test_track_and_recent(self, auth: requests.Session) -> None:
        r = auth.post(
            f"{API}/studies/create",
            json={"study_code": "TEST_REC-1", "title": "TEST recent", "status": "Active"},
        )
        assert r.status_code == 200
        sid: str = r.json()["id"]

        r = auth.post(f"{API}/recent-items/track", json={"collection": "studies", "id": sid})
        assert r.status_code == 200
        # NOTE: `is True` is the PEP-8 recommended comparison for singletons.
        assert r.json().get("ok") is True

        r = auth.get(f"{API}/recent-items")
        assert r.status_code == 200, r.text
        items = r.json()["items"]
        assert isinstance(items, list)
        found = [it for it in items if it.get("id") == sid]
        assert found, f"Newly tracked study not in recent items: {items[:5]}"
        assert found[0]["collection"] == "studies"
        assert found[0]["title"] == "TEST recent"

        auth.delete(f"{API}/studies/{sid}")

    def test_track_requires_collection_and_id(self, auth: requests.Session) -> None:
        r = auth.post(f"{API}/recent-items/track", json={"collection": "studies"})
        assert r.status_code == 400

    def test_recent_items_requires_auth(self) -> None:
        r = requests.get(f"{API}/recent-items")
        assert r.status_code == 401


class TestPersistenceFlow:
    """Full flow: create quotation -> appears in list -> appears in recent (CREATE audit)."""

    def test_create_quotation_appears_in_list_and_recent(self, auth: requests.Session) -> None:
        payload: Dict[str, Any] = {
            "quote_code": "TEST_Q26-99999-01",
            "title": "Test Quote",
            "total": 50000,
            "status": "Draft",
        }
        r = auth.post(f"{API}/quotations/create", json=payload)
        assert r.status_code == 200, r.text
        qid: str = r.json()["id"]

        r = auth.get(f"{API}/quotations/list", params={"page_size": 200})
        assert r.status_code == 200
        codes = [x.get("quote_code") for x in r.json()["items"]]
        assert "TEST_Q26-99999-01" in codes

        r = auth.get(f"{API}/recent-items")
        items = r.json()["items"]
        assert any(it.get("id") == qid for it in items), "Newly created quotation should appear in recent items"

        auth.delete(f"{API}/quotations/{qid}")

    def test_create_project_persists(self, auth: requests.Session) -> None:
        payload: Dict[str, Any] = {"project_code": "TEST_P-999", "name": "Test Project", "status": "Active"}
        r = auth.post(f"{API}/projects/create", json=payload)
        assert r.status_code == 200, r.text
        pid: str = r.json()["id"]

        r = auth.get(f"{API}/projects/{pid}")
        assert r.status_code == 200
        assert r.json()["project_code"] == "TEST_P-999"
        auth.delete(f"{API}/projects/{pid}")
