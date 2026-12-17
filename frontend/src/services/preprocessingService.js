import {request, segment, apiUrl} from "./apiClient.js";
const path = id => `/preprocessing/${segment(id)}`;
export const getPreprocessing = (id, signal) => request(`${path(id)}/summary`, {signal});
export const runPreprocessing = (id, signal) => request(`${path(id)}/run`, {method:"POST", signal});
export function preprocessingImage(id, name) {
  if (!["rgb","mask","ndvi"].includes(name)) throw new Error("Unknown preprocessing image");
  return apiUrl(`${path(id)}/${name}`);
}
