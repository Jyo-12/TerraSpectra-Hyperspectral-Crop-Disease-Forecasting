// TerraSpectra - Demonstration Orchard Generator
// These polygons are synthetic geographic boundaries.
// They do not represent surveyed apple orchards.

export default function generateOrchards(region) {
  const { latitude, longitude, id, name } = region;

  const orchardOffsets = [
    { lat: 0.015, lon: -0.018 },
    { lat: -0.012, lon: 0.022 },
    { lat: 0.025, lon: 0.025 },
  ];

  const features = orchardOffsets.map((offset, index) => {
    const lat = latitude + offset.lat;
    const lon = longitude + offset.lon;

    const size = 0.003;

    return {
      type: "Feature",

      properties: {
        name: `${name} Demo Orchard ${index + 1}`,
        farm_id: `${id}_ORCHARD_${index + 1}`,
        crop: "Apple",
        disease: "Fire Blight",
        data_type: "Geographic Demonstration",
        verified_orchard: false,
      },

      geometry: {
        type: "Polygon",

        coordinates: [
          [
            [lon - size, lat - size],
            [lon + size, lat - size],
            [lon + size, lat + size],
            [lon - size, lat + size],
            [lon - size, lat - size],
          ],
        ],
      },
    };
  });

  return {
    type: "FeatureCollection",
    features,
  };
}