from flask import Flask
from fastapi import FastAPI
from .routers import orders
from .routers.admin import bp as admin_bp
BASE = "/v3"
app = FastAPI()
flask_app = Flask(__name__)
app.include_router(orders.router, prefix=f"{BASE}/api")
flask_app.register_blueprint(admin_bp, url_prefix="/adm")
