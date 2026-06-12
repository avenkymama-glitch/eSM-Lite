"""Iteration-3 tests: Studies detail aggregate + SQL-mirror lookup endpoints."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://esm-study-management.preview.emergentagent.com").rstrip("/")


@pytest.fixture(scope="module")
def auth_headers():
    bootstrap = requests.get(f"{BASE_URL}/api/auth/bootstrap").json()
    bu_id = next(b["id"] for b in bootstrap["business_units"] if b["code"] == "AS-FR")
    res = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={"operator_code": "AS01", "business_unit_id": bu_id, "environment": "DEV"},
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}


@pytest.fixture(scope="module")
def first_study(auth_headers):
    r = requests.get(f"{BASE_URL}/api/studies/list?page_size=5", headers=auth_headers)
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) >= 1
    return items[0]


class TestSQLMirrorLookups:
    """Each new collection seeded by SEED_VERSION=3 must return >=1 item via generic list."""

    @pytest.mark.parametrize("coll", [
        "studies_statuses", "activities_statuses",
        "types_of_studies", "types_of_activities",
        "countries", "sites",
        "studies_clients", "studies_countries", "studies_analytical_units",
        "local_audits", "local_audits_findings",
    ])
    def test_list_endpoint_returns_items(self, auth_headers, coll):
        r = requests.get(f"{BASE_URL}/api/{coll}/list", headers=auth_headers)
        assert r.status_code == 200, f"{coll} -> {r.status_code} {r.text[:200]}"
        data = r.json()
        assert "items" in data
        # findings can be small but must have >=1 since 18 audits * (i%3) gives non-zero
        assert data["total"] >= 1, f"{coll} has no items"


class TestStudyDetail:
    """The /api/studies/{id}/detail aggregate endpoint."""

    def test_detail_returns_full_aggregate(self, auth_headers, first_study):
        sid = first_study["id"]
        r = requests.get(f"{BASE_URL}/api/studies/{sid}/detail", headers=auth_headers)
        assert r.status_code == 200, r.text
        data = r.json()
        for key in ("study", "activities", "clients", "countries",
                    "analytical_units", "audits", "audit_findings",
                    "deviations", "samples"):
            assert key in data, f"missing key: {key}"
        assert data["study"]["id"] == sid
        # at least one activity per seeded study
        assert isinstance(data["activities"], list)
        assert isinstance(data["clients"], list)

    def test_detail_404_for_unknown(self, auth_headers):
        r = requests.get(f"{BASE_URL}/api/studies/nonexistent-uuid/detail", headers=auth_headers)
        assert r.status_code == 404

    def test_activities_have_parent_chain(self, auth_headers, first_study):
        code = first_study["study_code"]
        r = requests.get(f"{BASE_URL}/api/activities/by-study/{code}", headers=auth_headers)
        assert r.status_code == 200
        items = r.json()["items"]
        if items:
            # Phase rows have parent_code=None, task rows reference a parent_code
            roots = [a for a in items if a.get("parent_code") in (None, "")]
            children = [a for a in items if a.get("parent_code")]
            assert len(roots) >= 1
            assert len(children) >= 1


class TestStudiesRealData:
    """Studies grid rows must have realistic SQL-mirror columns (not empty dashes)."""

    def test_first_study_has_all_enterprise_columns(self, first_study):
        required = [
            "study_code", "title", "client_name", "sponsor_study_code",
            "client_long_ref", "lead_sub_business_unit",
            "test_facility", "study_zone", "status", "year",
        ]
        for f in required:
            assert first_study.get(f), f"missing/empty field: {f}"
        assert first_study["study_code"].startswith("S2026-")
        assert first_study["sponsor_study_code"].startswith("SP-")
        assert first_study["client_long_ref"].startswith("CL")


class TestNewStudyCreate:
    """Creating a study via generic POST must appear in list and detail."""

    def test_create_and_fetch(self, auth_headers):
        payload = {
            "study_code": "TEST-9001",
            "title": "E2E Test Study",
            "year": 2026,
            "study_type": "Residue",
            "status": "Draft",
            "client_name": "BASF SE",
            "sponsor_study_code": "SP-9999",
            "client_long_ref": "CL1001-LRF-TEST",
            "lead_sub_business_unit": "Crop Protection",
            "test_facility": "FR-LYO-01",
            "study_zone": "EU North",
        }
        r = requests.post(f"{BASE_URL}/api/studies/create", json=payload, headers=auth_headers)
        assert r.status_code == 200, r.text
        created = r.json()
        sid = created["id"]
        # GET single
        g = requests.get(f"{BASE_URL}/api/studies/{sid}", headers=auth_headers)
        assert g.status_code == 200
        assert g.json()["study_code"] == "TEST-9001"
        # detail must also work even without related rows
        d = requests.get(f"{BASE_URL}/api/studies/{sid}/detail", headers=auth_headers)
        assert d.status_code == 200
        assert d.json()["study"]["study_code"] == "TEST-9001"
        # cleanup
        requests.delete(f"{BASE_URL}/api/studies/{sid}", headers=auth_headers)
