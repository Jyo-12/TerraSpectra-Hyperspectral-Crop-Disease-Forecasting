// TerraSpectra AI — Multi-Model Prediction Service

const BASE_URL = import.meta.env.BASE_URL;

export const DEFAULT_OBSERVATION = "REFLECTANCE_2218";
export const DEFAULT_MODEL = "V1";

export const MODELS = {
  V1: {
    id: "V1",
    name: "Hybrid 3D-CNN",
    directory: "predictions",
  },
  V3: {
    id: "V3",
    name: "Hybrid CNN–ViT",
    directory: "predictions_v3",
  },
};

function getBasePath(model = DEFAULT_MODEL) {
  if (!MODELS[model]) {
    throw new Error(`Unsupported model: ${model}`);
  }

  return `${BASE_URL}${MODELS[model].directory}`;
}

// Reusable JSON loader

async function fetchJSON(path, signal) {
  const response = await fetch(path, { signal });

  if (!response.ok) {
    throw new Error(
      `Failed to load ${path}: ${response.status}`
    );
  }

  return response.json();
}

// Load acquisition timeline

export async function loadTimeline(
  model = DEFAULT_MODEL,
  signal
) {
  return fetchJSON(
    `${getBasePath(model)}/timeline.json`,
    signal
  );
}

// Load observation metadata

export async function loadPrediction(
  observationId,
  model = DEFAULT_MODEL,
  signal
) {
  return fetchJSON(
    `${getBasePath(model)}/${observationId}/prediction.json`,
    signal
  );
}

// Load pixel classification grid

export async function loadPredictionGrid(
  observationId,
  model = DEFAULT_MODEL,
  signal
) {
  return fetchJSON(
    `${getBasePath(model)}/${observationId}/prediction_grid.json`,
    signal
  );
}

// Generate prediction image URLs

export function getPredictionImages(
  observationId,
  model = DEFAULT_MODEL
) {
  const base = `${getBasePath(model)}/${observationId}`;

  return {
    rgb: `${base}/rgb.png`,
    vegetationMask: `${base}/vegetation_mask.png`,
    diseaseOverlay: `${base}/disease_overlay.png`,
    combinedPrediction: `${base}/combined_prediction.png`,
  };
}

// Load complete observation

export async function loadObservation(
  observationId,
  model = DEFAULT_MODEL,
  signal
) {
  const prediction = await loadPrediction(
    observationId,
    model,
    signal
  );

  return {
    ...prediction,
    modelId: model,
    modelName: MODELS[model].name,
    images: getPredictionImages(observationId, model),
  };
}

// Existing temporal chart

export function getTemporalChart(model = DEFAULT_MODEL) {
  return `${getBasePath(model)}/temporal_predictions.png`;
}

// Load comparative timeline

export async function loadComparativeTimeline(signal) {
  const [v1, v3] = await Promise.all([
    loadTimeline("V1", signal),
    loadTimeline("V3", signal),
  ]);

  return v1.observations.map((observation) => {
    const comparison = v3.observations.find(
      (item) =>
        item.observation_id === observation.observation_id
    );

    return {
      observationId: observation.observation_id,
      day: observation.acquisition_day,
      label: `Day ${observation.acquisition_day}`,

      v1Healthy: observation.healthy_percentage,
      v1Symptomatic: observation.symptomatic_percentage,

      v3Healthy: comparison?.healthy_percentage ?? null,
      v3Symptomatic:
        comparison?.symptomatic_percentage ?? null,
    };
  }).sort((a, b) => a.day - b.day);
}

// Validate grid structure

function validateGrid(grid, observationId) {
  if (
    grid.observation_id !== observationId ||
    grid.width !== 512 ||
    grid.height !== 512 ||
    grid.row_origin !== "Top" ||
    grid.column_origin !== "Left" ||
    grid.coordinate_system !== "Image pixel coordinates"
  ) {
    throw new Error("Unexpected prediction grid metadata.");
  }

  if (
    grid.class_mapping?.["0"] !== "Predicted Healthy" ||
    grid.class_mapping?.["1"] !==
      "Predicted Fire Blight Symptomatic"
  ) {
    throw new Error("Unexpected prediction class mapping.");
  }

  if (
    !Array.isArray(grid.classification_grid) ||
    grid.classification_grid.length !== grid.height ||
    !grid.classification_grid.every(
      (row) =>
        Array.isArray(row) && row.length === grid.width
    )
  ) {
    throw new Error("Invalid classification grid dimensions.");
  }
}

// Compare V1 and V3 pixel classifications

export async function loadModelComparison(
  observationId,
  signal
) {
  const [v1, v3] = await Promise.all([
    loadPredictionGrid(observationId, "V1", signal),
    loadPredictionGrid(observationId, "V3", signal),
  ]);

  validateGrid(v1, observationId);
  validateGrid(v3, observationId);

  const width = v1.width;
  const height = v1.height;

  let bothHealthy = 0;
  let bothSymptomatic = 0;
  let v1HealthyV3Symptomatic = 0;
  let v1SymptomaticV3Healthy = 0;
  let excludedPixels = 0;

  const disagreementGrid = [];

  for (let row = 0; row < height; row++) {
    const outputRow = [];

    for (let col = 0; col < width; col++) {
      const a = v1.classification_grid[row][col];
      const b = v3.classification_grid[row][col];

      let comparisonClass = -1;

      if (
        (a !== 0 && a !== 1) ||
        (b !== 0 && b !== 1)
      ) {
        excludedPixels++;
      } else if (a === 0 && b === 0) {
        bothHealthy++;
        comparisonClass = 0;
      } else if (a === 1 && b === 1) {
        bothSymptomatic++;
        comparisonClass = 1;
      } else if (a === 0 && b === 1) {
        v1HealthyV3Symptomatic++;
        comparisonClass = 2;
      } else if (a === 1 && b === 0) {
        v1SymptomaticV3Healthy++;
        comparisonClass = 3;
      }

      outputRow.push(comparisonClass);
    }

    disagreementGrid.push(outputRow);
  }

  const agreement = bothHealthy + bothSymptomatic;

  const disagreement =
    v1HealthyV3Symptomatic +
    v1SymptomaticV3Healthy;

  const classifiedPixels = agreement + disagreement;

  return {
    observationId,
    width,
    height,
    disagreementGrid,

    classMapping: {
      "-1": "Excluded pixel",
      "0": "Both predict healthy",
      "1": "Both predict symptomatic",
      "2": "V1 healthy — V3 symptomatic",
      "3": "V1 symptomatic — V3 healthy",
    },

    statistics: {
      bothHealthy,
      bothSymptomatic,
      v1HealthyV3Symptomatic,
      v1SymptomaticV3Healthy,
      agreement,
      disagreement,
      classifiedPixels,
      excludedPixels,

      agreementPercentage: classifiedPixels
        ? (agreement / classifiedPixels) * 100
        : null,

      disagreementPercentage: classifiedPixels
        ? (disagreement / classifiedPixels) * 100
        : null,
    },
  };
}
