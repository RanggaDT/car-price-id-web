from pathlib import Path
from typing import Optional
import joblib
import pandas as pd
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.database import (
    authenticate_user,
    create_session,
    create_user,
    delete_session,
    get_user_by_token,
    get_user_history,
    init_db,
    save_prediction,
)

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
ARTIFACT_PATH = BASE_DIR / "artifacts" / "model_bundle.joblib"

app = FastAPI(title="API Klasifikasi Harga Mobil Indonesia")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# Inisialisasi Database SQLite
init_db()

# Muat model yang sudah dilatih
if not ARTIFACT_PATH.exists():
    raise RuntimeError(
        f"Model artifact tidak ditemukan di {ARTIFACT_PATH}. "
        "Jalankan 'python ml/train.py' terlebih dahulu."
    )

bundle = joblib.load(ARTIFACT_PATH)
model = bundle["model"]
options = bundle["options"]
price_ranges = bundle["price_ranges"]
metrics = bundle["metrics"]


# ==========================================
# PYDANTIC SCHEMAS
# ==========================================
class CarFeatures(BaseModel):
    brand: str = Field(..., min_length=1, examples=["Toyota"])
    model: Optional[str] = Field(default="Lainnya", examples=["Avanza"])
    year: int = Field(..., ge=1990, le=2026, examples=[2020])
    kilometer: float = Field(..., ge=0, le=500000, examples=[45000])
    location: str = Field(..., min_length=1, examples=["Jakarta"])
    machine_type: str = Field(..., min_length=1, examples=["Automatic"])


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    email: str = Field(..., min_length=5, max_length=100)
    password: str = Field(..., min_length=6)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=100)
    password: str = Field(..., min_length=1)


def extract_token(authorization: Optional[str] = None, x_auth_token: Optional[str] = None) -> Optional[str]:
    if x_auth_token:
        return x_auth_token.strip()
    if authorization:
        parts = authorization.strip().split()
        if len(parts) == 2 and parts[0].lower() == "bearer":
            return parts[1]
        return authorization.strip()
    return None


# ==========================================
# MAIN ROUTES
# ==========================================
@app.get("/")
def serve_home():
    index_path = STATIC_DIR / "index.html"
    if not index_path.exists():
        return {"pesan": "Backend API sudah aktif! Halaman web index.html belum tersedia."}
    return FileResponse(str(index_path))


@app.get("/api/metadata")
def get_metadata():
    return {
        "options": options,
        "price_ranges": price_ranges,
        "metrics": metrics,
    }


# ==========================================
# AUTH ROUTES
# ==========================================
@app.post("/api/auth/register")
def register(req: RegisterRequest):
    user = create_user(req.name, req.email, req.password)
    if not user:
        raise HTTPException(status_code=400, detail="Email sudah terdaftar. Silakan gunakan email lain.")
    
    token = create_session(user["id"])
    return {
        "success": True,
        "message": "Registrasi berhasil!",
        "token": token,
        "user": user,
    }


@app.post("/api/auth/login")
def login(req: LoginRequest):
    user = authenticate_user(req.email, req.password)
    if not user:
        raise HTTPException(status_code=401, detail="Email atau kata sandi salah.")

    token = create_session(user["id"])
    return {
        "success": True,
        "message": "Login berhasil!",
        "token": token,
        "user": user,
    }


@app.get("/api/auth/me")
def get_current_user(
    authorization: Optional[str] = Header(None),
    x_auth_token: Optional[str] = Header(None),
):
    token = extract_token(authorization, x_auth_token)
    if not token:
        raise HTTPException(status_code=401, detail="Token autentikasi tidak ditemukan.")

    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Sesi telah kedaluwarsa atau tidak valid.")

    return {"user": user}


@app.post("/api/auth/logout")
def logout(
    authorization: Optional[str] = Header(None),
    x_auth_token: Optional[str] = Header(None),
):
    token = extract_token(authorization, x_auth_token)
    if token:
        delete_session(token)
    return {"success": True, "message": "Berhasil keluar."}


# ==========================================
# PREDICTION & HISTORY ROUTES
# ==========================================
@app.post("/api/predict")
def predict_price(
    car: CarFeatures,
    authorization: Optional[str] = Header(None),
    x_auth_token: Optional[str] = Header(None),
):
    try:
        data = car.model_dump()
        # Normalisasi teks agar konsisten dengan proses training model
        data["brand"] = data["brand"].strip().title()
        data["model"] = (data.get("model") or "Lainnya").strip()
        data["location"] = data["location"].strip().title()
        data["machine_type"] = data["machine_type"].strip().title()

        input_df = pd.DataFrame([data])
        pred_label = str(model.predict(input_df)[0])
        probs = model.predict_proba(input_df)[0]

        prob_map = {
            str(cls): round(float(p) * 100, 1)
            for cls, p in zip(model.classes_, probs)
        }

        result = {
            "kategori": pred_label,
            "rentang_harga": price_ranges.get(pred_label, "-"),
            "confidence": prob_map.get(pred_label, 0.0),
            "probabilitas": prob_map,
        }

        # Simpan ke riwayat database jika user login atau guest
        token = extract_token(authorization, x_auth_token)
        user = get_user_by_token(token) if token else None
        user_id = user["id"] if user else None
        
        save_prediction(user_id, data, result)

        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/user/history")
def get_history(
    authorization: Optional[str] = Header(None),
    x_auth_token: Optional[str] = Header(None),
):
    token = extract_token(authorization, x_auth_token)
    if not token:
        raise HTTPException(status_code=401, detail="Harap login untuk melihat riwayat tersimpan.")

    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Sesi tidak valid.")

    history = get_user_history(user["id"])
    return {"history": history}



@app.get("/api/user/history")
def get_history(
    authorization: Optional[str] = Header(None),
    x_auth_token: Optional[str] = Header(None),
):
    token = extract_token(authorization, x_auth_token)
    if not token:
        raise HTTPException(status_code=401, detail="Harap login untuk melihat riwayat tersimpan.")

    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Sesi tidak valid.")

    history = get_user_history(user["id"])
    return {"history": history}