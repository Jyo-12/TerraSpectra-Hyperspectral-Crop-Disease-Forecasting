import HistoricalTimeline from "../components/HistoricalTimeline";
import "../components/HistoricalTimeline.css";
import LiveWorkspace from "../components/LiveWorkspace";
import BackendStatus from "../components/BackendStatus";
import SpectralAnalytics from "../components/SpectralAnalytics";
import OrchardAnalytics from "../components/OrchardAnalytics";
import { calculateRegionalAnalytics } from "../services/analyticsService";
import { GeoJsonLayer, BitmapLayer } from "@deck.gl/layers";
import { WebMercatorViewport } from "@deck.gl/core";
import { loadSatelliteData, hasSatelliteData } from "../services/satelliteService";

const ANOMALY_COLORS = {normal: [34,197,94], mild: [234,179,8], moderate: [249,115,22], high: [239,68,68], insufficient_data: [156,163,175]};
const ANOMALY_LABELS = {normal: "Normal (screening)", mild: "Mild anomaly", moderate: "Moderate anomaly", high: "High anomaly", insufficient_data: "Insufficient data"};
const anomalyColor = p => ANOMALY_COLORS[p?.stress_class] || ANOMALY_COLORS.insufficient_data;

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import DeckGL from "@deck.gl/react";

import Map, {
  NavigationControl,
  ScaleControl,
  FullscreenControl,
} from "react-map-gl/mapbox";

import "mapbox-gl/dist/mapbox-gl.css";

import createFarmBoundaryLayer
  from "../layers/FarmBoundaryLayer";

import CropHealthPanel
  from "../components/CropHealthPanel";

import VisualizationWorkspace from "../components/VisualizationWorkspace";
import RegionalKPI from "../components/RegionalKPI";
import "../components/VisualizationWorkspace.css";

import {
  APPLE_REGIONS,
  DEFAULT_COUNTRY,
  DEFAULT_REGION,
} from "../data/appleRegions";

import {
  DEFAULT_OBSERVATION,
  DEFAULT_MODEL,
  MODELS,
  loadObservation,
} from "../services/predictionService";

import {
  loadOrchards,
  getOrchardStatistics,
} from "../services/orchardService";


// ======================================================
// CONFIGURATION
// ======================================================

const MAPBOX_TOKEN =
  import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

const EMPTY_GEOJSON = {
  type: "FeatureCollection",
  features: [],
};

const OBSERVATIONS = [
  {
    id: "REFLECTANCE_2047",
    label: "Day 7",
  },
  {
    id: "REFLECTANCE_2089",
    label: "Day 10",
  },
  {
    id: "REFLECTANCE_2218",
    label: "Day 20",
  },
];

const MAP_STYLES = {
  dark: "mapbox://styles/mapbox/dark-v11",
  satellite: "mapbox://styles/mapbox/satellite-streets-v12",
};

function createViewState(region) {
  return {
    longitude: region.longitude,
    latitude: region.latitude,
    zoom: region.zoom,
    pitch: 0,
    bearing: 0,
  };
}

function formatNumber(value, decimals = 0) {
  return Number(value || 0).toLocaleString(
    "en-US",
    {
      maximumFractionDigits: decimals,
    }
  );
}


// ======================================================
// MAIN COMPONENT
// ======================================================

export default function FarmMap() {

  const [satelliteData, setSatelliteData] = useState(null);
  const [satelliteLoading, setSatelliteLoading] = useState(false);
  const [satelliteError, setSatelliteError] = useState(null);
  const [showStress, setShowStress] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.85);
  const [satelliteRetry, setSatelliteRetry] = useState(0);

  const [selectedCountry, setSelectedCountry] =
    useState(DEFAULT_COUNTRY);

  const [selectedRegion, setSelectedRegion] =
    useState(DEFAULT_REGION);

  const [viewState, setViewState] =
    useState(createViewState(DEFAULT_REGION));

  const [mapStyle, setMapStyle] =
    useState("dark");

  const [showBoundaries, setShowBoundaries] =
    useState(true);

  const [showUnspecified, setShowUnspecified] =
    useState(true);

  const [selectedOrchard, setSelectedOrchard] =
    useState(null);

  const [orchardData, setOrchardData] =
    useState(EMPTY_GEOJSON);

  const [orchardLoading, setOrchardLoading] =
    useState(true);

  const [orchardError, setOrchardError] =
    useState(null);

  const [retryCount, setRetryCount] =
    useState(0);

  const [visualizationMode, setVisualizationMode] = useState("geographic");
  const [comparisonStats, setComparisonStats] = useState(null);
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);

  const [selectedObservation, setSelectedObservation] =
    useState(
      typeof DEFAULT_OBSERVATION === "string"
        ? DEFAULT_OBSERVATION
        : "REFLECTANCE_2218"
    );

  const [prediction, setPrediction] =
    useState(null);

  const [predictionLoading, setPredictionLoading] =
    useState(true);

  const [predictionError, setPredictionError] =
    useState(null);


// ======================================================
// LOAD LOCAL ORCHARD DATA
// ======================================================

  useEffect(() => {

    const controller = new AbortController();

    let active = true;

    async function fetchOrchards() {

      setOrchardLoading(true);
      setOrchardError(null);
      setOrchardData(EMPTY_GEOJSON);
      setSelectedOrchard(null);

      try {

        const data = await loadOrchards(
          selectedRegion,
          controller.signal
        );

        if (active) {
          setOrchardData(data);
        }

      } catch (error) {

        if (
          active &&
          error.name !== "AbortError"
        ) {
          setOrchardError(error.message);
        }

      } finally {

        if (active) {
          setOrchardLoading(false);
        }

      }
    }

    fetchOrchards();

    return () => {
      active = false;
      controller.abort();
    };

  }, [selectedRegion, retryCount]);


// ======================================================
// LOAD SELECTED MODEL PREDICTIONS
// ======================================================

  useEffect(() => {

    const controller = new AbortController();
    let active = true;

    async function fetchPrediction() {

      setPredictionLoading(true);
      setPredictionError(null);
      setPrediction(null);

      try {

        const data = await loadObservation(
          selectedObservation,
          selectedModel,
          controller.signal
        );

        if (active) {
          setPrediction(data);
        }

      } catch (error) {

        if (active) {
          setPredictionError(error.message);
        }

      } finally {

        if (active) {
          setPredictionLoading(false);
        }

      }
    }

    fetchPrediction();

    return () => {
      active = false;
      controller.abort();
    };

  }, [selectedObservation, selectedModel]);


// ======================================================
// ORCHARD STATISTICS
// ======================================================

  const orchardStatistics = useMemo(
    () => getOrchardStatistics(orchardData),
    [orchardData]
  );


// ======================================================
// FILTER ORCHARD POLYGONS
// ======================================================

  const visibleOrchards = useMemo(() => {

    if (showUnspecified) {
      return orchardData;
    }

    return {
      type: "FeatureCollection",

      features: orchardData.features.filter(
        (feature) =>
          feature.properties.orchard_category === "apple"
      ),
    };

  }, [orchardData, showUnspecified]);


// ======================================================
// DECK.GL LAYERS
// ======================================================

  const satelliteAvailable = hasSatelliteData(selectedRegion.id);
  const currentSatellite = satelliteData?.summary?.region_id === selectedRegion.id ? satelliteData : null;
  const stressActive = Boolean(currentSatellite && showStress);
  const regionalResult = useMemo(() => { try { return {data: calculateRegionalAnalytics(currentSatellite)}; } catch(e) { return {error:e.message}; } }, [currentSatellite]);
  const regionalStatus = regionalResult.error || (satelliteLoading ? "Loading satellite data" : satelliteError ? "Satellite data unavailable" : "Not assessed");


  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setSatelliteData(null);
    setSatelliteError(null);
    setSatelliteLoading(satelliteAvailable);
    if (satelliteAvailable) {
      loadSatelliteData(selectedRegion.id, controller.signal)
        .then(data => { if (active) setSatelliteData(data); })
        .catch(error => { if (active && error.name !== "AbortError") setSatelliteError(error.message); })
        .finally(() => { if (active) setSatelliteLoading(false); });
    }
    return () => { active = false; controller.abort(); };
  }, [selectedRegion.id, satelliteAvailable, satelliteRetry]);

  const layers = useMemo(() => {
    const inventory = stressActive ? {
      ...visibleOrchards,
      features: visibleOrchards.features.filter(f => f.properties.orchard_category !== "apple")
    } : visibleOrchards;
    const result = [createFarmBoundaryLayer(inventory, showBoundaries, selectedOrchard?.farm_id, setSelectedOrchard)];
    if (stressActive) result.push(new GeoJsonLayer({
      id: "satellite-orchard-stress-layer", data: currentSatellite.geojson,
      pickable: true, filled: true, stroked: true,
      getFillColor: f => [...anomalyColor(f.properties), 185],
      getLineColor: f => [...anomalyColor(f.properties), 255],
      getLineWidth: 1, lineWidthUnits: "pixels", lineWidthMinPixels: 1,
      autoHighlight: true, highlightColor: [255,255,255,160],
      onClick: ({object}) => { if (object) setSelectedOrchard(object.properties); }
    }));
    if (currentSatellite && showHeatmap) result.push(new BitmapLayer({
      id: "satellite-pixel-heatmap", image: currentSatellite.heatmapUrl,
      bounds: currentSatellite.heatmapBounds, _imageCoordinateSystem: 1,
      opacity: heatmapOpacity, pickable: false
    }));
    return result;
  }, [visibleOrchards, showBoundaries, selectedOrchard, stressActive, currentSatellite, showHeatmap, heatmapOpacity]);

  function zoomToHeatmap() {
    if (!currentSatellite) return;
    const [west,south,east,north] = currentSatellite.heatmapBounds;
    const viewport = new WebMercatorViewport({width: Math.max(300, window.innerWidth - 720), height: Math.max(300, window.innerHeight - 100)});
    const fitted = viewport.fitBounds([[west,south],[east,north]], {padding: 30});
    setShowHeatmap(true);
    setViewState({longitude: fitted.longitude, latitude: fitted.latitude, zoom: fitted.zoom, pitch: 0, bearing: 0});
  }


// ======================================================
// GEOGRAPHIC SELECTION
// ======================================================

  function handleCountryChange(event) {

    const country = APPLE_REGIONS.find(
      (item) => item.id === event.target.value
    );

    if (!country) return;

    const region = country.regions[0];

    setSelectedCountry(country);
    setSelectedRegion(region);
    setSelectedOrchard(null);
    setViewState(createViewState(region));
  }

  function handleRegionChange(event) {

    const region = selectedCountry.regions.find(
      (item) => item.id === event.target.value
    );

    if (!region) return;

    setSelectedRegion(region);
    setSelectedOrchard(null);
    setViewState(createViewState(region));
  }


// ======================================================
// TOKEN VALIDATION
// ======================================================

  if (!MAPBOX_TOKEN) {
    return (
      <div style={{ padding: "30px" }}>
        Mapbox access token is missing.
      </div>
    );
  }


// ======================================================
// RENDER
// ======================================================

  return (

    <div className="ts-dashboard">
      <header className="ts-modebar">
        <strong>TerraSpectra AI</strong>
        <nav aria-label="Visualization mode">
          {[["geographic", "Geographic Intelligence"], ["hyperspectral", "Hyperspectral Intelligence"], ["comparison", "Model Comparison"], ["live", "Live Inference"]].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={visualizationMode === id} onClick={() => setVisualizationMode(id)}>{label}</button>
          ))}
        </nav>
        <BackendStatus />
      </header>
      <RegionalKPI inventory={orchardStatistics} analytics={regionalResult.data} inventoryPending={orchardLoading || !!orchardError} status={regionalStatus} region={selectedRegion.name || selectedRegion.id} />
      <main className="ts-center">
      <div className="ts-map" style={{visibility: visualizationMode === "geographic" ? "visible" : "hidden"}} aria-hidden={visualizationMode !== "geographic"}>

      {/* MAP */}

      <DeckGL

        viewState={viewState}

        onViewStateChange={({ viewState: nextView }) =>
          setViewState(nextView)
        }

        controller={true}

        layers={layers}

        getTooltip={({ object }) => {

          if (!object?.properties) {
            return null;
          }

          const p = object.properties;

          return {
            text:
              `${p.name}\n` +
              `Orchard ID: ${p.farm_id}\n` +
              `Crop: ${p.crop}\n` +
              `Area: ${formatNumber(p.area_hectares, 2)} ha\n` +
              `Source: OpenStreetMap\n` +
              `Disease: Not assessed\n` +
              `Chemical stress: Undetermined` + (p.stress_class ? `\nSatellite: ${ANOMALY_LABELS[p.stress_class]}\nPeriod: ${p.satellite_period}\nAnomaly pixels: ${p.anomaly_fraction == null ? "Unavailable" : (p.anomaly_fraction * 100).toFixed(1) + "%"}` : ""),

            style: {
              backgroundColor: "#0f172a",
              color: "#ffffff",
              fontSize: "13px",
              padding: "12px",
              borderRadius: "8px",
              border: "1px solid #334155",
            },
          };

        }}

      >

        <Map

          mapboxAccessToken={MAPBOX_TOKEN}

          mapStyle={MAP_STYLES[mapStyle]}

        >

          <NavigationControl position="top-right" />

          <FullscreenControl position="top-right" />

          <ScaleControl position="bottom-left" />

        </Map>

      </DeckGL>
      </div>
      {visualizationMode === "live" && <LiveWorkspace />}
      {visualizationMode !== "geographic" && visualizationMode !== "live" && (
        <VisualizationWorkspace mode={visualizationMode} observationId={selectedObservation}
          model={selectedModel} onComparison={setComparisonStats} timeline={<HistoricalTimeline observations={OBSERVATIONS} observationId={selectedObservation} onChange={setSelectedObservation} />} />
      )}
      </main>


      {/* LEFT GEOGRAPHIC PANEL */}

      <div className="ts-left" style={controlPanelStyle}>

        <h2 style={titleStyle}>
          TerraSpectra AI
        </h2>

        <p style={subtitleStyle}>
          Hyperspectral Agricultural Intelligence
        </p>

        <div style={badgeStyle}>
          Global Orchard Intelligence
        </div>


        {/* COUNTRY */}

        <label style={labelStyle}>
          Country
        </label>

        <select

          value={selectedCountry.id}

          onChange={handleCountryChange}

          style={selectStyle}

        >

          {APPLE_REGIONS.map((country) => (

            <option
              key={country.id}
              value={country.id}
            >
              {country.flag} {country.country}
            </option>

          ))}

        </select>


        {/* REGION */}

        <label style={labelStyle}>
          Apple-Growing Region
        </label>

        <select

          value={selectedRegion.id}

          onChange={handleRegionChange}

          style={selectStyle}

        >

          {selectedCountry.regions.map((region) => (

            <option
              key={region.id}
              value={region.id}
            >
              {region.name} — {region.state}
            </option>

          ))}

        </select>


        {/* SELECTED REGION */}

        <div style={cardStyle}>

          <strong style={greenText}>
            Selected Region
          </strong>

          <div>{selectedRegion.name}</div>
          <div>{selectedRegion.state}</div>
          <div>{selectedCountry.country}</div>
          <div>Target Crop: Apple</div>

        </div>


        {/* GEOGRAPHIC INVENTORY */}

        <div style={cardStyle}>

          <strong style={greenText}>
            Geographic Orchard Inventory
          </strong>

          {orchardLoading ? (

            <p style={mutedTextStyle}>
              Loading local orchard database...
            </p>

          ) : orchardError ? (

            <>

              <p style={{ color: "#f87171" }}>
                Orchard data unavailable.
              </p>

              <small>{orchardError}</small>

              <button

                style={buttonStyle}

                onClick={() =>
                  setRetryCount((count) => count + 1)
                }

              >
                Retry
              </button>

            </>

          ) : (

            <>

              <StatRow
                label="Mapped Orchards"
                value={formatNumber(orchardStatistics.total)}
              />

              <StatRow
                label="Apple-tagged"
                value={formatNumber(orchardStatistics.apple)}
                color="#4ade80"
              />

              <StatRow
                label="Crop Unspecified"
                value={formatNumber(orchardStatistics.unspecified)}
                color="#60a5fa"
              />

              <StatRow
                label="Mapped Area"
                value={`${formatNumber(
                  orchardStatistics.mappedArea,
                  2
                )} ha`}
              />

              <StatRow
                label="Apple-tagged Area"
                value={`${formatNumber(
                  orchardStatistics.appleArea,
                  2
                )} ha`}
                color="#4ade80"
              />

              <p style={mutedTextStyle}>
                Source: Local OpenStreetMap inventory
              </p>

              {orchardStatistics.total === 0 && (
                <p style={mutedTextStyle}>
                  No eligible mapped orchard polygons
                  are available in this dataset.
                </p>
              )}

            </>

          )}

        </div>


        {/* SELECTED ORCHARD */}

        {selectedOrchard && (

          <div style={selectedCardStyle}>

            <strong style={{ color: "#facc15" }}>
              Selected Orchard
            </strong>

            <StatRow
              label="ID"
              value={selectedOrchard.farm_id}
            />

            <StatRow
              label="Crop"
              value={selectedOrchard.crop}
            />

            <StatRow
              label="Area"
              value={`${formatNumber(
                selectedOrchard.area_hectares,
                2
              )} ha`}
            />

            <StatRow
              label="Disease"
              value="Not assessed"
            />

            {selectedOrchard.stress_class && <>
              <StatRow label="Satellite screening" value={ANOMALY_LABELS[selectedOrchard.stress_class]} />
              <StatRow label="Anomaly fraction" value={selectedOrchard.anomaly_fraction == null ? "Unavailable" : `${(selectedOrchard.anomaly_fraction*100).toFixed(1)}%`} />
            </>}
            <StatRow
              label="Chemical Stress"
              value="Not assessed"
            />

            <button

              style={buttonStyle}

              onClick={() =>
                setSelectedOrchard(null)
              }

            >
              Clear Selection
            </button>

          </div>

        )}


        <OrchardAnalytics analytics={regionalResult.data} status={regionalStatus} />
        <div style={cardStyle}>
          <strong style={greenText}>Satellite Vegetation Screening</strong>
          {!satelliteAvailable ? <p style={mutedTextStyle}>No satellite analysis exported for this region. Select Italy — South Tyrol.</p> : satelliteLoading ? <p>Loading satellite analysis...</p> : satelliteError ? <><p style={{color:"#f87171"}}>{satelliteError}</p><button style={buttonStyle} onClick={() => setSatelliteRetry(n => n+1)}>Retry</button></> : currentSatellite && <>
            <StatRow label="Period" value={currentSatellite.summary.period} />
            <StatRow label="Assessed polygons" value={formatNumber(currentSatellite.summary.orchards_assessed)} />
            {Object.entries(ANOMALY_LABELS).map(([key,label]) => <StatRow key={key} label={label} value={formatNumber(currentSatellite.summary.class_counts[key])} color={`rgb(${ANOMALY_COLORS[key].join(",")})`} />)}
            <label style={checkboxStyle}><input type="checkbox" checked={showStress} onChange={e => {setShowStress(e.target.checked); setSelectedOrchard(null);}} /> Show satellite stress polygons</label>
            <label style={checkboxStyle}><input type="checkbox" checked={showHeatmap} onChange={e => setShowHeatmap(e.target.checked)} /> Show pilot pixel heatmap</label>
            <label style={labelStyle}>Heatmap opacity: {Math.round(heatmapOpacity*100)}%</label>
            <input style={{width:"100%"}} type="range" min="0" max="1" step="0.05" value={heatmapOpacity} onChange={e => setHeatmapOpacity(Number(e.target.value))} />
            <button style={buttonStyle} onClick={zoomToHeatmap}>Zoom to Satellite Heatmap</button>
            <p style={mutedTextStyle}>Sentinel-2 · 20 m analysis · baseline 2023–2025. Pixel heatmap covers pilot area only. Chemical stress undetermined.</p>
          </>}
        </div>

        {/* MAP CONTROLS */}

        <div style={sectionStyle}>

          <h3 style={sectionTitleStyle}>
            Map Controls
          </h3>

          <label style={labelStyle}>
            Basemap
          </label>

          <select

            value={mapStyle}

            onChange={(event) =>
              setMapStyle(event.target.value)
            }

            style={selectStyle}

          >

            <option value="dark">
              Dark Intelligence Map
            </option>

            <option value="satellite">
              Satellite Imagery
            </option>

          </select>

          <label style={checkboxStyle}>

            <input

              type="checkbox"

              checked={showBoundaries}

              onChange={(event) => {
                setShowBoundaries(event.target.checked);
                if (!event.target.checked) {
                  setSelectedOrchard(null);
                }
              }}

            />

            Show Mapped Orchards

          </label>

          <label style={checkboxStyle}>

            <input

              type="checkbox"

              checked={showUnspecified}

              onChange={(event) => {
                setShowUnspecified(event.target.checked);
                setSelectedOrchard(null);
              }}

            />

            Include Unspecified Crops

          </label>

        </div>


        {/* LEGEND */}

        <div style={sectionStyle}>

          <h3 style={sectionTitleStyle}>
            Geographic Legend
          </h3>

          {stressActive ? Object.entries(ANOMALY_LABELS).map(([key,label]) => <LegendItem key={key} color={`rgb(${ANOMALY_COLORS[key].join(",")})`} label={label} />) : <LegendItem color="#22c55e" label="Apple-tagged Orchard" />}

          <LegendItem
            color="#3b82f6"
            label="Unspecified Orchard"
          />

          <LegendItem
            color="#facc15"
            label="Selected Orchard"
          />

        </div>


        {/* SCIENTIFIC DISCLAIMER */}

        <div style={disclaimerStyle}>

          Orchard boundaries represent mapped
          geographic features, not verified disease
          or chemical stress locations.

          Crop tagging and geographic coverage
          may be incomplete.

        </div>

        <p style={mutedTextStyle}>

          Â©{" "}

          <a

            href="https://www.openstreetmap.org/copyright"

            target="_blank"

            rel="noreferrer"

            style={greenText}

          >
            OpenStreetMap contributors
          </a>

        </p>

      </div>


      {/* RIGHT AI PANEL */}

      <div className="ts-right" style={predictionPanelStyle}>
        <SpectralAnalytics satellite={currentSatellite} status={regionalStatus} />

        <div style={experimentCardStyle}>

          <strong style={greenText}>
            EXPERIMENTAL AI ANALYSIS
          </strong>

          <p style={mutedTextStyle}>

            Apple Fire Blight hyperspectral dataset.
            Independent of the selected geographic region.

          </p>

          <label htmlFor="prediction-model" style={labelStyle}>
            AI Model
          </label>
          <select
            id="prediction-model"
            value={selectedModel}
            onChange={(event) => setSelectedModel(event.target.value)}
            style={selectStyle}
          >
            {Object.values(MODELS).map((model) => (
              <option key={model.id} value={model.id}>
                {model.id} — {model.name}
              </option>
            ))}
          </select>

          <label style={labelStyle}>
            Acquisition Day
          </label>

          <select

            value={selectedObservation}

            onChange={(event) =>
              setSelectedObservation(event.target.value)
            }

            style={{
              ...selectStyle,
              marginBottom: 0,
            }}

          >

            {OBSERVATIONS.map((observation) => (

              <option

                key={observation.id}

                value={observation.id}

              >
                {observation.label}
              </option>

            ))}

          </select>

        </div>

        {predictionLoading && (

          <div className="health-panel">
            Loading AI predictions...
          </div>

        )}

        {predictionError && (

          <div className="health-panel">

            <h3 style={{ color: "#f87171" }}>
              Prediction Loading Error
            </h3>

            <p>{predictionError}</p>

          </div>

        )}

        {prediction &&
          prediction.modelId === selectedModel &&
          prediction.observation?.id === selectedObservation &&
          !predictionLoading &&
          !predictionError && (

            <>
              {visualizationMode === "comparison" && comparisonStats?.observationId === selectedObservation && (
                <div style={experimentCardStyle}>
                  <strong style={greenText}>MODEL COMPARISON</strong>
                  <StatRow label="Agreement" value={comparisonStats.statistics.agreementPercentage == null ? "Unavailable" : `${comparisonStats.statistics.agreementPercentage.toFixed(2)}%`} />
                  <StatRow label="Disagreement" value={comparisonStats.statistics.disagreementPercentage == null ? "Unavailable" : `${comparisonStats.statistics.disagreementPercentage.toFixed(2)}%`} />
                  <StatRow label="Commonly classified" value={formatNumber(comparisonStats.statistics.classifiedPixels)} />
                  <StatRow label="Both healthy" value={formatNumber(comparisonStats.statistics.bothHealthy)} />
                  <StatRow label="Both symptomatic" value={formatNumber(comparisonStats.statistics.bothSymptomatic)} />
                  <StatRow label="Only V3 symptomatic" value={formatNumber(comparisonStats.statistics.v1HealthyV3Symptomatic)} />
                  <StatRow label="Only V1 symptomatic" value={formatNumber(comparisonStats.statistics.v1SymptomaticV3Healthy)} />
                  <StatRow label="Excluded pixels" value={formatNumber(comparisonStats.statistics.excludedPixels)} />
                </div>
              )}
              <CropHealthPanel prediction={prediction} />
            </>

          )}

      </div>

    </div>

  );

}


// ======================================================
// REUSABLE UI COMPONENTS
// ======================================================

function StatRow({ label, value, color }) {

  return (

    <div style={statRowStyle}>

      <span>{label}</span>

      <strong
        style={{
          color: color || "#f8fafc",
          textAlign: "right",
        }}
      >
        {value}
      </strong>

    </div>

  );
}


function LegendItem({ color, label }) {

  return (

    <div style={legendRowStyle}>

      <span
        style={{
          width: "12px",
          height: "12px",
          borderRadius: "3px",
          background: color,
        }}
      />

      {label}

    </div>

  );
}


// ======================================================
// STYLES
// ======================================================

const controlPanelStyle = {
  position: "absolute",
  top: "24px",
  left: "24px",
  width: "300px",
  maxHeight: "calc(100vh - 48px)",
  boxSizing: "border-box",
  overflowY: "auto",
  padding: "20px",
  background: "rgba(15,23,42,0.97)",
  border: "1px solid #334155",
  borderRadius: "16px",
  color: "#ffffff",
  zIndex: 10,
  boxShadow: "0 10px 35px rgba(0,0,0,0.4)",
  scrollbarWidth: "thin",
  scrollbarColor: "#475569 #0f172a",
};

const predictionPanelStyle = {
  position: "absolute",
  top: "24px",
  right: "65px",
  width: "340px",
  maxHeight: "calc(100vh - 48px)",
  overflowY: "auto",
  borderRadius: "16px",
  zIndex: 10,
  scrollbarWidth: "thin",
  scrollbarColor: "#475569 #0f172a",
};

const titleStyle = {
  color: "#34d399",
  margin: "0 0 6px",
  fontSize: "24px",
};

const subtitleStyle = {
  color: "#94a3b8",
  fontSize: "12px",
  margin: "0 0 16px",
};

const badgeStyle = {
  color: "#34d399",
  background: "rgba(16,185,129,0.1)",
  border: "1px solid #065f46",
  padding: "8px",
  borderRadius: "8px",
  fontSize: "11px",
  marginBottom: "20px",
};

const greenText = {
  color: "#34d399",
};

const labelStyle = {
  display: "block",
  color: "#94a3b8",
  fontSize: "12px",
  fontWeight: "600",
  marginBottom: "8px",
};

const selectStyle = {
  width: "100%",
  padding: "11px",
  marginBottom: "16px",
  borderRadius: "8px",
  border: "1px solid #475569",
  background: "#1e293b",
  color: "#ffffff",
  fontSize: "13px",
};

const cardStyle = {
  background: "#1e293b",
  padding: "14px",
  borderRadius: "10px",
  marginTop: "12px",
  fontSize: "12px",
  lineHeight: "1.9",
};

const selectedCardStyle = {
  ...cardStyle,
  border: "1px solid #a16207",
  background: "rgba(133,77,14,0.12)",
};

const experimentCardStyle = {
  background: "#0f172a",
  padding: "16px",
  border: "1px solid #334155",
  borderRadius: "12px",
  color: "#ffffff",
  fontSize: "11px",
  marginBottom: "10px",
};

const statRowStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: "8px",
  marginTop: "8px",
  fontSize: "12px",
};

const sectionStyle = {
  marginTop: "18px",
  paddingTop: "14px",
  borderTop: "1px solid #334155",
};

const sectionTitleStyle = {
  fontSize: "13px",
  color: "#94a3b8",
  margin: "0 0 12px",
};

const checkboxStyle = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "12px",
  marginBottom: "10px",
  cursor: "pointer",
};

const legendRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  fontSize: "12px",
  marginBottom: "10px",
};

const disclaimerStyle = {
  marginTop: "18px",
  padding: "12px",
  border: "1px solid #854d0e",
  background: "rgba(133,77,14,0.15)",
  borderRadius: "8px",
  color: "#fbbf24",
  fontSize: "11px",
  lineHeight: "1.6",
};

const mutedTextStyle = {
  color: "#94a3b8",
  fontSize: "11px",
  lineHeight: "1.6",
};

const buttonStyle = {
  display: "block",
  marginTop: "12px",
  padding: "8px 16px",
  background: "#1e293b",
  border: "1px solid #34d399",
  borderRadius: "6px",
  color: "#34d399",
  cursor: "pointer",
};
