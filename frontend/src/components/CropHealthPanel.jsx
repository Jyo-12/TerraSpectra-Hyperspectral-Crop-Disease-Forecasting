import { useState } from "react";
import "./CropHealthPanel.css";

const IMAGE_OPTIONS = [
  { id: "combinedPrediction", label: "Disease Heatmap" },
  { id: "rgb", label: "Original RGB" },
  { id: "vegetationMask", label: "Vegetation Mask" },
  { id: "diseaseOverlay", label: "Disease Overlay" },
];

function formatPercentage(value) {
  return Number.isFinite(value)
    ? `${value.toFixed(2)}%`
    : "Unavailable";
}

function formatMetric(value) {
  return Number.isFinite(value)
    ? `${(value * 100).toFixed(2)}%`
    : "Unavailable";
}

function formatNumber(value) {
  return Number.isFinite(value)
    ? value.toLocaleString()
    : "Unavailable";
}

export default function CropHealthPanel({ prediction }) {
  const [selectedImage, setSelectedImage] =
    useState("combinedPrediction");

  if (!prediction) return null;

  const { statistics, observation, model, images } =
    prediction;

  const healthy = statistics.healthy_percentage;
  const symptomatic = statistics.symptomatic_percentage;

  const metrics = [
    ["Test Accuracy", model.test_accuracy],
    ["Precision", model.test_precision],
    ["Disease Recall", model.test_recall],
    ["F1 Score", model.test_f1_score],
  ];

  return (
    <section className="health-panel">

      <div className="health-panel-header">
        <span className="section-eyebrow">
          AI SPATIAL ANALYSIS
        </span>

        <h2>Crop Health Overview</h2>

        <p>
          Apple · Fire Blight · Day{" "}
          {observation.acquisition_day}
        </p>
      </div>

      <div className="health-badge">
        {prediction.modelId || "V1"} ·{" "}
        {prediction.modelName || model.name}
      </div>

      {/* Hyperspectral image viewer */}

      <div className="spectral-viewer">

        <h3>Hyperspectral Visualization</h3>

        <select
          className="health-select"
          value={selectedImage}
          onChange={(event) =>
            setSelectedImage(event.target.value)
          }
        >
          {IMAGE_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>

        {images?.[selectedImage] && (
          <img
            key={images[selectedImage]}
            className="spectral-image"
            src={images[selectedImage]}
            alt={
              IMAGE_OPTIONS.find(
                (option) => option.id === selectedImage
              )?.label
            }
          />
        )}

        <p className="image-caption">
          {observation.id} ·{" "}
          {observation.image_width} ×{" "}
          {observation.image_height} pixels
        </p>

        {["combinedPrediction", "diseaseOverlay"].includes(
          selectedImage
        ) && (
          <div className="spectral-legend">
            <span>
              <i className="legend-dot healthy-dot" />
              Predicted healthy
            </span>

            <span>
              <i className="legend-dot symptomatic-dot" />
              Predicted symptomatic
            </span>
          </div>
        )}

      </div>

      {/* Health statistics */}

      <div className="health-card healthy-card">
        <span>Predicted Healthy</span>

        <strong>
          {formatPercentage(healthy)}
        </strong>

        <small>
          {formatNumber(statistics.healthy_pixels)} pixels
        </small>
      </div>

      <div className="health-card symptomatic-card">
        <span>Predicted Symptomatic</span>

        <strong>
          {formatPercentage(symptomatic)}
        </strong>

        <small>
          {formatNumber(statistics.symptomatic_pixels)}
          {" "}pixels
        </small>
      </div>

      <div className="health-distribution">
        <div
          className="healthy-bar"
          style={{ width: `${healthy}%` }}
        />

        <div
          className="symptomatic-bar"
          style={{ width: `${symptomatic}%` }}
        />
      </div>

      {/* Spatial statistics */}

      <div className="health-statistics">

        {[
          [
            "Vegetation Pixels",
            formatNumber(statistics.vegetation_pixels),
          ],
          [
            "Classified Pixels",
            formatNumber(statistics.classified_pixels),
          ],
          [
            "Unclassified Pixels",
            formatNumber(statistics.unclassified_pixels),
          ],
          [
            "Inference Coverage",
            formatPercentage(
              statistics.inference_coverage_percentage
            ),
          ],
          [
            "Spectral Bands",
            observation.spectral_bands,
          ],
          [
            "Spatial Resolution",
            `${observation.image_width} × ${observation.image_height} px`,
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}

      </div>

      {/* Model performance */}

      <div className="model-performance">

        <h3>Experimental Model Performance</h3>

        <div className="model-metrics">

          {metrics.map(([label, value]) => (
            <div key={label}>
              <strong>{formatMetric(value)}</strong>
              <span>{label}</span>
            </div>
          ))}

          <div>
            <strong>
              {Number.isFinite(model.test_roc_auc)
                ? model.test_roc_auc.toFixed(4)
                : "Unavailable"}
            </strong>

            <span>ROC-AUC</span>
          </div>

          <div>
            <strong>
              {Number.isFinite(model.decision_threshold)
                ? model.decision_threshold.toFixed(6)
                : "Unavailable"}
            </strong>

            <span>Decision Threshold</span>
          </div>

        </div>

        <p className="evaluation-scope">
          Evaluation: {model.evaluation_scope}
        </p>

      </div>

      <div className="prediction-disclaimer">
        Experimental predictions from known biological
        plants. Model scores are not calibrated disease
        probabilities. These images are not geographically
        linked to the selected orchard region and do not
        represent verified disease severity.
      </div>

    </section>
  );
}