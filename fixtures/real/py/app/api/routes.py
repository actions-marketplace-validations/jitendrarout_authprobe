from fastapi import APIRouter
router = APIRouter()
@router.get("/pets/{pet_id}")
def g(pet_id: int): ...
