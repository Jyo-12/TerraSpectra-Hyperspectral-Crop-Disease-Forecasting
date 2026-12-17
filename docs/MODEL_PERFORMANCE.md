# Model performance

| Model | Architecture | Parameters |
|---|---|---:|
| V1 | Hybrid 3D-CNN | 250,402 |
| V2 | Hybrid 3D-CNN with spectral ViT (initial architecture) | 304,610 |
| V3 | Hybrid CNN-ViT | 524,994 |

## Exploratory threshold-optimized evaluation

| Metric | V1 | V2 optimized | V3 |
|---|---:|---:|---:|
| Accuracy | 98.23% | 95.44% | 99.93% |
| Precision | 96.66% | 92.28% | 99.86% |
| Recall | 99.91% | 99.17% | 100% |
| F1 | 98.26% | 95.60% | 99.93% |
| ROC-AUC | 0.999848 | 0.997431 | 1.000000 |

V2 parameter count refers to the initial architecture, not necessarily the optimized variant. Evaluation uses held-out acquisitions of known plants; test reuse and limited biological diversity restrict interpretation. V1 and V3 are deployed.

Decision thresholds: V1 = 0.002229720586910844; V3 = 0.001310883555561304. Scores are not calibrated probabilities.

## Historical observations

| Day | V1 predicted symptomatic | V3 predicted symptomatic |
|---|---:|---:|
| 7 | 2.85% | 8.70% |
| 10 | 16.41% | 23.77% |
| 20 | 41.34% | 57.00% |

Denominator: classified vegetation pixels. These are not validated severity estimates or future forecasts.

## Local CPU deployment: REFLECTANCE_2047

| Metric | V1 | V3 |
|---|---:|---:|
| Classified | 50,628 | 50,628 |
| Healthy | 49,187 | 46,223 |
| Symptomatic | 1,441 | 4,405 |
| Inference seconds | 131.15 | 239.47 |
| Sampled peak RSS (MiB) | 443.41 | 447.09 |
| Cached API response (ms) | 40.87 | 14.35 |

Cached response latency is not model inference speed. RSS is sampled, not a guaranteed absolute peak.
