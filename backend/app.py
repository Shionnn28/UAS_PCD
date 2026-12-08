import base64
import hmac
import os
import time
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import List, Literal, Optional, Tuple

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
    title="ParkSight Lab - Pure PCD SVM Inference API",
    version="2.0.0",
    description="Exact 796-feature OpenCV + scikit-image + SVM (RBF) inference backend for PKLot XML, Manual ROI, and Single Patch.",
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


def encode_png_data_url(img: np.ndarray) -> str:
    ok, buf = cv2.imencode(".png", img)
    if not ok:
        return ""
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def preprocess_pcd(img_bgr: np.ndarray, size: Tuple[int, int] = IMG_SIZE):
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


def extract_pcd_features_and_inspection(img_bgr: np.ndarray):
    resized, _, gray_eq, hsv, morph_closed = preprocess_pcd(img_bgr, IMG_SIZE)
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
    feature_vec = np.concatenate([global_pcd_feats, h_hist, s_hist, hog_feat]).astype(np.float32)

    inspection = PcdInspection(
        stages=PcdVisualStages(
            original=encode_png_data_url(resized),
            clahe=encode_png_data_url(gray_eq),
            canny=encode_png_data_url(edges),
            morph=encode_png_data_url(morph_closed),
        ),
        features=PcdGlobalFeatures(
            edgeDensity=round(edge_density, 4),
            morphRatio=round(morph_ratio, 4),
            cornerDensity=round(corner_density, 4),
            entropyMean=round(ent_mean, 3),
            satMean=round(sat_mean, 2),
        ),
    )
    return feature_vec, inspection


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


def crop_rotated_rect(
    img_bgr: np.ndarray, cx: float, cy: float, w: float, h: float, angle_deg: float
) -> np.ndarray:
    out_w = max(2, int(round(w)))
    out_h = max(2, int(round(h)))
    rot_mat = cv2.getRotationMatrix2D((cx, cy), angle_deg, 1.0)
    rot_mat[0, 2] += (out_w / 2.0) - cx
    rot_mat[1, 2] += (out_h / 2.0) - cy
    return cv2.warpAffine(
        img_bgr,
        rot_mat,
        (out_w, out_h),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_REPLICATE,
    )


class Point2D(BaseModel):
    x: float
    y: float


class PcdVisualStages(BaseModel):
    original: str
    clahe: str
    canny: str
    morph: str


class PcdGlobalFeatures(BaseModel):
    edgeDensity: float
    morphRatio: float
    cornerDensity: float
    entropyMean: float
    satMean: float


class PcdInspection(BaseModel):
    stages: PcdVisualStages
    features: PcdGlobalFeatures


class RoiBox(BaseModel):
    id: str = Field(..., min_length=1, max_length=24)
    x: float = Field(..., ge=0)
    y: float = Field(..., ge=0)
    w: float = Field(..., gt=0)
    h: float = Field(..., gt=0)


class PredictPatchRequest(BaseModel):
    imageBase64: str = Field(..., min_length=16)
    filename: Optional[str] = None


class PredictSlotsRequest(BaseModel):
    imageBase64: str = Field(..., min_length=16)
    slots: List[RoiBox] = Field(..., min_length=1, max_length=120)
    coordSpace: Literal["normalized", "pixels"] = "normalized"
    filename: Optional[str] = None


class PredictXmlRequest(BaseModel):
    imageBase64: str = Field(..., min_length=16)
    xmlContent: str = Field(..., min_length=16)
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
    contour: Optional[List[Point2D]] = None
    groundTruth: Optional[Literal[0, 1]] = None
    isCorrect: Optional[bool] = None
    inspection: PcdInspection


class FrameSummary(BaseModel):
    totalSlots: int
    vacantCount: int
    occupiedCount: int
    groundTruthCount: int
    correctCount: int
    mismatchCount: int
    accuracyPct: Optional[float] = None


class PredictionResponse(BaseModel):
    engine: str
    filename: str
    imageWidth: int
    imageHeight: int
    latencyMs: int
    featureDim: int
    summary: FrameSummary
    slots: List[PredictedSlot]


def build_summary(slots: List[PredictedSlot]) -> FrameSummary:
    total = len(slots)
    vacant = sum(1 for s in slots if s.classVal == 0)
    occupied = total - vacant
    gt_slots = [s for s in slots if s.groundTruth is not None]
    gt_count = len(gt_slots)
    correct = sum(1 for s in gt_slots if s.isCorrect is True)
    mismatch = gt_count - correct
    accuracy = round((correct / gt_count) * 100.0, 2) if gt_count > 0 else None
    return FrameSummary(
        totalSlots=total,
        vacantCount=vacant,
        occupiedCount=occupied,
        groundTruthCount=gt_count,
        correctCount=correct,
        mismatchCount=mismatch,
        accuracyPct=accuracy,
    )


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
    img_h, img_w = img_bgr.shape[:2]

    t0 = time.perf_counter()
    feat_vec, inspection = extract_pcd_features_and_inspection(img_bgr)
    feats = feat_vec.reshape(1, -1)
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
        x=0,
        y=0,
        w=float(img_w),
        h=float(img_h),
        inspection=inspection,
    )
    slots = [slot]
    return PredictionResponse(
        engine="Kaggle SVM (RBF · 796 PCD)",
        filename=req.filename or "slot_patch.jpg",
        imageWidth=img_w,
        imageHeight=img_h,
        latencyMs=latency_ms,
        featureDim=int(feats.shape[1]),
        summary=build_summary(slots),
        slots=slots,
    )


@app.post("/predict-slots", response_model=PredictionResponse, dependencies=[Depends(verify_api_key)])
def predict_slots(req: PredictSlotsRequest):
    ensure_model_ready()
    img_bgr = decode_base64_image(req.imageBase64)
    img_h, img_w = img_bgr.shape[:2]

    t0 = time.perf_counter()
    feature_rows = []
    inspections: List[PcdInspection] = []
    valid_boxes: List[Tuple[str, float, float, float, float]] = []

    for box in req.slots:
        if req.coordSpace == "pixels":
            x1 = max(0, min(img_w - 2, int(round(box.x))))
            y1 = max(0, min(img_h - 2, int(round(box.y))))
            x2 = max(x1 + 2, min(img_w, int(round(box.x + box.w))))
            y2 = max(y1 + 2, min(img_h, int(round(box.y + box.h))))
        else:
            x1 = max(0, min(img_w - 2, int(round((box.x / 1000.0) * img_w))))
            y1 = max(0, min(img_h - 2, int(round((box.y / 562.5) * img_h))))
            x2 = max(x1 + 2, min(img_w, int(round(((box.x + box.w) / 1000.0) * img_w))))
            y2 = max(y1 + 2, min(img_h, int(round(((box.y + box.h) / 562.5) * img_h))))

        crop = img_bgr[y1:y2, x1:x2]
        if crop.size == 0:
            continue
        feat_vec, insp = extract_pcd_features_and_inspection(crop)
        feature_rows.append(feat_vec)
        inspections.append(insp)
        valid_boxes.append((box.id, float(x1), float(y1), float(x2 - x1), float(y2 - y1)))

    if not feature_rows:
        raise HTTPException(status_code=400, detail="No valid ROI crops could be extracted.")

    X = np.vstack(feature_rows)
    X_sc = _scaler.transform(X)
    preds = _svm_model.predict(X_sc)
    probs = _svm_model.predict_proba(X_sc) if hasattr(_svm_model, "predict_proba") else None
    latency_ms = max(1, int(round((time.perf_counter() - t0) * 1000)))

    predicted_slots: List[PredictedSlot] = []
    for idx, (slot_id, bx, by, bw, bh) in enumerate(valid_boxes):
        pred = int(preds[idx])
        is_vacant = pred == 0
        if probs is not None and probs.shape[1] >= 2:
            conf_pct = round(float(probs[idx, 0] if is_vacant else probs[idx, 1]) * 100.0, 1)
        else:
            conf_pct = 95.0

        predicted_slots.append(
            PredictedSlot(
                id=slot_id,
                status="vacant" if is_vacant else "occupied",
                classVal=0 if is_vacant else 1,
                label="Vacant (0)" if is_vacant else "Occupied (1)",
                confNum=conf_pct,
                conf=f"{conf_pct:.1f}%",
                x=round(bx, 1),
                y=round(by, 1),
                w=round(bw, 1),
                h=round(bh, 1),
                inspection=inspections[idx],
            )
        )

    return PredictionResponse(
        engine="Kaggle SVM (RBF · 796 PCD)",
        filename=req.filename or "parking_frame.jpg",
        imageWidth=img_w,
        imageHeight=img_h,
        latencyMs=latency_ms,
        featureDim=int(X.shape[1]),
        summary=build_summary(predicted_slots),
        slots=predicted_slots,
    )


@app.post("/predict-xml", response_model=PredictionResponse, dependencies=[Depends(verify_api_key)])
def predict_xml(req: PredictXmlRequest):
    ensure_model_ready()
    img_bgr = decode_base64_image(req.imageBase64)
    img_h, img_w = img_bgr.shape[:2]

    try:
        root = ET.fromstring(req.xmlContent)
    except ET.ParseError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid PKLot XML file: {exc}") from exc

    spaces = root.findall(".//space")
    if not spaces:
        raise HTTPException(status_code=400, detail="No <space> elements found in the uploaded PKLot XML.")

    t0 = time.perf_counter()
    feature_rows = []
    inspections: List[PcdInspection] = []
    parsed_meta: List[Tuple[str, float, float, float, float, List[Point2D], Optional[Literal[0, 1]]]] = []

    for idx, space in enumerate(spaces):
        raw_id = space.attrib.get("id", str(idx + 1)).strip()
        slot_id = f"S-{raw_id.zfill(2)}" if raw_id.isdigit() else raw_id[:16]

        occ_attr = space.attrib.get("occupied")
        ground_truth: Optional[Literal[0, 1]] = None
        if occ_attr == "0":
            ground_truth = 0
        elif occ_attr == "1":
            ground_truth = 1

        contour_pts: List[Point2D] = []
        contour_el = space.find("contour")
        if contour_el is not None:
            for pt in contour_el.findall("point"):
                try:
                    px = float(pt.attrib["x"])
                    py = float(pt.attrib["y"])
                    contour_pts.append(Point2D(x=px, y=py))
                except (KeyError, ValueError):
                    continue

        rot_el = space.find("rotatedRect")
        crop = None
        if rot_el is not None:
            center_el = rot_el.find("center")
            size_el = rot_el.find("size")
            angle_el = rot_el.find("angle")
            if center_el is not None and size_el is not None and angle_el is not None:
                try:
                    cx = float(center_el.attrib["x"])
                    cy = float(center_el.attrib["y"])
                    rw = float(size_el.attrib["w"])
                    rh = float(size_el.attrib["h"])
                    angle_deg = float(angle_el.attrib["d"])
                    crop = crop_rotated_rect(img_bgr, cx, cy, rw, rh, angle_deg)
                except (KeyError, ValueError):
                    crop = None

        if crop is None and len(contour_pts) >= 3:
            pts_arr = np.array([[p.x, p.y] for p in contour_pts], dtype=np.float32)
            (cx, cy), (rw, rh), angle_deg = cv2.minAreaRect(pts_arr)
            if rw >= 2 and rh >= 2:
                crop = crop_rotated_rect(img_bgr, cx, cy, rw, rh, angle_deg)

        if crop is None or crop.size == 0:
            continue

        if contour_pts:
            xs = [p.x for p in contour_pts]
            ys = [p.y for p in contour_pts]
            bx, by = min(xs), min(ys)
            bw, bh = max(2.0, max(xs) - bx), max(2.0, max(ys) - by)
        else:
            bx, by, bw, bh = 0.0, 0.0, float(crop.shape[1]), float(crop.shape[0])

        feat_vec, insp = extract_pcd_features_and_inspection(crop)
        feature_rows.append(feat_vec)
        inspections.append(insp)
        parsed_meta.append((slot_id, bx, by, bw, bh, contour_pts, ground_truth))

    if not feature_rows:
        raise HTTPException(status_code=400, detail="Could not extract any valid parking slot crops from XML.")

    X = np.vstack(feature_rows)
    X_sc = _scaler.transform(X)
    preds = _svm_model.predict(X_sc)
    probs = _svm_model.predict_proba(X_sc) if hasattr(_svm_model, "predict_proba") else None
    latency_ms = max(1, int(round((time.perf_counter() - t0) * 1000)))

    predicted_slots: List[PredictedSlot] = []
    for idx, (slot_id, bx, by, bw, bh, contour_pts, gt) in enumerate(parsed_meta):
        pred = int(preds[idx])
        is_vacant = pred == 0
        class_val: Literal[0, 1] = 0 if is_vacant else 1
        if probs is not None and probs.shape[1] >= 2:
            conf_pct = round(float(probs[idx, 0] if is_vacant else probs[idx, 1]) * 100.0, 1)
        else:
            conf_pct = 95.0

        is_correct: Optional[bool] = (class_val == gt) if gt is not None else None

        predicted_slots.append(
            PredictedSlot(
                id=slot_id,
                status="vacant" if is_vacant else "occupied",
                classVal=class_val,
                label="Vacant (0)" if is_vacant else "Occupied (1)",
                confNum=conf_pct,
                conf=f"{conf_pct:.1f}%",
                x=round(bx, 1),
                y=round(by, 1),
                w=round(bw, 1),
                h=round(bh, 1),
                contour=contour_pts if contour_pts else None,
                groundTruth=gt,
                isCorrect=is_correct,
                inspection=inspections[idx],
            )
        )

    return PredictionResponse(
        engine="Kaggle SVM (RBF · 796 PCD)",
        filename=req.filename or "pklot_frame.jpg",
        imageWidth=img_w,
        imageHeight=img_h,
        latencyMs=latency_ms,
        featureDim=int(X.shape[1]),
        summary=build_summary(predicted_slots),
        slots=predicted_slots,
    )
