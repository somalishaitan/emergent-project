"""FinnSol backend API tests - auth, sync, pull, LWW merge, soft delete."""
import os
import uuid
import time
from datetime import datetime, timezone, timedelta

import requests
import pytest

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") if os.environ.get("EXPO_PUBLIC_BACKEND_URL") else None
DEFAULT_SHIFT_ID = "shift-finnsirius-default"
ACCESS_CODE = "Naantali"


def _iso(offset_seconds: int = 0) -> str:
    return (datetime.now(timezone.utc) + timedelta(seconds=offset_seconds)).isoformat()


# ---------- Health ----------
class TestHealth:
    def test_root_returns_service_ok(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("service") == "FinnSol"
        assert data.get("status") == "ok"


# ---------- Auth ----------
class TestAuth:
    def test_verify_correct_code_returns_token(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/verify", json={"code": ACCESS_CODE})
        assert r.status_code == 200
        data = r.json()
        assert "token" in data and isinstance(data["token"], str) and len(data["token"]) > 10
        assert "serverTime" in data
        # verify parseable ISO timestamp
        datetime.fromisoformat(data["serverTime"].replace("Z", "+00:00"))

    def test_verify_wrong_code_returns_401(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/verify", json={"code": "WrongCode"})
        assert r.status_code == 401

    def test_verify_empty_code_returns_401(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/auth/verify", json={"code": ""})
        assert r.status_code == 401


# ---------- Sync Pull Auth ----------
class TestSyncPullAuth:
    def test_pull_without_auth_header_returns_401(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/sync/pull")
        assert r.status_code == 401

    def test_pull_with_invalid_token_returns_401(self, api_client, base_url):
        r = api_client.get(
            f"{base_url}/api/sync/pull",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
        assert r.status_code == 401

    def test_sync_post_without_auth_returns_401(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/sync", json={"persons": [], "shifts": [], "signins": []})
        assert r.status_code == 401


# ---------- Sync Pull content ----------
class TestSyncPull:
    def test_pull_returns_arrays_and_default_shift(self, api_client, base_url, auth_headers):
        r = api_client.get(f"{base_url}/api/sync/pull", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        for k in ("persons", "shifts", "signins", "serverTime"):
            assert k in data, f"Missing key {k}"
        assert isinstance(data["persons"], list)
        assert isinstance(data["shifts"], list)
        assert isinstance(data["signins"], list)
        shift_ids = [s["id"] for s in data["shifts"]]
        assert DEFAULT_SHIFT_ID in shift_ids, f"Default shift not seeded. Got: {shift_ids}"
        default = next(s for s in data["shifts"] if s["id"] == DEFAULT_SHIFT_ID)
        assert default["name"] == "Finnsirius"

    def test_no_mongo_id_leak(self, api_client, base_url, auth_headers):
        r = api_client.get(f"{base_url}/api/sync/pull", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        for coll in ("persons", "shifts", "signins"):
            for doc in data[coll]:
                assert "_id" not in doc, f"MongoDB _id leaked in {coll}: {doc}"


# ---------- Sync POST ----------
class TestSyncPost:
    def test_empty_payload_returns_full_state_with_default_shift(self, api_client, base_url, auth_headers):
        r = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [], "shifts": [], "signins": []},
        )
        assert r.status_code == 200
        data = r.json()
        shift_ids = [s["id"] for s in data["shifts"]]
        assert DEFAULT_SHIFT_ID in shift_ids

    def test_create_person_and_last_write_wins(self, api_client, base_url, auth_headers):
        pid = f"TEST_person_{uuid.uuid4().hex[:8]}"
        barcode = f"TEST_bc_{uuid.uuid4().hex[:6]}"
        t0 = _iso(0)
        person_v1 = {
            "id": pid, "barcode": barcode, "name": "TEST Alice",
            "personalNumber": "111", "registeredAt": t0, "updatedAt": t0, "deleted": False,
        }
        r1 = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [person_v1], "shifts": [], "signins": []},
        )
        assert r1.status_code == 200, r1.text
        persons = {p["id"]: p for p in r1.json()["persons"]}
        assert pid in persons
        assert persons[pid]["name"] == "TEST Alice"

        # Send older update -> must NOT overwrite (LWW)
        older = dict(person_v1, name="TEST Alice OLD", updatedAt=_iso(-3600))
        r_old = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [older], "shifts": [], "signins": []},
        )
        assert r_old.status_code == 200
        persons_old = {p["id"]: p for p in r_old.json()["persons"]}
        assert persons_old[pid]["name"] == "TEST Alice", "Older update should not overwrite"

        # Newer update -> should overwrite
        newer = dict(person_v1, name="TEST Alice NEW", updatedAt=_iso(3600))
        r2 = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [newer], "shifts": [], "signins": []},
        )
        assert r2.status_code == 200
        persons2 = {p["id"]: p for p in r2.json()["persons"]}
        assert persons2[pid]["name"] == "TEST Alice NEW", "Newer update should overwrite"

        # Verify persisted via GET
        pull = api_client.get(f"{base_url}/api/sync/pull", headers=auth_headers)
        pulled = {p["id"]: p for p in pull.json()["persons"]}
        assert pulled[pid]["name"] == "TEST Alice NEW"

    def test_signin_record_and_shift_soft_delete(self, api_client, base_url, auth_headers):
        sid = f"TEST_signin_{uuid.uuid4().hex[:8]}"
        pid = f"TEST_person_{uuid.uuid4().hex[:8]}"
        t = _iso(0)
        signin = {
            "id": sid, "personId": pid, "barcode": "TEST_BC_S", "name": "TEST User",
            "personalNumber": "222", "shiftId": DEFAULT_SHIFT_ID, "shiftName": "Finnsirius",
            "signInDate": "2026-01-15", "signInTime": "09:00",
            "signedInAt": t, "active": True, "updatedAt": t, "deleted": False,
        }
        r = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [], "shifts": [], "signins": [signin]},
        )
        assert r.status_code == 200, r.text
        signins = {s["id"]: s for s in r.json()["signins"]}
        assert sid in signins
        assert signins[sid]["shiftId"] == DEFAULT_SHIFT_ID

        # Now create a shift and soft-delete it
        shift_id = f"TEST_shift_{uuid.uuid4().hex[:8]}"
        shift_v1 = {
            "id": shift_id, "name": "TEST Shift", "description": "temp",
            "date": None, "startTime": None, "createdAt": t, "updatedAt": t, "deleted": False,
        }
        r_c = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [], "shifts": [shift_v1], "signins": []},
        )
        assert r_c.status_code == 200

        # Send soft-delete with newer updatedAt
        shift_del = dict(shift_v1, deleted=True, updatedAt=_iso(3600))
        r_d = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [], "shifts": [shift_del], "signins": []},
        )
        assert r_d.status_code == 200
        shifts = {s["id"]: s for s in r_d.json()["shifts"]}
        assert shift_id in shifts, "Soft-deleted shift should still be present in response"
        assert shifts[shift_id]["deleted"] is True, "deleted flag must persist"

    def test_no_mongo_id_in_sync_response(self, api_client, base_url, auth_headers):
        pid = f"TEST_person_{uuid.uuid4().hex[:8]}"
        t = _iso(0)
        person = {
            "id": pid, "barcode": f"TEST_{uuid.uuid4().hex[:6]}", "name": "TEST NoId",
            "personalNumber": None, "registeredAt": t, "updatedAt": t, "deleted": False,
        }
        r = api_client.post(
            f"{base_url}/api/sync",
            headers=auth_headers,
            json={"persons": [person], "shifts": [], "signins": []},
        )
        assert r.status_code == 200
        data = r.json()
        for coll in ("persons", "shifts", "signins"):
            for doc in data[coll]:
                assert "_id" not in doc


# ---------- Multi-device concurrency ----------
class TestMultiDevice:
    def test_two_tokens_see_each_others_data(self, api_client, base_url):
        # Two independent verifications -> two tokens (two devices)
        r1 = api_client.post(f"{base_url}/api/auth/verify", json={"code": ACCESS_CODE})
        r2 = api_client.post(f"{base_url}/api/auth/verify", json={"code": ACCESS_CODE})
        assert r1.status_code == 200 and r2.status_code == 200
        t1 = r1.json()["token"]
        t2 = r2.json()["token"]
        assert t1 != t2
        h1 = {"Authorization": f"Bearer {t1}", "Content-Type": "application/json"}
        h2 = {"Authorization": f"Bearer {t2}", "Content-Type": "application/json"}

        # Device 1 writes a person
        pid1 = f"TEST_dev1_{uuid.uuid4().hex[:8]}"
        t = _iso(0)
        p1 = {"id": pid1, "barcode": f"TEST_D1_{uuid.uuid4().hex[:4]}", "name": "TEST Dev1",
              "personalNumber": None, "registeredAt": t, "updatedAt": t, "deleted": False}
        r_w1 = api_client.post(f"{base_url}/api/sync", headers=h1,
                               json={"persons": [p1], "shifts": [], "signins": []})
        assert r_w1.status_code == 200

        # Device 2 writes a different person
        pid2 = f"TEST_dev2_{uuid.uuid4().hex[:8]}"
        p2 = {"id": pid2, "barcode": f"TEST_D2_{uuid.uuid4().hex[:4]}", "name": "TEST Dev2",
              "personalNumber": None, "registeredAt": t, "updatedAt": t, "deleted": False}
        r_w2 = api_client.post(f"{base_url}/api/sync", headers=h2,
                               json={"persons": [p2], "shifts": [], "signins": []})
        assert r_w2.status_code == 200

        # Device 1 pulls -> should see both persons
        pull1 = api_client.get(f"{base_url}/api/sync/pull", headers=h1)
        ids1 = {p["id"] for p in pull1.json()["persons"]}
        assert pid1 in ids1 and pid2 in ids1

        # Device 2 pulls -> should see both persons
        pull2 = api_client.get(f"{base_url}/api/sync/pull", headers=h2)
        ids2 = {p["id"] for p in pull2.json()["persons"]}
        assert pid1 in ids2 and pid2 in ids2
