from fastapi import APIRouter, Response
from config import MYSQL_DATABASE
from database.database import ping_database

router = APIRouter(tags=["system"])

@router.get("/api/health")
def health(response: Response):
    try:
        ping_database()
        return {"success":"true","status":"online","engine":"MySQL","database":MYSQL_DATABASE}
    except Exception:
        response.status_code = 503
        return {"success":"false","status":"offline","engine":"MySQL"}
