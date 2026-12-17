# Validation report

Consolidated from recorded project experiments and user-reported execution outputs; no experiments were rerun for this documentation.

| Check | Recorded result |
|---|---|
| Synthetic tiling unit tests | 12/12 passed |
| Real-image reconstruction | Exact |
| Tile coverage | 100% |
| 128-pixel spectral read-buffer reduction | 93.15% (not total RAM) |
| Earlier backend unit suite | 12 passed |
| Prediction REST assets | 18/18 passed |
| Cache readiness | V1 and V3 passed |
| Cached job submission | 2/2 passed |
| Dataset busy-state logic | 11/11 passed |

## CPU–GPU consistency (Day 7)

| Metric | V1 | V3 |
|---|---:|---:|
| Common classified pixels | 50,628 | 50,628 |
| Coverage mismatches | 0 | 0 |
| Class mismatches | 0 | 1 |
| Agreement | 100% | 99.998025% |
| Score MAE | 7.25e-10 | 2.82e-7 |

The V3 mismatch at zero-indexed row 213, column 236 is consistent with a threshold-boundary numerical difference. The precise cause was not isolated. Negative exclusion labels were normalized for comparison.

## Local model comparison

Both healthy: 45,908; both symptomatic: 1,126; V1 healthy/V3 symptomatic: 3,279; reverse: 315. Agreement 92.90%; disagreement 7.10%. Agreement is not accuracy.

## Satellite pilot

South Tyrol, September 2026: 1,335 apple-tagged orchards, 1,269 assessed, 120 flagged, 66 insufficient observations. Estimated risk area 39.28 ha (0.51% of valid observed assessed area). This is anomaly screening, not confirmed disease acreage.

## Browser evidence

Geographic dashboard, regional KPIs, backend readiness, existing dataset retrieval, saved preprocessing previews, historical timeline and Day 7 overlay were observed working. Encoding corrections were visible.

## Outstanding checks

New upload through final frontend; uncached background execution; runtime cancellation; HTTP-level dataset protection and concurrent requests; job restoration after restart; full live prediction/comparison rendering; timeline synchronization for all acquisitions; final production build and credential review. These are not claimed as passed.
