import DeckGL from "@deck.gl/react";

import Map, {
  NavigationControl,
  ScaleControl,
  FullscreenControl,
} from "react-map-gl/mapbox";

import "mapbox-gl/dist/mapbox-gl.css";

import createFarmBoundaryLayer from "../layers/FarmBoundaryLayer";

import farmDataRaw from "../data/farms.geojson?raw";

const farmData = JSON.parse(farmDataRaw);

const MAPBOX_TOKEN =
  import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

const INITIAL_VIEW_STATE = {
  longitude: 76.6394,
  latitude: 12.2958,
  zoom: 12,
  pitch: 0,
  bearing: 0,
};

export default function FarmMap() {

  if (!MAPBOX_TOKEN) {
    return <p>Mapbox access token is missing.</p>;
  }

  const layers = [
    createFarmBoundaryLayer(farmData),
  ];

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100vh",
      }}
    >
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        controller={true}
        layers={layers}
        getTooltip={({ object }) =>
          object && {
            text:
              `${object.properties.name}\n` +
              `Farm ID: ${object.properties.farm_id}\n` +
              `Crop: ${object.properties.crop}\n` +
              `Data: ${object.properties.data_type}`,
            style: {
              backgroundColor: "#0f172a",
              color: "#ffffff",
              fontSize: "14px",
              padding: "12px",
              borderRadius: "8px",
            },
          }
        }
      >
        <Map
          mapboxAccessToken={MAPBOX_TOKEN}
          mapStyle="mapbox://styles/mapbox/dark-v11"
        >
          <NavigationControl position="top-right" />
          <FullscreenControl position="top-right" />
          <ScaleControl position="bottom-left" />
        </Map>
      </DeckGL>
    </div>
  );
}