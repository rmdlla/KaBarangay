from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes.admin import router as admin_router
from app.api.routes.auth import router as auth_router
from app.api.routes.booking import router as booking_router
from app.api.routes.community import router as community_router
from app.api.routes.document_requests import router as document_requests_router
from app.api.routes.health import router as health_router
from app.api.routes.lupon import router as lupon_router
from app.api.routes.pet_registration import router as pet_registrations_router
from app.api.routes.pwd_registration import router as pwd_registrations_router
from app.api.routes.reports import router as reports_router
from app.api.routes.senior_registration import router as senior_registrations_router
from app.api.routes.user import router as user_router
from app.api.routes.volunteer_registration import router as volunteer_registrations_router
from app.core.config import settings

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

uploads_dir = Path("uploads")
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.include_router(health_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(user_router, prefix="/api")
app.include_router(community_router, prefix="/api")
app.include_router(document_requests_router, prefix="/api")
app.include_router(lupon_router, prefix="/api")
app.include_router(pet_registrations_router, prefix="/api")
app.include_router(pwd_registrations_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
app.include_router(senior_registrations_router, prefix="/api")
app.include_router(user_router, prefix="/api")
app.include_router(volunteer_registrations_router, prefix="/api")
app.include_router(booking_router, prefix="/api")