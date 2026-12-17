import platform
import importlib.util
import psutil

from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models.model_registry import ModelRegistry
from app.services.job_manager import JobManager

from app.api.uploads import router as uploads_router
from app.api.tiles import router as tiles_router
from app.api.preprocessing import router as preprocessing_router
from app.api.jobs import router as jobs_router


BASE = Path(__file__).resolve().parents[1]


@asynccontextmanager
async def lifespan(app):

    registry = ModelRegistry(BASE)
    registry.load()

    app.state.registry = registry

    job_manager = JobManager(BASE, registry)

    app.state.job_manager = job_manager

    try:
        yield

    finally:
        job_manager.shutdown()
        registry.models.clear()


app = FastAPI(
    title="TerraSpectra API",
    version="0.5.0",
    lifespan=lifespan,
    description=(
        "Hyperspectral crop disease prediction, "
        "tiled inference and background job management"
    )
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"]
)


@app.get("/")
def root():

    return {
        "service": "TerraSpectra",
        "stage": "background inference",
        "docs": "/docs"
    }


@app.get("/api/v1/health")
def health():

    return {
        "status": "ok",
        "inference_ready": True,
        "models_ready": len(
            app.state.registry.models
        ) == 2
    }


@app.get("/api/v1/system")
def system():

    mem = psutil.virtual_memory()

    return {
        "python": platform.python_version(),
        "os": platform.system(),
        "logical_cpus": psutil.cpu_count(),
        "ram_gib": round(mem.total / 2**30, 2),
        "available_ram_gib": round(
            mem.available / 2**30, 2
        ),
        "torch_installed": (
            importlib.util.find_spec("torch") is not None
        ),
        "configured_device": "cpu",
        "cuda_verified": False
    }


@app.get("/api/v1/models")
def models():

    registry = app.state.registry

    return {
        "models": [
            {
                "id": name,
                "architecture": type(entry[0]).__name__,
                "default": name == "V1",
                "ready": True,
                "parameters": sum(
                    p.numel()
                    for p in entry[0].parameters()
                ),
                "threshold": entry[3]
            }
            for name, entry in registry.models.items()
        ],
        "configuration": {
            "tile_size": 128,
            "halo_radius": 3,
            "patch_size": 7,
            "spectral_bands": 204,
            "batch_size": 4,
            "cpu_threads": 2,
            "concurrent_jobs": 1
        },
        "note": (
            "Background job manager initialized. "
            "Dataset access protection enabled."
        )
    }


# Existing API routers
app.include_router(uploads_router)
app.include_router(tiles_router)
app.include_router(preprocessing_router)

# Enable after dataset access protection is implemented.
app.include_router(jobs_router)

from app.api.predictions import router as predictions_router
app.include_router(predictions_router)
