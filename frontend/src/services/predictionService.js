// TerraSpectra AI - Prediction Data Service

const BASE_PATH = `${import.meta.env.BASE_URL}predictions`;

export const DEFAULT_OBSERVATION = "REFLECTANCE_2218";


// Reusable JSON loader

async function fetchJSON(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(
      `Failed to load ${path}: ${response.status}`
    );
  }

  return response.json();
}


// Load acquisition timeline

export async function loadTimeline() {
  return fetchJSON(`${BASE_PATH}/timeline.json`);
}


// Load observation metadata and statistics

export async function loadPrediction(observationId) {
  return fetchJSON(
    `${BASE_PATH}/${observationId}/prediction.json`
  );
}


// Load pixel-level classification grid

export async function loadPredictionGrid(observationId) {
  return fetchJSON(
    `${BASE_PATH}/${observationId}/prediction_grid.json`
  );
}


// Generate image URLs

export function getPredictionImages(observationId) {
  const base = `${BASE_PATH}/${observationId}`;

  return {
    rgb: `${base}/rgb.png`,

    vegetationMask: `${base}/vegetation_mask.png`,

    diseaseOverlay: `${base}/disease_overlay.png`,

    combinedPrediction: `${base}/combined_prediction.png`,
  };
}


// Load observation data

export async function loadObservation(observationId) {
  const prediction = await loadPrediction(observationId);

  return {
    ...prediction,

    images: getPredictionImages(observationId),
  };
}


// Temporal comparison chart

export function getTemporalChart() {
  return `${BASE_PATH}/temporal_predictions.png`;
}