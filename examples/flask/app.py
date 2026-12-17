"""Sample API (Flask). Deliberate weaknesses: GET /api/shadow has no auth; token expiry (exp) is ignored."""
import base64, hashlib, hmac, json, os
from flask import Flask, request, jsonify

SECRET = os.environ.get("JWT_SECRET", "authprobe-demo-secret").encode()
ALLOWED = {"web-app", "mobile-app"}
app = Flask(__name__)

def b64d(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

def claims(scope=None):
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    try:
        h, p, s = token.split(".")
        good = base64.urlsafe_b64encode(hmac.new(SECRET, f"{h}.{p}".encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
        if not hmac.compare_digest(good, s):
            raise ValueError
        c = json.loads(b64d(p))
    except Exception:
        return None, (jsonify(error="invalid token"), 401)
    # BUG (deliberate): c["exp"] is never checked
    if c.get("client_id") not in ALLOWED:
        return None, (jsonify(error="client not allowed"), 403)
    if scope and scope not in str(c.get("scope", "")).split():
        return None, (jsonify(error="forbidden"), 403)
    return c, None

@app.after_request
def www_authenticate(resp):
    if resp.status_code == 401:
        resp.headers["WWW-Authenticate"] = "Bearer"
    return resp

@app.get("/api/public/health")
def health():
    return jsonify(ok=True)

@app.get("/api/items/<int:item_id>")
def get_item(item_id):
    c, err = claims()
    return err or jsonify(id=item_id, name="widget")

@app.route("/api/items", methods=["POST"])
def create_item():
    c, err = claims()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    if not isinstance(data.get("name"), str) or not isinstance(data.get("price"), (int, float)):
        return jsonify(error="name and price are required"), 400
    return jsonify(id=1, name=data["name"], price=data["price"]), 201

@app.route("/api/items/<int:item_id>", methods=["PUT"])
def update_item(item_id):
    c, err = claims()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    if not isinstance(data["name"] if "name" in data else None, str) or not isinstance(data.get("price"), (int, float)):
        return jsonify(error="name and price are required"), 400
    return jsonify(id=item_id, **data)

@app.route("/api/items/<int:item_id>", methods=["DELETE"])
def delete_item(item_id):
    c, err = claims("admin")
    return err or jsonify(deleted=item_id)

@app.get("/api/admin/stats")
def stats():
    c, err = claims("admin")
    return err or jsonify(users=42)

@app.get("/api/shadow")  # BUG (deliberate): no authentication
def shadow():
    return jsonify(debug="internal data")

if __name__ == "__main__":
    app.run("127.0.0.1", int(os.environ.get("PORT", 18102)))
