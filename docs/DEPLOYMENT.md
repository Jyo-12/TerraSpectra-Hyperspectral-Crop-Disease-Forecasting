# Local deployment guide

These commands are for a fresh installation, not a requirement to reinstall a working environment.

## Backend (Windows PowerShell)

From the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Use Python 3.11. Supply trusted compatible `V1.pth` and `V3.pth` in `backend/checkpoints/`, matching the registry and `model_config.json` hashes. The deployment export notebook documents checkpoint preparation. Raw data and checkpoints are excluded from Git.

```powershell
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use one server process. API documentation: `http://127.0.0.1:8000/docs`.

## Frontend (separate terminal)

From the repository root:

```powershell
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Configure the Mapbox access token in the local environment file using the variable referenced by the frontend source. Never commit credentials. Open `http://localhost:5173`. The local API runs on port 8000. Production compilation: `npm run build`.

## Workflow

Select Live Inference, choose an existing dataset or upload compatible HDR/DAT files, retrieve saved preprocessing or preprocess a new dataset, choose a model, and retrieve cached results or submit inference. Inspect overlays, heatmaps and comparison grids. Use historical mode for the saved Day 7, 10 and 20 observations.

Do not reprocess or delete a dataset with saved predictions without reviewing the protection rules. This is a local research deployment, not a hardened public service.

## Reproducibility

The notebooks cover training, deployment export and saved-array consistency. External hyperspectral data, checkpoints and local configuration are prerequisites. Consult the dataset's original license before redistributing imagery or derived assets. Exact environment-variable names and checkpoint export compatibility should be checked against the installed source.
