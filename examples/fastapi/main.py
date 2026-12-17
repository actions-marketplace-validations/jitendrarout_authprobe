"""Sample API (FastAPI + Pydantic). Deliberate weakness: GET /api/shadow has no auth."""
import base64, hashlib, hmac, json, os, time
from typing import Optional
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

SECRET = os.environ.get("JWT_SECRET", "authprobe-demo-secret").encode()
ALLOWED = {"web-app", "mobile-app"}
app = FastAPI()

class ItemIn(BaseModel):
    name: str = Field(..., min_length=3)
    price: float = Field(..., gt=0)
    sku: Optional[str] = None

def auth(authorization: Optional[str], scope: Optional[str] = None):
    token = (authorization or "").removeprefix("Bearer ")
    try:
        h, p, s = token.split(".")
        good = base64.urlsafe_b64encode(hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
        if not hmac.compare_digest(good, s):
            raise ValueError
        c = json.loads(base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)))
        if c.get("exp", 1 << 40) < time.time():
            raise ValueError
    except Exception:
        raise HTTPException(401, "invalid token", headers={"WWW-Authenticate": "Bearer"})
    if c.get("client_id") not in ALLOWED:
        raise HTTPException(403, "client not allowed")
    if scope and scope not in str(c.get("scope", "")).split():
        raise HTTPException(403, "forbidden")
    return c

@app.get("/api/public/health")
def health():
    return {"ok": True}

@app.get("/api/items/{item_id}")
def get_item(item_id: int, authorization: Optional[str] = Header(None)):
    auth(authorization)
    return {"id": item_id, "name": "widget"}

@app.post("/api/items", status_code=201)
def create_item(item: ItemIn, authorization: Optional[str] = Header(None)):
    auth(authorization)  # NOTE: FastAPI validates the body before this runs, so a bad body returns 422 before auth
    return {"id": 1, **item.model_dump()}

@app.put("/api/items/{item_id}")
def update_item(item_id: int, item: ItemIn, authorization: Optional[str] = Header(None)):
    auth(authorization)
    return {"id": item_id, **item.model_dump()}

@app.delete("/api/items/{item_id}")
def delete_item(item_id: int, authorization: Optional[str] = Header(None)):
    auth(authorization, "admin")
    return {"deleted": item_id}

@app.get("/api/admin/stats")
def stats(authorization: Optional[str] = Header(None)):
    auth(authorization, "admin")
    return {"users": 42}

@app.get("/api/shadow")  # BUG (deliberate): no authentication
def shadow():
    return {"debug": "internal data"}
