from uuid import UUID
from typing import Literal
import json
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from app.api.uploads import lookup

router = APIRouter(prefix="/api/v1/predictions", tags=["Predictions"])
Model = Literal["V1", "V3"]
Asset = Literal["rgb.png", "vegetation_mask.png", "classification_mask.png", "disease_overlay.png", "combined_prediction.png", "symptomatic_heatmap.png", "threshold_relative_heatmap.png", "prediction.json", "prediction_grid.json"]

@router.get("/{dataset_id}/{model}/summary")
def summary(dataset_id: UUID, model: Model, request: Request):
    manager = request.app.state.job_manager
    with manager.lock:
        if manager.dataset_busy(dataset_id):
            raise HTTPException(409, "Dataset busy")
        folder = lookup(dataset_id)
        if not manager._prediction_available(folder, model):
            raise HTTPException(404, "Prediction unavailable")
        return json.loads((folder / "predictions" / model / "summary.json").read_text(encoding="utf-8"))

@router.get("/{dataset_id}/{model}/assets/{name}")
def asset(dataset_id: UUID, model: Model, name: Asset, request: Request):
    manager = request.app.state.job_manager
    with manager.lock:
        if manager.dataset_busy(dataset_id):
            raise HTTPException(409, "Dataset busy")
        folder = lookup(dataset_id)
        if not manager._visualization_available(folder, model):
            raise HTTPException(404, "Visualization unavailable")
        path = folder / "predictions" / model / "visualizations" / name
        if path.stat().st_size > 32 * 1024**2:
            raise HTTPException(413, "Asset exceeds local response limit")
        return Response(path.read_bytes(), media_type="image/png" if name.endswith(".png") else "application/json")
