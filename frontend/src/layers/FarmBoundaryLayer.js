import { GeoJsonLayer } from "@deck.gl/layers";

export default function createFarmBoundaryLayer(farmData) {
  return new GeoJsonLayer({
    id: "farm-boundary-layer",

    data: farmData,

    pickable: true,
    stroked: true,
    filled: true,
    extruded: false,

    getFillColor: [34, 197, 94, 80],
    getLineColor: [34, 255, 150, 255],

    getLineWidth: 3,
    lineWidthUnits: "pixels",
    lineWidthMinPixels: 2,

    autoHighlight: true,
    highlightColor: [255, 215, 0, 150],

    visible: true,
  });
}