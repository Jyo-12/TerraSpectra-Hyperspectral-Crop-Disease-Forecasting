// TerraSpectra - Local Orchard Data Service

const BASE_PATH = `${import.meta.env.BASE_URL}orchards`;

const orchardCache = new Map();

let inventoryCache = null;

async function fetchJSON(url, signal) {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Local data request failed: HTTP ${response.status}`);
  }

  return response.json();
}

// Load regional acquisition inventory

export async function loadOrchardInventory(signal) {
  if (inventoryCache) {
    return inventoryCache;
  }

  const inventory = await fetchJSON(
    `${BASE_PATH}/orchard_inventory.json`,
    signal
  );

  inventoryCache = inventory;

  return inventory;
}

// Retrieve inventory records

function getInventoryRecords(inventory) {
  if (Array.isArray(inventory)) {
    return inventory;
  }

  if (Array.isArray(inventory.regions)) {
    return inventory.regions;
  }

  if (Array.isArray(inventory.records)) {
    return inventory.records;
  }

  return Object.values(inventory).find(
    (value) =>
      Array.isArray(value) &&
      value.some((item) => item?.region_id)
  ) || [];
}

// Load actual regional orchard polygons

export async function loadOrchards(region, signal) {
  const regionId =
    typeof region === "string" ? region : region.id;

  if (!regionId || !/^[A-Z0-9_]+$/.test(regionId)) {
    throw new Error("Invalid geographic region.");
  }

  if (orchardCache.has(regionId)) {
    return orchardCache.get(regionId);
  }

  const inventory = await loadOrchardInventory(signal);

  const records = getInventoryRecords(inventory);

  const record = records.find(
    (item) => item.region_id === regionId
  );

  if (record?.status === "failed") {
    throw new Error(
      "Mapped orchard data is currently unavailable for this region. " +
      "This does not mean that no orchards exist."
    );
  }

  const filename = record?.filename || `${regionId}.geojson`;

  const geojson = await fetchJSON(
    `${BASE_PATH}/${filename}`,
    signal
  );

  if (
    geojson.type !== "FeatureCollection" ||
    !Array.isArray(geojson.features)
  ) {
    throw new Error("Invalid orchard GeoJSON structure.");
  }

  const features = geojson.features.filter(
    (feature) =>
      feature.geometry &&
      ["Polygon", "MultiPolygon"].includes(
        feature.geometry.type
      ) &&
      feature.properties?.synthetic !== true
  );

  const result = {
    type: "FeatureCollection",
    features,
  };

  orchardCache.set(regionId, result);

  return result;
}

// Calculate regional geographic statistics

export function getOrchardStatistics(geojson) {
  const features = geojson?.features || [];

  let apple = 0;
  let unspecified = 0;
  let mappedArea = 0;
  let appleArea = 0;

  for (const feature of features) {
    const properties = feature.properties || {};

    const area = Number(properties.area_hectares) || 0;

    mappedArea += area;

    if (
      properties.orchard_category === "apple" ||
      properties.apple_tagged === true
    ) {
      apple += 1;
      appleArea += area;
    } else {
      unspecified += 1;
    }
  }

  return {
    total: features.length,
    apple,
    unspecified,
    mappedArea,
    appleArea,
  };
}

// Optional cache reset

export function clearOrchardCache() {
  orchardCache.clear();
  inventoryCache = null;
}