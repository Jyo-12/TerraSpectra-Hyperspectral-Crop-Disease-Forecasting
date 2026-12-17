# TerraSpectra AI

**Hyperspectral crop disease analysis and satellite-based vegetation stress monitoring**

A research prototype combining spectral-spatial deep learning, GIS, remote sensing and memory-efficient local AI deployment. Historical observations describe progression; prospective forecasting remains future work.

## Highlights

- 204-band ENVI hyperspectral processing, NDVI vegetation masking and 7 × 7 spectral-spatial patches.
- Hybrid 3D-CNN (V1) and CNN–Vision Transformer (V3) deployment; experimental V2 spectral transformer.
- Tiled inference, exact spatial reconstruction, background jobs and cached prediction retrieval.
- OpenStreetMap orchard mapping across 31 regions in 10 countries; Sentinel-2 anomaly screening pilot in South Tyrol.
- React dashboard with geographic intelligence, historical hyperspectral observations, model comparison and live inference.

| Result | Value |
|---|---:|
| V1 / V3 exploratory test accuracy | 98.23% / 99.93% |
| Tile reconstruction coverage | 100% |
| Spectral read-buffer reduction (128-pixel tiles) | 93.15% |
| CPU–GPU class agreement (Day 7, V1 / V3) | 100% / 99.998% |
| Classified pixels per deployed model | 50,628 |
| Satellite-assessed orchards | 1,269 |

These are research results, not independent biological diagnostic validation.

## Getting started

See the [deployment guide](docs/DEPLOYMENT.md) for checkpoint requirements, environment configuration and local startup commands. Raw imagery and trained weights are not bundled with the repository.

## Repository guide

- `backend/`: FastAPI, PyTorch models, preprocessing, tiling, inference and visualization.
- `frontend/`: React, Vite, Mapbox, Deck.gl and Recharts dashboard.
- `notebooks/`: data engineering, training, GIS, scalability and deployment experiments.
- `docs/`: technical documentation and optional dashboard screenshots.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Model performance](docs/MODEL_PERFORMANCE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Validation report](docs/VALIDATION_REPORT.md)
- [Limitations and future scope](docs/LIMITATIONS.md)

## Research scope

Hyperspectral predictions are in image coordinates, not geographic coordinates. Sentinel-2 anomalies are not disease diagnoses and cannot be passed directly into the 204-band models. Scores are uncalibrated. See the limitations before interpreting results.
