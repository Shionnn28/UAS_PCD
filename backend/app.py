import base64
import hmac
import os
import time
from pathlib import Path
from typing import List, Literal, Optional

import cv2
import joblib
import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from skimage.feature import hog
from skimage.filters.rank import entropy
from skimage.morphology import disk

IMG_SIZE = (64, 128)
BASE_DIR = Path(__file__).resolve().parent
SCALER_PATH = Path(os.getenv("PCD_SCALER_PATH", str(BASE_DIR / "models" / "pcd_scaler.pkl")))
MODEL_PATH = Path(os.getenv("PCD_MODEL_PATH", str(BASE_DIR / "models" / "pcd_svm_model.pkl")))
API_KEY = os.getenv("KAGGLE_MODEL_API_KEY", "").strip()

app = FastAPI(
    title="ParkSight Lab - Kelompok 5 PCD SVM Inference API",
    version="1.0.0",
    description="Exact 796-feature OpenCV + scikit-image + SVM (RBF) inference backend for pcd_scaler.pkl and pcd_svm_model.pkl.",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization", "X-API-Key"],
)

_scaler = None
_svm_model = None
_load_error: Optional[str] = None


def load_artifacts() -> None:
    global _scaler, _svm_model, _load_error
    try:
        if not SCALER_PATH.exists():
            raise FileNotFoundError(f"Scaler artifact not found at {SCALER_PATH}")
        if not MODEL_PATH.exists():
            raise FileNotFoundError(f"SVM model artifact not found at {MODEL_PATH}")
        _scaler = joblib.load(SCALER_PATH)
        _svm_model = joblib.load(MODEL_PATH)
        _load_error = None
    except Exception as exc:
        _scaler = None
        _svm_model = None
        _load_error = str(exc)


load_artifacts()


def verify_api_key(
    authorization: Optional[str] = Header(default=None),
    x_api_key: Optional[str] = Header(default=None),
) -> None:
    if not API_KEY:
        return
    token = x_api_key or ""
    if not token and authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if not token or not hmac.compare_digest(token, API_KEY):
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")


def preprocess_pcd(img_bgr: np.ndarray, size: tuple[int, int] = IMG_SIZE):
    resized = cv2.resize(img_bgr, size, interpolation=cv2.INTER_AREA)
    denoised = cv2.medianBlur(resized, 3)
    gray = cv2.cvtColor(denoised, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(denoised, cv2.COLOR_BGR2HSV)

    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    gray_eq = clahe.apply(gray)

    _, thresh = cv2.threshold(gray_eq, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    kernel_morph = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    morph_closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel_morph)
    return resized, denoised, gray_eq, hsv, morph_closed


def extract_pcd_features_from_bgr(img_bgr: np.ndarray) -> np.ndarray:
    _, _, gray_eq, hsv, morph_closed = preprocess_pcd(img_bgr, IMG_SIZE)
    total_pixels = float(gray_eq.size)

    edges = cv2.Canny(gray_eq, threshold1=50, threshold2=150)
    edge_density = float(np.sum(edges == 255)) / total_pixels
    morph_ratio = float(np.sum(morph_closed == 255)) / total_pixels

    gray_float = np.float32(gray_eq)
    harris = cv2.cornerHarris(gray_float, blockSize=2, ksize=3, k=0.04)
    harris_max = float(harris.max()) if harris.size > 0 else 0.0
    corner_density = (
        float(np.sum(harris > 0.01 * harris_max)) / total_pixels if harris_max > 0 else 0.0
    )

    ent_img = entropy(gray_eq, disk(3))
    ent_mean = float(np.mean(ent_img))
    ent_std = float(np.std(ent_img))

    h_hist = cv2.calcHist([hsv], [0], None, [16], [0, 180]).flatten()
    s_hist = cv2.calcHist([hsv], [1], None, [16], [0, 256]).flatten()
    h_hist = h_hist / (np.sum(h_hist) + 1e-6)
    s_hist = s_hist / (np.sum(s_hist) + 1e-6)

    sat_mean = float(np.mean(hsv[:, :, 1]))
    sat_std = float(np.std(hsv[:, :, 1]))
    val_std = float(np.std(hsv[:, :, 2]))

    hog_feat = hog(
        gray_eq,
        orientations=9,
        pixels_per_cell=(16, 16),
        cells_per_block=(2, 2),
        block_norm="L2-Hys",
        feature_vector=True,
    )

    global_pcd_feats = np.array(
        [
            edge_density,
            morph_ratio,
            corner_density,
            ent_mean,
            ent_std,
            sat_mean,
            sat_std,
            val_std,
        ],
        dtype=np.float32,
    )
    return np.concatenate([global_pcd_feats, h_hist, s_hist, hog_feat]).astype(np.float32)


def decode_base64_image(image_base64: str) -> np.ndarray:
    if "," in image_base64 and image_base64.strip().startswith("data:"):
        image_base64 = image_base64.split(",", 1)[1]
    try:
        raw_bytes = base64.b64decode(image_base64, validate=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 image payload.") from exc

    arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    img_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise HTTPException(status_code=400, detail="Could not decode image bytes.")
    return img_bgr


def ensure_model_ready() -> None:
    if _scaler is None or _svm_model is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Kaggle model artifacts are not loaded on the inference server. "
                f"Expected pcd_scaler.pkl and pcd_svm_model.pkl ({_load_error or 'missing'})."
            ),
        )


class RoiBox(BaseModel):
    id: str = Field(..., min_length=1, max_length=16)
    x: float = Field(..., ge=0, le=1000)
    y: float = Field(..., ge=0, le=562.5)
    w: float = Field(..., gt=0, le=1000)
    h: float = Field(..., gt=0, le=562.5)


class PredictPatchRequest(BaseModel):
    imageBase64: str = Field(..., min_length=16)
    filename: Optional[str] = None


class PredictSlotsRequest(BaseModel):
    imageBase64: str = Field(..., min_length=16)
    slots: List[RoiBox] = Field(..., min_length=1, max_length=60)
    filename: Optional[str] = None


class PredictedSlot(BaseModel):
    id: str
    status: Literal["vacant", "occupied"]
    classVal: Literal[0, 1]
    label: str
    confNum: float
    conf: str
    x: float
    y: float
    w: float
    h: float


class PredictionResponse(BaseModel):
    engine: str
    filename: str
    latencyMs: int
    featureDim: int
    slots: List[PredictedSlot]


@app.get("/health")
def health():
    return {
        "status": "ok" if (_scaler is not None and _svm_model is not None) else "missing_artifacts",
        "modelLoaded": _scaler is not None and _svm_model is not None,
        "scalerPath": str(SCALER_PATH),
        "modelPath": str(MODEL_PATH),
        "expectedFeatures": 796,
        "error": _load_error,
    }


@app.post("/predict-patch", response_model=PredictionResponse, dependencies=[Depends(verify_api_key)])
def predict_patch(req: PredictPatchRequest):
    ensure_model_ready()
    img_bgr = decode_base64_image(req.imageBase64)

    t0 = time.perf_counter()
    feats = extract_pcd_features_from_bgr(img_bgr).reshape(1, -1)
    feats_sc = _scaler.transform(feats)
    pred = int(_svm_model.predict(feats_sc)[0])
    probs = _svm_model.predict_proba(feats_sc)[0] if hasattr(_svm_model, "predict_proba") else None
    latency_ms = max(1, int(round((time.perf_counter() - t0) * 1000)))

    is_vacant = pred == 0
    if probs is not None and len(probs) >= 2:
        conf_pct = round(float(probs[0] if is_vacant else probs[1]) * 100.0, 1)
    else:
        conf_pct = 95.0

    slot = PredictedSlot(
        id="PATCH-01",
        status="vacant" if is_vacant else "occupied",
        classVal=0 if is_vacant else 1,
        label="Vacant (0)" if is_vacant else "Occupied (1)",
        confNum=conf_pct,
        conf=f"{conf_pct:.1f}%",
        x=40,
        y=25,
        w=920,
        h=512,
    )
    return PredictionResponse(
        engine="kaggle-svm-rbf",
        filename=req.filename or "cropped_patch.jpg",
        latencyMs=latency_ms,
        featureDim=int(feats.shape[1]),
        slots=[slot],
    )


@app.post("/predict-slots", response_model=PredictionResponse, dependencies=[Depends(verify_api_key)])
def predict_slots(req: PredictSlotsRequest):
    ensure_model_ready()
    img_bgr = decode_base64_image(req.imageBase64)
    img_h, img_w = img_bgr.shape[:2]

    t0 = time.perf_counter()
    feature_rows = []
    valid_boxes: List[RoiBox] = []

    for box in req.slots:
        x1 = max(0, min(img_w - 2, int(round((box.x / 1000.0) * img_w))))
        y1 = max(0, min(img_h - 2, int(round((box.y / 562.5) * img_h))))
        x2 = max(x1 + 2, min(img_w, int(round(((box.x + box.w) / 1000.0) * img_w))))
        y2 = max(y1 + 2, min(img_h, int(round(((box.y + box.h) / 562.5) * img_h))))
        crop = img_bgr[y1:y2, x1:x2]
        if crop.size == 0:
            continue
        feature_rows.append(extract_pcd_features_from_bgr(crop))
        valid_boxes.append(box)

    if not feature_rows:
        raise HTTPException(status_code=400, detail="No valid ROI crops could be extracted.")

    X = np.vstack(feature_rows)
    X_sc = _scaler.transform(X)
    preds = _svm_model.predict(X_sc)
    probs = _svm_model.predict_proba(X_sc) if hasattr(_svm_model, "predict_proba") else None
    latency_ms = max(1, int(round((time.perf_counter() - t0) * 1000)))

    predicted_slots: List[PredictedSlot] = []
    for idx, box in enumerate(valid_boxes):
        pred = int(preds[idx])
        is_vacant = pred == 0
        if probs is not None and probs.shape[1] >= 2:
            conf_pct = round(float(probs[idx, 0] if is_vacant else probs[idx, 1]) * 100.0, 1)
        else:
            conf_pct = 95.0

        predicted_slots.append(
            PredictedSlot(
                id=box.id,
                status="vacant" if is_vacant else "occupied",
                classVal=0 if is_vacant else 1,
                label="Vacant (0)" if is_vacant else "Occupied (1)",
                confNum=conf_pct,
                conf=f"{conf_pct:.1f}%",
                x=round(box.x, 1),
                y=round(box.y, 1),
                w=round(box.w, 1),
                h=round(box.h, 1),
            )
        )

    return PredictionResponse(
        engine="kaggle-svm-rbf",
        filename=req.filename or "uploaded_cctv.jpg",
        latencyMs=latency_ms,
        featureDim=int(X.shape[1]),
        slots=predicted_slots,
    )
