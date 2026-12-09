// TerraSpectra - Satellite Stress Data Service

const BASE_PATH =
  `${import.meta.env.BASE_URL}satellite_stress/satellite`;

export const SATELLITE_AVAILABLE_REGIONS = [
  "ITA_SOUTH_TYROL",
];

export function hasSatelliteData(regionId) {
  return SATELLITE_AVAILABLE_REGIONS.includes(regionId);
}

export async function loadSatelliteData(regionId, signal) {
  if (!hasSatelliteData(regionId)) {
    return null;
  }

  const regionPath = `${BASE_PATH}/${regionId}`;

  const [summaryResponse, geojsonResponse] =
    await Promise.all([
      fetch(`${regionPath}/summary.json`, { signal }),
      fetch(`${regionPath}/orchard_stress.geojson`, { signal }),
    ]);

  if (!summaryResponse.ok || !geojsonResponse.ok) {
    throw new Error("Unable to load satellite stress data.");
  }

  const summary = await summaryResponse.json();
  const geojson = await geojsonResponse.json();

  return {
    summary,
    geojson,
    heatmapUrl: `${regionPath}/${summary.heatmap.image}`,
    heatmapBounds: summary.heatmap.bounds,
    geotiffUrl: `${regionPath}/${summary.heatmap.geotiff}`,
  };
}