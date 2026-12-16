import { useEffect, useRef, useState } from "react";

import {
  loadModelComparison,
  getPredictionImages,
} from "../services/predictionService";

import "./ModelComparison.css";

const COLORS = {
  "-1": [0, 0, 0, 0],
  "0": [34, 197, 94, 255],
  "1": [239, 68, 68, 255],
  "2": [249, 115, 22, 255],
  "3": [168, 85, 247, 255],
};

const LEGEND = [
  {
    color: "#22c55e",
    label: "Both predict healthy",
  },
  {
    color: "#ef4444",
    label: "Both predict symptomatic",
  },
  {
    color: "#f97316",
    label: "V1 healthy → V3 symptomatic",
  },
  {
    color: "#a855f7",
    label: "V1 symptomatic → V3 healthy",
  },
  {
    color: "#334155",
    label: "Excluded / unclassified",
  },
];

function formatPercentage(value) {
  return Number.isFinite(value)
    ? `${value.toFixed(2)}%`
    : "Unavailable";
}

export default function ModelComparison({
  observationId,
}) {
  const canvasRef = useRef(null);

  const [expanded, setExpanded] = useState(false);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [opacity, setOpacity] = useState(0.85);

  // Load both prediction grids only when needed.

  useEffect(() => {
    if (!expanded || !observationId) return;

    const controller = new AbortController();

    let active = true;

    async function fetchComparison() {
      setLoading(true);
      setError(null);
      setComparison(null);

      try {
        const result = await loadModelComparison(
          observationId,
          controller.signal
        );

        if (active) {
          setComparison(result);
        }
      } catch (err) {
        if (active && err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchComparison();

    return () => {
      active = false;
      controller.abort();
    };
  }, [observationId, expanded]);

  // Render the pixel-level disagreement grid.

  useEffect(() => {
    if (
      !expanded ||
      !comparison ||
      comparison.observationId !== observationId ||
      !canvasRef.current
    ) {
      return;
    }

    const canvas = canvasRef.current;

    canvas.width = comparison.width;
    canvas.height = comparison.height;

    const context = canvas.getContext("2d");

    if (!context) return;

    const imageData = context.createImageData(
      comparison.width,
      comparison.height
    );

    for (let row = 0; row < comparison.height; row++) {
      for (let col = 0; col < comparison.width; col++) {
        const pixelClass =
          comparison.disagreementGrid[row][col];

        const color =
          COLORS[String(pixelClass)] || COLORS["-1"];

        const index =
          (row * comparison.width + col) * 4;

        imageData.data[index] = color[0];
        imageData.data[index + 1] = color[1];
        imageData.data[index + 2] = color[2];
        imageData.data[index + 3] = color[3];
      }
    }

    context.putImageData(imageData, 0, 0);
  }, [comparison, expanded, observationId]);

  if (!observationId) return null;

  const currentComparison =
    comparison?.observationId === observationId
      ? comparison
      : null;

  const stats = currentComparison?.statistics;

  const v1Images = getPredictionImages(
    observationId,
    "V1"
  );

  const v3Images = getPredictionImages(
    observationId,
    "V3"
  );

  return (
    <section className="comparison-panel">
      <span className="comparison-eyebrow">
        MULTI-MODEL INTELLIGENCE
      </span>

      <h2>Model Comparison</h2>

      <p className="comparison-description">
        Compare pixel-level classifications from
        Hybrid 3D-CNN and Hybrid CNN–ViT.
      </p>

      <button
        type="button"
        className="comparison-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded
          ? "Hide Model Comparison"
          : "Explore Model Comparison"}
      </button>

      {expanded && (
        <>
          {loading && (
            <p className="comparison-message">
              Processing prediction grids...
            </p>
          )}

          {error && (
            <p className="comparison-error">
              {error}
            </p>
          )}

          {currentComparison && stats && !loading && (
            <>
              {/* Side-by-side predictions */}

              <h3>Spatial Predictions</h3>

              <div className="comparison-images">
                <div>
                  <img
                    src={v1Images.combinedPrediction}
                    alt="V1 disease prediction"
                  />
                  <span>V1 — Hybrid 3D-CNN</span>
                </div>

                <div>
                  <img
                    src={v3Images.combinedPrediction}
                    alt="V3 disease prediction"
                  />
                  <span>V3 — Hybrid CNN–ViT</span>
                </div>
              </div>

              {/* Agreement metrics */}

              <div className="comparison-metrics">
                <div className="agreement-card">
                  <strong>
                    {formatPercentage(
                      stats.agreementPercentage
                    )}
                  </strong>

                  <span>Model Agreement</span>
                </div>

                <div className="disagreement-card">
                  <strong>
                    {formatPercentage(
                      stats.disagreementPercentage
                    )}
                  </strong>

                  <span>Model Disagreement</span>
                </div>
              </div>

              {/* Disagreement visualization */}

              <h3>Pixel-Level Disagreement</h3>

              <div className="comparison-canvas-wrapper">
                <img
                  src={v1Images.rgb}
                  alt="Original hyperspectral RGB image"
                />

                <canvas
                  ref={canvasRef}
                  style={{ opacity }}
                  aria-label="Pixel-level model disagreement"
                />
              </div>

              <div className="comparison-opacity">
                <label htmlFor="comparison-opacity">
                  Overlay opacity:{" "}
                  {Math.round(opacity * 100)}%
                </label>

                <input
                  id="comparison-opacity"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={opacity}
                  onChange={(event) =>
                    setOpacity(Number(event.target.value))
                  }
                />
              </div>

              {/* Colour legend */}

              <div className="comparison-legend">
                {LEGEND.map((item) => (
                  <div key={item.label}>
                    <i
                      style={{
                        backgroundColor: item.color,
                      }}
                    />

                    <span>{item.label}</span>
                  </div>
                ))}
              </div>

              {/* Detailed statistics */}

              <h3>Pixel Comparison Statistics</h3>

              <div className="comparison-statistics">
                {[
                  [
                    "Commonly classified",
                    stats.classifiedPixels,
                  ],
                  [
                    "Both healthy",
                    stats.bothHealthy,
                  ],
                  [
                    "Both symptomatic",
                    stats.bothSymptomatic,
                  ],
                  [
                    "V1 healthy / V3 symptomatic",
                    stats.v1HealthyV3Symptomatic,
                  ],
                  [
                    "V1 symptomatic / V3 healthy",
                    stats.v1SymptomaticV3Healthy,
                  ],
                  [
                    "Excluded pixels",
                    stats.excludedPixels,
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>

                    <strong>
                      {value.toLocaleString()}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="comparison-disclaimer">
                Model disagreement indicates differences
                in classification decisions, not confirmed
                diagnostic errors. Full-image ground truth
                is unavailable. These predictions are not
                geographically linked to the selected orchard.
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}