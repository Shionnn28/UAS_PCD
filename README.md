# ParkSight Lab — Pure PCD + SVM Parking Occupancy Workbench

Aplikasi web lokal untuk klasifikasi okupansi slot parkir menggunakan pipeline **Pengolahan Citra Digital (PCD)** 796-fitur (OpenCV + scikit-image) dan model **RBF SVM** hasil training Kaggle (`pcd_scaler.pkl` + `pcd_svm_model.pkl`).

## Prasyarat

- **Node.js** (v18+ / v20+) dan **npm** (atau **Bun**)
- **Python** 3.10+
- File model Kaggle sudah berada di:
  - `backend/models/pcd_scaler.pkl`
  - `backend/models/pcd_svm_model.pkl`

## Cara Menjalankan Project

Project ini terdiri dari 2 bagian yang dijalankan bersamaan di 2 terminal terpisah: **Backend (FastAPI)** dan **Frontend (Next.js)**.

### 1. Setup Environment (Opsional)

Salin `.env.example` menjadi `.env.local` jika ingin mengubah URL/API key backend:

```bash
cp .env.example .env.local
```

Secara default, frontend akan mengarah ke `http://127.0.0.1:8000`.

### 2. Jalankan Backend (FastAPI + SVM)

Buka terminal pertama:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8000
```

Pastikan backend berjalan dengan mengecek:
```bash
curl http://127.0.0.1:8000/health
```

### 3. Jalankan Frontend (Next.js)

Buka terminal kedua di root folder project:

```bash
npm install
npm run dev
```

*(Jika menggunakan Bun: `bun install && bun run dev`)*

### 4. Buka Aplikasi

Akses di browser: **http://localhost:3000**

## Perintah Lainnya

- `npm run build` — Build produksi Next.js
- `npm run start` — Jalankan hasil build produksi
- `npm run lint` — Cek linting ESLint
