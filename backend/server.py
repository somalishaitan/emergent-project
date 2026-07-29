"""FinnSol backend - Attendance & shift check-in sync service.

Access code: `Naantali` is the shared workspace code. On verify we return a
bearer token which the client sends on /sync requests. Sync uses last-write-wins
on updatedAt per record, with soft-deletes carried via a `deleted` flag.
"""
from __future__ import annotations

import logging
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ.get("DB_NAME", "finnsol")
ACCESS_CODE = os.environ.get("FINNSOL_ACCESS_CODE", "Naantali")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="FinnSol Sync")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("finnsol")

# In-memory session store (single workspace, tokens survive process lifetime).
_TOKENS: Dict[str, datetime] = {}
DEFAULT_SHIFT_ID = "shift-finnsirius-default"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _seed_default_shift() -> None:
    existing = await db.shifts.find_one({"id": DEFAULT_SHIFT_ID})
    if not existing:
        await db.shifts.insert_one({
            "id": DEFAULT_SHIFT_ID,
            "name": "Finnsirius",
            "description": "Default shift",
            "date": None,
            "startTime": None,
            "createdAt": _now_iso(),
            "updatedAt": _now_iso(),
            "deleted": False,
        })
        logger.info("Seeded default shift Finnsirius")


@app.on_event("startup")
async def on_startup() -> None:
    await _seed_default_shift()
    await db.persons.create_index("barcode")
    await db.signins.create_index("personId")
    await db.signins.create_index("shiftId")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    client.close()


# ---------- Models ----------
class VerifyRequest(BaseModel):
    code: str


class VerifyResponse(BaseModel):
    token: str
    serverTime: str


class Person(BaseModel):
    id: str
    barcode: str
    name: str
    personalNumber: Optional[str] = None
    registeredAt: str
    updatedAt: str
    deleted: bool = False


class Shift(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    date: Optional[str] = None
    startTime: Optional[str] = None
    createdAt: str
    updatedAt: str
    deleted: bool = False


class SignIn(BaseModel):
    id: str
    personId: str
    barcode: str
    name: str
    personalNumber: Optional[str] = None
    shiftId: str
    shiftName: str
    signInDate: str  # yyyy-mm-dd
    signInTime: str  # HH:mm
    signedInAt: str  # iso timestamp
    active: bool = True  # true = currently signed in
    updatedAt: str
    deleted: bool = False


class SyncRequest(BaseModel):
    persons: List[Person] = Field(default_factory=list)
    shifts: List[Shift] = Field(default_factory=list)
    signins: List[SignIn] = Field(default_factory=list)


class SyncResponse(BaseModel):
    persons: List[Person]
    shifts: List[Shift]
    signins: List[SignIn]
    serverTime: str


# ---------- Auth ----------
def require_token(authorization: Optional[str] = Header(default=None)) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing token")
    token = authorization.split(" ", 1)[1].strip()
    if token not in _TOKENS:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    return token


@api.get("/")
async def root() -> Dict[str, str]:
    return {"service": "FinnSol", "status": "ok"}


@api.post("/auth/verify", response_model=VerifyResponse)
async def verify(payload: VerifyRequest) -> VerifyResponse:
    if payload.code.strip() != ACCESS_CODE:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect access code")
    token = secrets.token_urlsafe(24)
    _TOKENS[token] = datetime.now(timezone.utc)
    return VerifyResponse(token=token, serverTime=_now_iso())


# ---------- Sync helpers ----------
async def _merge_collection(coll_name: str, incoming: List[dict]) -> List[dict]:
    coll = db[coll_name]
    for item in incoming:
        existing = await coll.find_one({"id": item["id"]}, {"_id": 0})
        if not existing or item.get("updatedAt", "") > existing.get("updatedAt", ""):
            await coll.replace_one({"id": item["id"]}, item, upsert=True)
    docs = await coll.find({}, {"_id": 0}).to_list(length=100000)
    return docs


@api.post("/sync", response_model=SyncResponse)
async def sync(payload: SyncRequest, _token: str = Depends(require_token)) -> SyncResponse:
    persons = await _merge_collection("persons", [p.dict() for p in payload.persons])
    shifts = await _merge_collection("shifts", [s.dict() for s in payload.shifts])
    signins = await _merge_collection("signins", [s.dict() for s in payload.signins])
    return SyncResponse(
        persons=[Person(**p) for p in persons],
        shifts=[Shift(**s) for s in shifts],
        signins=[SignIn(**s) for s in signins],
        serverTime=_now_iso(),
    )


@api.get("/sync/pull", response_model=SyncResponse)
async def pull(_token: str = Depends(require_token)) -> SyncResponse:
    persons = await db.persons.find({}, {"_id": 0}).to_list(length=100000)
    shifts = await db.shifts.find({}, {"_id": 0}).to_list(length=100000)
    signins = await db.signins.find({}, {"_id": 0}).to_list(length=100000)
    return SyncResponse(
        persons=[Person(**p) for p in persons],
        shifts=[Shift(**s) for s in shifts],
        signins=[SignIn(**s) for s in signins],
        serverTime=_now_iso(),
    )


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
