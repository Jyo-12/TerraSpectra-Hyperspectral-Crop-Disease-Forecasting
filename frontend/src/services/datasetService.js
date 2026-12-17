import {request, segment} from "./apiClient.js";
export const listDatasets = signal => request("/uploads", {signal});
export const getDataset = (id, signal) => request(`/uploads/${segment(id)}`, {signal});
export function uploadDataset(hdr, dat, signal) {
  if (!hdr || !dat) throw new Error("Both HDR and DAT files are required.");
  const body = new FormData(); body.append("hdr", hdr); body.append("dat", dat);
  return request("/uploads", {method:"POST", body, signal});
}
