import os
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Optional, List

import bcrypt
import h3
from bson import ObjectId
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from jose import jwt, JWTError
from pydantic import BaseModel, Field
from pymongo import MongoClient, DESCENDING

load_dotenv(Path(__file__).with_name(".env"))

MONGO_URI = os.getenv("MONGO_URI")
JWT_SECRET = os.getenv("JWT_SECRET", "CHANGE_THIS_SECRET_BEFORE_DEPLOYMENT")
JWT_ALGORITHM = "HS256"

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000) if MONGO_URI else None
db = client["agrigrid"] if client is not None else None

app = FastAPI(title="AgriGrid Intelligence API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


def collection(name):
    if db is None:
        raise HTTPException(503, "MongoDB is not configured. Check backend/.env")
    try:
        client.admin.command("ping")
    except Exception:
        raise HTTPException(503, "MongoDB connection failed. Check MONGO_URI.")
    return db[name]


def now():
    return datetime.now(timezone.utc).isoformat()


def clean(doc):
    if not doc:
        return None
    doc["id"] = str(doc.pop("_id"))
    for k, v in list(doc.items()):
        if isinstance(v, ObjectId):
            doc[k] = str(v)
    return doc


def token_for(user):
    payload = {
        "sub": str(user["_id"]),
        "role": user["role"],
        "exp": datetime.now(timezone.utc) + timedelta(days=2)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Please log in.")
    try:
        payload = jwt.decode(
            authorization[7:],
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM]
        )
        user = collection("users").find_one({
            "_id": ObjectId(payload["sub"])
        })
        if not user:
            raise HTTPException(401, "Account not found.")
        return clean(user)
    except Exception:
        raise HTTPException(401, "Session expired. Please log in again.")


def require_role(*roles):
    def checker(user=Depends(current_user)):
        if user["role"] not in roles:
            raise HTTPException(
                403,
                "You do not have permission for this action."
            )
        return user
    return checker


class Register(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str = Field(min_length=8)
    role: str


class Login(BaseModel):
    email: str
    password: str


class LotCreate(BaseModel):
    name: str
    quantity: float = Field(gt=0)
    location: str
    date: str
    lat: float
    lng: float
    moisture: Optional[float] = None
    notes: Optional[str] = ""


class ProcessorProfile(BaseModel):
    facility_name: str
    location: str
    lat: float
    lng: float
    accepted_materials: List[str]
    min_quantity: float = Field(ge=0)
    max_quantity: float = Field(gt=0)


class StatusUpdate(BaseModel):
    status: str
    note: Optional[str] = ""


@app.get("/")
def home():
    return {"message": "AgriGrid Intelligence API is running"}


@app.get("/db-check")
def db_check():
    collection("users")
    return {"status": "success", "message": "MongoDB connected"}


@app.post("/api/auth/register")
def register(body: Register):
    if body.role not in ["Farmer", "Aggregator", "Transporter", "Processor"]:
        raise HTTPException(400, "Invalid role.")

    users = collection("users")
    email = body.email.lower().strip()

    if users.find_one({"email": email}):
        raise HTTPException(
            409,
            "An account with this email already exists."
        )

    doc = {
        "name": body.name.strip(),
        "email": email,
        "password": bcrypt.hashpw(
            body.password.encode(),
            bcrypt.gensalt()
        ).decode(),
        "role": body.role,
        "created_at": now(),
        "active": True
    }

    result = users.insert_one(doc)
    doc["_id"] = result.inserted_id

    return {
        "token": token_for(doc),
        "user": {
            "id": str(result.inserted_id),
            "name": doc["name"],
            "email": email,
            "role": body.role
        }
    }


@app.post("/api/auth/login")
def login(body: Login):
    user = collection("users").find_one({
        "email": body.email.lower().strip()
    })

    if not user or not bcrypt.checkpw(
        body.password.encode(),
        user["password"].encode()
    ):
        raise HTTPException(401, "Incorrect email or password.")

    return {
        "token": token_for(user),
        "user": {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }


@app.get("/api/auth/me")
def me(user=Depends(current_user)):
    return {
        k: user[k]
        for k in ["id", "name", "email", "role"]
    }


@app.get("/api/listings")
def get_listings(user=Depends(current_user)):
    query = (
        {}
        if user["role"] in ["Aggregator", "Transporter", "Processor"]
        else {"owner_id": user["id"]}
    )

    return [
        clean(x)
        for x in collection("listings").find(query).sort("_id", DESCENDING)
    ]


@app.post("/api/listings")
def create_listing(
    body: LotCreate,
    user=Depends(require_role("Farmer"))
):
    cell = h3.latlng_to_cell(body.lat, body.lng, 7)
    doc = body.model_dump()

    doc.update({
        "owner_id": user["id"],
        "owner_name": user["name"],
        "status": "Available",
        "h3_cell": cell,
        "created_at": now(),
        "history": [{
            "status": "Available",
            "at": now(),
            "by": user["name"]
        }]
    })

    result = collection("listings").insert_one(doc)

    return clean(
        collection("listings").find_one({
            "_id": result.inserted_id
        })
    )


@app.patch("/api/listings/{listing_id}/status")
def update_status(
    listing_id: str,
    body: StatusUpdate,
    user=Depends(current_user)
):
    allowed = {
        "Available": {
            "Collection requested": ["Farmer", "Aggregator"]
        },
        "Collection requested": {
            "Collected": ["Transporter", "Aggregator"]
        },
        "Collected": {
            "Received": ["Processor"]
        },
        "Received": {
            "Processed": ["Processor"]
        }
    }

    try:
        oid = ObjectId(listing_id)
    except Exception:
        raise HTTPException(400, "Invalid listing ID.")

    col = collection("listings")
    lot = col.find_one({"_id": oid})

    if not lot:
        raise HTTPException(404, "Listing not found.")

    if (
        body.status not in allowed.get(lot["status"], {})
        or user["role"] not in allowed[lot["status"]][body.status]
    ):
        raise HTTPException(
            403,
            "This status change is not allowed for your role."
        )

    event = {
        "status": body.status,
        "at": now(),
        "by": user["name"],
        "note": body.note or ""
    }

    col.update_one(
        {"_id": oid},
        {
            "$set": {"status": body.status},
            "$push": {"history": event}
        }
    )

    lot = col.find_one({"_id": oid})

    if body.status in ["Received", "Processed"]:
        collection("batches").update_one(
            {"lot_id": str(oid)},
            {
                "$set": {
                    "lot_id": str(oid),
                    "material": lot["name"],
                    "quantity": lot["quantity"],
                    "source": lot["location"],
                    "processor": user["name"],
                    "status": body.status,
                    "updated_at": now(),
                    "history": lot.get("history", []) + [event]
                }
            },
            upsert=True
        )

    return clean(lot)


@app.get("/api/map/supply")
def map_supply(user=Depends(current_user)):
    lots = list(
        collection("listings").find({"status": "Available"})
    )

    cells = {}

    for lot in lots:
        cell = lot.get("h3_cell")
        if not cell:
            continue

        entry = cells.setdefault(
            cell,
            {
                "cell": cell,
                "quantity": 0,
                "materials": {},
                "lots": 0
            }
        )

        entry["quantity"] += float(lot.get("quantity", 0))
        entry["materials"][lot["name"]] = (
            entry["materials"].get(lot["name"], 0)
            + float(lot.get("quantity", 0))
        )
        entry["lots"] += 1

    output = []

    for cell, data in cells.items():
        data["boundary"] = h3.cell_to_boundary(cell)
        output.append(data)

    return output


@app.get("/api/matching/suggestions")
def suggestions(
    user=Depends(require_role("Aggregator", "Processor"))
):
    lots = list(
        collection("listings").find({"status": "Available"})
    )

    groups = {}

    for lot in lots:
        key = (lot.get("h3_cell"), lot.get("name"))
        groups.setdefault(key, []).append(lot)

    result = []

    for (cell, material), items in groups.items():
        qty = sum(
            float(x.get("quantity", 0))
            for x in items
        )

        if qty >= 2:
            result.append({
                "cell": cell,
                "material": material,
                "quantity": round(qty, 2),
                "lot_ids": [
                    str(x["_id"])
                    for x in items
                ],
                "locations": [
                    x.get("location")
                    for x in items
                ],
                "reason": (
                    f"{len(items)} available lot(s) of "
                    f"{material} in the same H3 zone."
                )
            })

    return result


@app.post("/api/processors/profile")
def save_processor_profile(
    body: ProcessorProfile,
    user=Depends(require_role("Processor"))
):
    doc = body.model_dump()
    doc.update({
        "user_id": user["id"],
        "updated_at": now()
    })

    collection("processors").update_one(
        {"user_id": user["id"]},
        {"$set": doc},
        upsert=True
    )

    return {"message": "Processor profile saved."}


@app.get("/api/processors")
def processor_matches(
    material: str,
    quantity: float,
    user=Depends(current_user)
):
    profiles = list(collection("processors").find({}))
    matches = []

    for p in profiles:
        reasons = []

        ok_material = material in p.get("accepted_materials", [])
        ok_qty = (
            p.get("min_quantity", 0)
            <= quantity
            <= p.get("max_quantity", 0)
        )

        if ok_material:
            reasons.append("Accepts this residue material")

        if ok_qty:
            reasons.append("Quantity is within intake limits")

        if ok_material and ok_qty:
            matches.append({
                "facility_name": p["facility_name"],
                "location": p["location"],
                "reasons": reasons,
                "min_quantity": p["min_quantity"],
                "max_quantity": p["max_quantity"]
            })

    return matches


@app.get("/api/batches")
def batches(user=Depends(current_user)):
    return [
        clean(x)
        for x in collection("batches").find({}).sort("_id", DESCENDING)
    ]


@app.get("/api/trace/{listing_id}")
def trace(
    listing_id: str,
    user=Depends(current_user)
):
    try:
        oid = ObjectId(listing_id)
    except Exception:
        raise HTTPException(400, "Invalid listing ID.")

    lot = collection("listings").find_one({"_id": oid})

    if not lot:
        raise HTTPException(404, "Listing not found.")

    return {
        "lot": clean(lot),
        "history": lot.get("history", [])
    }