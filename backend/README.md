# ParkSight Lab — Kaggle SVM Inference Backend

Standalone FastAPI service running the exact 796-feature OpenCV + scikit-image + SVM (`RBF`, `C=10.0`) pipeline from `project-pcd-kelompok-5-klasifikasi-slot-parkir`.

## 1. Place Your Kaggle Model Files Here

Export `pcd_scaler.pkl` and `pcd_svm_model.pkl` from Kaggle (`/kaggle/working/`) and copy them into:

```text
backend/models/pcd_scaler.pkl
backend/models/pcd_svm_model.pkl
```

> Note: Check the scikit-learn version in your Kaggle output and match it if `joblib.load` warns about version mismatch.

## 2. Run Locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```

Verify health: `curl http://localhost:8000/health`

## 3. Deploy Free (Hugging Face Spaces or Render)

1. Create a **Docker Space** on Hugging Face Spaces (or a Docker Web Service on Render).
2. Upload the `backend/` folder contents (`app.py`, `requirements.txt`, `Dockerfile`, and `models/*.pkl`).
3. Optional security: set `KAGGLE_MODEL_API_KEY` in the Space/Render environment variables.
4. Copy the public backend URL (for example, `https://your-space.hf.space`) into Vercel's Environment Variables as `KAGGLE_MODEL_API_URL`.

## Endpoints

- `GET /health` — Confirms `pcd_scaler.pkl` and `pcd_svm_model.pkl` are loaded (`expectedFeatures: 796`).
- `POST /predict-patch` — Classifies a single cropped bay patch (`{ imageBase64, filename? }`).
- `POST /predict-slots` — Crops each normalized ROI box (`1000 x 562.5`) from a full parking lot frame and classifies every bay with `pcd_svm_model.pkl`.
