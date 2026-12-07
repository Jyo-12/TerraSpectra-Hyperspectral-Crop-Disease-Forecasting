# 🌱 TerraSpectra — Week 1 Development Report

## Hyperspectral Crop Disease Forecasting

**Development Phase:** Week 1 — Data Preparation and Map Scaffolding  
**Working Branch:** `Jyo-Raghu`  
**Status:** Core objectives completed

---

## 1. Project Overview

TerraSpectra is an AI-powered agricultural intelligence platform designed to leverage hyperspectral imaging, machine learning, deep learning and interactive geospatial visualization for crop health monitoring and early disease detection.

Week 1 focused on establishing the backend data processing foundation and developing an interactive geographical frontend.

---

## 2. Week 1 Objectives

### Backend — Data Preparation

- Parse hyperspectral data cubes using Python and Rasterio.
- Implement compatibility with multiband GeoTIFF data.
- Perform dimensionality reduction using Principal Component Analysis (PCA) on 200+ spectral bands.
- Establish a reusable hyperspectral preprocessing pipeline.

### Frontend — Map Scaffolding

- Build a React application.
- Integrate Mapbox GL JS for geographical visualization.
- Integrate Deck.gl for interactive geospatial layers.
- Render geographical farm boundaries.

---

## 3. Technology Stack

| Category | Technologies |
|---|---|
| Programming Languages | Python, JavaScript |
| Hyperspectral Processing | Spectral Python, Rasterio, GDAL |
| Numerical Computing | NumPy, Pandas |
| Machine Learning | Scikit-learn |
| Image Processing | Scikit-image |
| Data Visualization | Matplotlib |
| Frontend | React, Vite |
| Geospatial Visualization | Mapbox GL JS, React Map GL, Deck.gl |
| Geospatial Data Format | GeoJSON |
| Development Environment | Google Colab, VS Code |
| Version Control | Git, GitHub |

---

## 4. Dataset Overview

The selected dataset consists of hyperspectral plant observations captured using the SPECIM IQ hyperspectral imaging sensor.

| Dataset Attribute | Description |
|---|---|
| Sensor | SPECIM IQ |
| Original Format | ENVI (.hdr and .dat) |
| Spatial Resolution | 512 × 512 pixels |
| Spectral Bands | 204 |
| Wavelength Range | 397.32–1003.58 nm |
| Spectral Regions | Visible and Near-Infrared |
| Data Type | Float32 |
| Interleave | BIL |
| Total Observations | 9 |
| Observation Days | Day 7, Day 10, Day 20 |
| Annotation Files | 3 |
| Annotated Pixels | 4,379 |

The original ENVI dataset was retained, and GeoTIFF compatibility was implemented to support the project requirements.

---

## 5. Backend Implementation

### 5.1 Hyperspectral Data Loading

Implemented hyperspectral data loading using Spectral Python and Rasterio.

The loading pipeline performs:

- ENVI header and binary file validation.
- Hyperspectral cube extraction.
- Wavelength metadata extraction.
- Spatial and spectral dimension validation.
- Invalid pixel identification.
- Missing and infinite value detection.
- Data type verification.

Rasterio and Spectral Python outputs were compared on a representative observation to ensure numerical consistency.

### 5.2 ENVI to GeoTIFF Conversion

Implemented lossless conversion of a 204-band ENVI hyperspectral cube into a compressed multiband GeoTIFF.

The conversion preserves:

- Original spatial dimensions.
- All 204 spectral bands.
- Float32 spectral values.
- Wavelength metadata.
- Numerical integrity.

#### Conversion Results

| Metric | Result |
|---|---|
| Original ENVI Size | 204 MiB |
| Compressed GeoTIFF Size | 135.79 MiB |
| Storage Reduction | 33.44% |
| Compression | DEFLATE |
| Maximum Absolute Difference | 0.0 |
| Exact Spectral Match | Passed |
| Wavelength Validation | Passed |
| Overall Integrity Validation | Passed |

The GeoTIFF implementation was additionally validated by comparing reconstructed RGB images and PCA results against the original ENVI data.

### 5.3 Principal Component Analysis

PCA was implemented to reduce spectral dimensionality while preserving the majority of the original spectral variance.

The preprocessing workflow includes:

1. Reshaping the hyperspectral cube into a pixel-feature matrix.
2. Excluding invalid pixels.
3. Standardizing spectral features.
4. Computing principal components.
5. Evaluating cumulative explained variance.
6. Selecting components based on a 99% variance target.
7. Reconstructing spatial principal component maps.

#### PCA Results

| Metric | Result |
|---|---|
| Original Spectral Bands | 204 |
| Retained Principal Components | 2 |
| Spectral Dimensionality Reduction | 99.02% |
| Average Explained Variance Retained | 99.6454% |
| PCA Validation | Passed |

All nine observations retained more than 99% of their spectral variance using two principal components.

PCA was used for exploratory analysis and vegetation segmentation. The original 204 spectral bands were preserved for subsequent modeling.

### 5.4 RGB Reconstruction

Implemented RGB visualization by selecting spectral bands nearest to:

| Channel | Wavelength |
|---|---:|
| Red | 648.95 nm |
| Green | 548.55 nm |
| Blue | 449.35 nm |

Percentile-based normalization was applied to generate interpretable RGB representations of the hyperspectral observations.

### 5.5 NDVI Calculation

Implemented the Normalized Difference Vegetation Index (NDVI) using red and near-infrared spectral bands.

**NDVI = (NIR − Red) / (NIR + Red)**

| Parameter | Value |
|---|---:|
| Red Wavelength | 648.95 nm |
| NIR Wavelength | 798.77 nm |
| Vegetation Threshold | 0.3 |

NDVI maps were used to support vegetation identification and segmentation.

### 5.6 Adaptive Vegetation Segmentation

Developed an adaptive segmentation pipeline combining:

- Principal Component Analysis.
- Otsu thresholding.
- NDVI-based vegetation detection.
- Adaptive principal component and threshold direction selection.
- Intersection over Union (IoU) analysis.
- Hybrid vegetation mask generation.

Both PCA threshold directions were evaluated to account for the arbitrary sign orientation of principal components.

The hybrid OR mask was selected to retain potentially useful vegetation pixels that might be excluded by either individual method.

### 5.7 Morphological Refinement

Applied morphological image processing techniques to improve vegetation masks:

- Small object removal.
- Small hole filling.
- Binary closing.
- Invalid pixel exclusion.

These operations improved mask continuity and reduced small segmentation artifacts.

### 5.8 Spectral Extraction

Extracted vegetation-specific spectral information while preserving all 204 original spectral bands.

The extraction pipeline generates:

- Vegetation masks.
- Vegetation spectral matrices.
- Spatial pixel coordinates.
- Masked hyperspectral representations.
- Wavelength information.
- Observation-level preprocessing statistics.

Spatial coordinate mapping was validated to ensure that extracted spectral values correspond to their original hyperspectral pixels.

---

## 6. Automated Preprocessing Architecture

The individual processing functions were integrated into a reusable automated pipeline.

```text
Raw Hyperspectral Dataset
            |
            v
Hyperspectral Cube Loading
            |
            v
Metadata and Pixel Validation
            |
            v
RGB Reconstruction
            |
            v
Spectral Standardization and PCA
            |
            v
NDVI Calculation
            |
            v
Adaptive PCA and Otsu Segmentation
            |
            v
Hybrid Vegetation Mask
            |
            v
Morphological Refinement
            |
            v
Vegetation Spectral Extraction
            |
            v
Quality Validation and Dataset Export
```

The pipeline was executed across all nine hyperspectral observations.

---

## 7. Consolidated Dataset Results

| Metric | Result |
|---|---:|
| Total Observations | 9 |
| Total Spatial Pixels | 2,359,296 |
| Valid Pixels | 2,358,686 |
| Invalid Pixels | 610 |
| Valid Pixel Percentage | 99.9741% |
| Extracted Vegetation Pixels | 436,867 |
| Overall Vegetation Coverage | 18.5216% |
| Average PCA Variance Retained | 99.6454% |
| Average PCA–NDVI IoU | 0.7716 |
| Average Data Reduction | 81.4832% |
| Extracted Spectral Data Memory | 339.97 MiB |
| Average Processing Time | 3.86 seconds |
| Structural Validation | 9/9 Passed |
| Dataset Export | 9/9 Successful |

### Observation-Level Results

| Day | Plant | PCA Variance | PCA–NDVI IoU | Vegetation Pixels |
|---|---|---:|---:|---:|
| Day 7 | Plant 12 | 99.75% | 0.6051 | 54,357 |
| Day 7 | Plant 2.1 | 99.58% | 0.8607 | 51,829 |
| Day 7 | Plant 4 | 99.78% | 0.8087 | 48,856 |
| Day 10 | Plant 12 | 99.66% | 0.6698 | 38,772 |
| Day 10 | Plant 2.1 | 99.50% | 0.7978 | 60,360 |
| Day 10 | Plant 4 | 99.71% | 0.8138 | 53,810 |
| Day 20 | Plant 11 | 99.63% | 0.8477 | 30,103 |
| Day 20 | Plant 2.2 | 99.61% | 0.6360 | 57,200 |
| Day 20 | Plant 4 | 99.58% | 0.9046 | 41,580 |

---

## 8. Annotation Processing and Validation

Three annotation files containing spatial pixel coordinates were analyzed.

Both row-column and X-Y coordinate interpretations were evaluated.

The row-column interpretation retained 100% of the annotated pixels within the generated vegetation masks across all three annotation files.

| Validation Metric | Result |
|---|---:|
| Total Annotated Pixels | 4,379 |
| Spectral Features | 204 |
| Metadata Features | 6 |
| Final Dataset Shape | 4,379 × 210 |
| Missing Spectral Values | 0 |
| Infinite Spectral Values | 0 |
| Duplicate Spatial Records | 0 |
| Annotation Retention | 100% |

Annotated spectral signatures were also visualized across the visible and near-infrared wavelength regions.

The row-column interpretation is supported by the validation results but remains subject to confirmation against the original dataset documentation.

---

## 9. Frontend Implementation

### 9.1 React Application Scaffolding

Developed the frontend application using React and Vite.

Established a modular architecture to support future agricultural analytics, interactive dashboards and machine learning integration.

### 9.2 Mapbox Integration

Integrated Mapbox GL JS and React Map GL to render an interactive geographical base map centered around Mysuru, Karnataka, India.

Implemented:

- Dark geographical base map.
- Map navigation controls.
- Zoom controls.
- Fullscreen controls.
- Map scale indicator.
- Environment-based access token configuration.

### 9.3 Deck.gl Integration

Integrated Deck.gl to support GPU-accelerated geospatial visualization.

Implemented the GeoJsonLayer for rendering geographical farm boundaries on the Mapbox base map.

### 9.4 Interactive Farm Visualization

Created three synthetic farm regions using GeoJSON for demonstrating geographical visualization.

Implemented:

- Farm boundary rendering.
- Transparent polygon fills.
- Dynamic hover highlighting.
- Interactive farm information tooltips.
- Farm identification and crop metadata.

### 9.5 Frontend Architecture

```text
React Application
        |
        v
FarmMap Component
        |
        +---- Mapbox GL JS
        |         |
        |         v
        |    Geographical Base Map
        |
        +---- Deck.gl
                  |
                  v
             GeoJsonLayer
                  |
                  v
         Farm Boundary Visualization
                  |
                  v
        Hover Highlighting and Tooltips
```

---

## 10. Repository Structure

```text
TerraSpectra-Hyperspectral-Crop-Disease-Forecasting/
|
|-- notebooks/
|   |-- TerraSpectra_Week1_Preprocessing.ipynb
|
|-- frontend/
|   |-- public/
|   |-- src/
|   |   |-- assets/
|   |   |-- data/
|   |   |   |-- farms.geojson
|   |   |-- layers/
|   |   |   |-- FarmBoundaryLayer.js
|   |   |-- maps/
|   |   |   |-- FarmMap.jsx
|   |   |-- App.jsx
|   |   |-- index.css
|   |   |-- main.jsx
|   |-- .gitignore
|   |-- package.json
|   |-- package-lock.json
|   |-- vite.config.js
|
|-- .gitignore
|-- README.md
|-- README_WEEK1.md
```

---

## 11. Running the Frontend

### Prerequisites

- Node.js
- npm
- Git
- Mapbox public access token

Navigate to the frontend directory:

```bash
cd frontend
```

Install project dependencies:

```bash
npm install
```

Create a local environment configuration file named `.env.local` and configure the Mapbox public access token using the environment variable referenced in the FarmMap component.

Start the development server:

```bash
npm run dev
```

Open the local development address displayed in the terminal.

To generate a production build:

```bash
npm run build
```

The local environment configuration file, installed dependencies and generated build artifacts are excluded from Git version control.

---

## 12. Quality Assurance

| Validation | Status |
|---|---|
| Hyperspectral Cube Dimensions | Passed |
| Spectral Band Count | Passed |
| Wavelength Consistency | Passed |
| Rasterio–Spectral Python Compatibility | Passed |
| GeoTIFF Numerical Integrity | Passed |
| PCA Consistency | Passed |
| Vegetation Mask Dimensions | Passed |
| Spectral Coordinate Mapping | Passed |
| Invalid Pixel Exclusion | Passed |
| Dataset Export | Passed |
| Mapbox Base Map Rendering | Passed |
| Deck.gl Farm Rendering | Passed |
| Hover Highlighting | Passed |
| Farm Information Tooltips | Passed |
| Frontend Production Bundling | Generated |

---

## 13. Current Limitations and Technical Debt

- The original hyperspectral dataset does not contain geographical coordinate reference information.
- The current farm boundaries are synthetic demonstration regions and are not verified agricultural boundaries.
- Hyperspectral observations have not yet been geographically linked to the frontend.
- Three observations were flagged for low PCA–NDVI agreement and require further segmentation review.
- PCA–NDVI agreement measures consistency between segmentation methods and does not represent independently validated segmentation accuracy.
- Reflectance values greater than 1.0 require further calibration investigation.
- Annotation semantics and crop disease labels require confirmation before supervised model training.
- Satellite imagery is temporarily deferred due to Mapbox HTTP 429 responses.
- Frontend JavaScript bundle optimization remains pending.
- Production deployment and final map navigation validation remain pending.

---

## 14. Future Development Roadmap

- Hyperspectral patch extraction.
- Spectral-spatial feature engineering.
- Disease label verification.
- Training and validation dataset preparation.
- Vision Transformer model development.
- Crop disease classification and risk prediction.
- Backend API development.
- Hyperspectral analytics dashboard.
- Interactive NDVI and vegetation visualization.
- Disease risk map layers.
- Model deployment and performance monitoring.

---

## 15. Week 1 Completion Summary

| Core Objective | Status |
|---|---|
| Hyperspectral Data Preparation | Completed |
| Rasterio Data Parsing | Completed |
| GeoTIFF Implementation | Completed |
| PCA on 200+ Spectral Bands | Completed |
| React Application Scaffolding | Completed |
| Mapbox Integration | Completed |
| Deck.gl Integration | Completed |
| Geographical Farm Layers | Completed |
| GitHub Version Control | Completed |

Week 1 successfully established the hyperspectral preprocessing foundation and interactive geospatial frontend required for subsequent development of TerraSpectra.

The implementation provides a reusable foundation for future spectral-spatial modeling, crop health analytics and AI-driven agricultural intelligence.

---

**TerraSpectra — Beyond the Visible Spectrum. 🌱🛰️**