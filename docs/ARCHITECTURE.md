# System architecture

```mermaid
flowchart TD
 A[ENVI HDR and DAT] --> B[Validation and NDVI mask]
 B --> C[Eligible pixels]
 C --> D[128 pixel tiles with halo]
 D --> E[7 x 7 x 204 patches]
 E --> F[V1 or V3 classifier]
 F --> G[Spatial stitching and saved arrays]
 G --> H[Overlays and heatmaps]
 H --> I[FastAPI prediction endpoints]
 I --> J[React dashboard]
 K[Job manager] --> D
 G --> K
 L[OSM orchard boundaries] --> N[Orchard aggregation]
 M[Sentinel-2 baseline anomalies] --> N
 N --> O[Regional risk indicators]
 O --> J
 P[Saved historical observations] --> J
```

## Hyperspectral processing

Memory-mapped spectral data is read in bounded windows. Global vegetation preprocessing determines eligible patch centers. A three-pixel halo preserves 7 × 7 patch context at tile boundaries. Class and score arrays are stitched in original image coordinates. Excluded pixels are not treated as healthy.

## Local deployment configuration

| Setting | Value |
|---|---:|
| Bands | 204 |
| Tile core | 128 × 128 |
| Halo | 3 |
| Batch size | 4 |
| CPU threads | 2 |
| Inference workers | 1 |

The job manager coordinates progress, cache reuse and cooperative cancellation. Persistent job records are stored locally. Single-process coordination is not a distributed production queue.

## Geographic processing

OpenStreetMap provides orchard polygons. Sentinel-2 surface reflectance supports NDVI, NDRE, NDMI and complementary spectral indices. The South Tyrol pilot compares September 2026 with same-month historical baselines (2023–2025). Orchard-level aggregation produces anomaly screening and estimated risk area. The GIS and hyperspectral pipelines remain separate.

## Dashboard

Historical mode uses saved observations; live mode retrieves datasets, preprocessing and prediction assets through FastAPI. Geographic intelligence remains available independently of the inference workflow.
