import { useEffect, useRef, useState } from "react";
import { getPredictionImages, loadModelComparison } from "../services/predictionService";

const COLORS = { 0: [34,197,94,255], 1: [239,68,68,255], 2: [249,115,22,255], 3: [168,85,247,255] };
const VIEWS = { combinedPrediction: "Disease heatmap", rgb: "Original RGB", vegetationMask: "Vegetation mask", diseaseOverlay: "Disease overlay" };
export default function VisualizationWorkspace({ mode, observationId, model, onComparison, timeline }) {
  const [view, setView] = useState("combinedPrediction");
  const [zoom, setZoom] = useState(1);
  const [opacity, setOpacity] = useState(.85);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const canvas = useRef(null);
  const isComparison = mode === "comparison";
  const current = result?.observationId === observationId ? result : null;
  useEffect(() => {
    if (!isComparison) return;
    const controller = new AbortController();
    let active = true;
    setResult(null); setError(null); onComparison(null);
    loadModelComparison(observationId, controller.signal).then(data => {
      if (active) { setResult(data); onComparison({observationId: data.observationId, statistics: data.statistics}); }
    }).catch(err => { if (active && err.name !== "AbortError") setError(err.message); });
    return () => { active = false; controller.abort(); };
  }, [isComparison, observationId, onComparison]);
  useEffect(() => {
    if (!isComparison || !current || !canvas.current) return;
    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;
    const pixels = ctx.createImageData(current.width, current.height);
    current.disagreementGrid.forEach((row,y) => row.forEach((value,x) => {
      pixels.data.set(COLORS[value] || [0,0,0,0], (y*current.width+x)*4);
    }));
    ctx.putImageData(pixels,0,0);
  }, [isComparison, current]);
  const images = getPredictionImages(observationId, isComparison ? "V1" : model);
  return <section className="ts-workspace">
    <div className="ts-workspace-heading"><h2>{isComparison ? "Pixel-level model comparison" : "Hyperspectral intelligence"}</h2><p>{observationId} · {isComparison ? "V1 vs V3" : model} · Experimental image coordinates — not a geographic overlay</p></div>
    {timeline}
    <div className="ts-tools">
      {!isComparison && <select aria-label="Image view" value={view} onChange={e=>setView(e.target.value)}>{Object.entries(VIEWS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>}
      <button onClick={()=>setZoom(z=>Math.max(1,z-.25))}>−</button><button onClick={()=>setZoom(z=>Math.min(4,z+.25))}>+</button><button onClick={()=>setZoom(1)}>Reset zoom ({Math.round(zoom*100)}%)</button>
      {isComparison && <label>Opacity {Math.round(opacity*100)}% <input type="range" min="0" max="1" step=".05" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label>}
    </div>
    {isComparison && !current ? <p role="status">{error || "Loading comparison grids…"}</p> : <div className="ts-image-scroll"><div className="ts-image-stage" style={{width:`${zoom*100}%`}}><img src={images[isComparison ? "rgb" : view]} alt={isComparison ? "Original RGB with model comparison overlay" : VIEWS[view]}/>{isComparison && <canvas ref={canvas} width={current.width} height={current.height} style={{opacity}} aria-label="Model disagreement overlay"/>}</div></div>}
    <div className="ts-image-legend">{(isComparison ? [["#22c55e","Both healthy"],["#ef4444","Both symptomatic"],["#f97316","Only V3 symptomatic"],["#a855f7","Only V1 symptomatic"]] : ["combinedPrediction","diseaseOverlay"].includes(view) ? [["#22c55e","Predicted healthy"],["#ef4444","Predicted symptomatic"]] : []).map(([color,label])=><span key={label}><i style={{background:color}}/>{label}</span>)}</div>
    {isComparison && <div className="ts-preview-pair">{["V1","V3"].map(id=><figure key={id}><img src={getPredictionImages(observationId,id).combinedPrediction} alt={`${id} prediction`}/><figcaption>{id} prediction</figcaption></figure>)}</div>}
    <p className="ts-note">{isComparison ? "Transparent pixels are excluded. Agreement is not diagnostic accuracy." : "Predictions are not validated disease severity."} No valid GPS coordinates are available for these images.</p>
  </section>;
}
