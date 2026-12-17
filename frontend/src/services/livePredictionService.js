import {request, segment, apiUrl} from "./apiClient.js";
const assets = ["rgb.png","vegetation_mask.png","classification_mask.png","disease_overlay.png","combined_prediction.png","symptomatic_heatmap.png","threshold_relative_heatmap.png","prediction.json","prediction_grid.json"];
function path(id, model) {
  if (!["V1","V3"].includes(model)) throw new Error("Unsupported model");
  return `/predictions/${segment(id)}/${model}`;
}
export const getPredictionSummary = (id, model, signal) => request(`${path(id,model)}/summary`, {signal});
export function predictionAssetUrl(id, model, name) {
  if (!assets.includes(name)) throw new Error("Unsupported prediction asset");
  return apiUrl(`${path(id,model)}/assets/${name}`);
}
export const getPredictionGrid = (id, model, signal) => request(`${path(id,model)}/assets/prediction_grid.json`, {signal});
