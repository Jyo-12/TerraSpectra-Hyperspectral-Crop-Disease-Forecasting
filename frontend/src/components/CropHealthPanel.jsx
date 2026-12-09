import "./CropHealthPanel.css";

export default function CropHealthPanel({ prediction }) {
  if (!prediction) {
    return null;
  }

  const { statistics, observation, model } = prediction;

  const healthy = statistics.healthy_percentage;
  const symptomatic = statistics.symptomatic_percentage;

  return (
    <section className="health-panel">

      <div className="health-panel-header">
        <span className="section-eyebrow">
          AI SPATIAL ANALYSIS
        </span>

        <h2>Crop Health Overview</h2>

        <p>
          Apple · Fire Blight · Day {observation.acquisition_day}
        </p>
      </div>

      <div className="health-badge">
        Hybrid 3D-CNN Analysis
      </div>

      {/* Healthy vegetation */}

      <div className="health-card healthy-card">

        <span>Predicted Healthy</span>

        <strong>{healthy.toFixed(2)}%</strong>

        <small>
          {statistics.healthy_pixels.toLocaleString()} pixels
        </small>

      </div>

      {/* Symptomatic vegetation */}

      <div className="health-card symptomatic-card">

        <span>Predicted Symptomatic</span>

        <strong>{symptomatic.toFixed(2)}%</strong>

        <small>
          {statistics.symptomatic_pixels.toLocaleString()} pixels
        </small>

      </div>

      {/* Distribution bar */}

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

        <div>
          <span>Vegetation Pixels</span>
          <strong>
            {statistics.vegetation_pixels.toLocaleString()}
          </strong>
        </div>

        <div>
          <span>Classified Pixels</span>
          <strong>
            {statistics.classified_pixels.toLocaleString()}
          </strong>
        </div>

        <div>
          <span>Unclassified Pixels</span>
          <strong>
            {statistics.unclassified_pixels.toLocaleString()}
          </strong>
        </div>

        <div>
          <span>Inference Coverage</span>
          <strong>
            {statistics.inference_coverage_percentage.toFixed(2)}%
          </strong>
        </div>

        <div>
          <span>Spectral Bands</span>
          <strong>{observation.spectral_bands}</strong>
        </div>

        <div>
          <span>Spatial Resolution</span>
          <strong>
            {observation.image_width} × {observation.image_height} px
          </strong>
        </div>

      </div>

      {/* Model information */}

      <div className="model-performance">

        <h3>Model Performance</h3>

        <div className="model-metrics">

          <div>
            <strong>
              {(model.test_accuracy * 100).toFixed(2)}%
            </strong>
            <span>Test Accuracy</span>
          </div>

          <div>
            <strong>
              {(model.test_recall * 100).toFixed(2)}%
            </strong>
            <span>Disease Recall</span>
          </div>

          <div>
            <strong>
              {(model.test_f1_score * 100).toFixed(2)}%
            </strong>
            <span>F1 Score</span>
          </div>

          <div>
            <strong>
              {model.test_roc_auc.toFixed(4)}
            </strong>
            <span>ROC-AUC</span>
          </div>

        </div>

        <p className="evaluation-scope">
          Evaluation: {model.evaluation_scope}
        </p>

      </div>

      <div className="prediction-disclaimer">
        Plant-level model predictions, not verified orchard
        disease severity measurements. These observations
        are not geographically linked to the selected region.
      </div>

    </section>
  );
}