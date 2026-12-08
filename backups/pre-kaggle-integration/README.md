# Pre-Kaggle Integration Backup

Snapshot taken before integrating real Kelompok 5 Kaggle PKLot evaluation metrics and the Python FastAPI `pcd_svm_model.pkl` inference service.

## Rollback Instructions

Run from the project root to restore every modified file to its pre-integration state:

```bash
cp backups/pre-kaggle-integration/parking-data.ts.bak lib/parking-data.ts
cp backups/pre-kaggle-integration/ModelEvaluationView.tsx.bak components/ModelEvaluationView.tsx
cp backups/pre-kaggle-integration/ParkingWorkbench.tsx.bak components/ParkingWorkbench.tsx
cp backups/pre-kaggle-integration/WorkbenchHeader.tsx.bak components/WorkbenchHeader.tsx
cp backups/pre-kaggle-integration/route.ts.bak app/api/analyze-parking/route.ts
cp backups/pre-kaggle-integration/env.example.bak .env.example
```
