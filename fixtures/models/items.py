from typing import Optional, List
from enum import Enum
from pydantic import BaseModel, Field, EmailStr
from fastapi import FastAPI
app = FastAPI()

class Color(str, Enum):
    red = "red"
    blue = "blue"

class Item(BaseModel):
    name: str = Field(..., min_length=3)
    price: float
    email: EmailStr
    color: Color
    tags: List[str] = []
    description: Optional[str] = None
    count: int = Field(5, ge=1)
    sku: str = Field(default="X-1")

@app.post("/py/items")
async def create_item(item: Item, q: int = 1):
    return item

@app.put("/py/items/{item_id}")
def update_item(item_id: int, item: Item):
    return item
