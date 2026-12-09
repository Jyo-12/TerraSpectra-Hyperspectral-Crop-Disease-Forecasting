import { GeoJsonLayer } from "@deck.gl/layers";

export default function createFarmBoundaryLayer(
  farmData,
  visible = true,
  selectedFarmId = null,
  onSelect = null
) {
  return new GeoJsonLayer({
    id: "farm-boundary-layer",

    data: farmData,

    visible,
    pickable: true,
    stroked: true,
    filled: true,
    extruded: false,

    getFillColor: (feature) => {
      const properties = feature.properties;

      if (properties.farm_id === selectedFarmId) {
        return [250, 204, 21, 180];
      }

      if (properties.orchard_category === "apple") {
        return [34, 197, 94, 130];
      }

      return [59, 130, 246, 100];
    },

    getLineColor: (feature) => {
      const properties = feature.properties;

      if (properties.farm_id === selectedFarmId) {
        return [250, 204, 21, 255];
      }

      if (properties.orchard_category === "apple") {
        return [74, 222, 128, 255];
      }

      return [96, 165, 250, 220];
    },

    getLineWidth: (feature) =>
      feature.properties.farm_id === selectedFarmId
        ? 3
        : 1,

    lineWidthUnits: "pixels",
    lineWidthMinPixels: 1,
    lineWidthMaxPixels: 4,

    autoHighlight: true,
    highlightColor: [255, 215, 0, 150],

    onClick: (info) => {
      if (info.object && onSelect) {
        onSelect(info.object.properties);
        return true;
      }

      return false;
    },

    updateTriggers: {
      getFillColor: [selectedFarmId],
      getLineColor: [selectedFarmId],
      getLineWidth: [selectedFarmId],
    },
  });
}