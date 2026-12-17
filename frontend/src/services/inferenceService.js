import {request, segment} from "./apiClient.js";
export function submitJob(datasetId, model, signal) {
  if (!["V1","V3"].includes(model)) throw new Error("Unsupported model");
  return request("/jobs", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({dataset_id:datasetId,model}),signal});
}
export const listJobs = (id, signal) => request(`/jobs${id ? `?dataset_id=${segment(id)}` : ""}`, {signal});
export const getJob = (id, signal) => request(`/jobs/${segment(id)}`, {signal});
export const cancelJob = (id, signal) => request(`/jobs/${segment(id)}/cancel`, {method:"POST",signal});
