# ParkSight Lab — Pure PCD + SVM Parking Occupancy Workbench

Local workbench for parking slot occupancy classification using a 796-feature Pengolahan Citra Digital (PCD) pipeline (OpenCV + scikit-image) and a Kaggle-trained RBF SVM (`pcd_scaler.pkl` + `pcd_svm_model.pkl`).

## Run Locally

**Prerequisites:** Node.js and Python 3.10+

1. Start the FastAPI SVM inference backend:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app:app --host 127.0.0.1 --port 8000
   ```
   Ensure `backend/models/pcd_scaler.pkl` and `backend/models/pcd_svm_model.pkl` are present.

2. Install frontend dependencies and start Next.js:
   ```bash
   npm install
   npm run dev
   ```

3. Open `http://localhost:3000`.
