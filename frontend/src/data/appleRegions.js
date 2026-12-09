// TerraSpectra - Global Apple Growing Regions

const createRegion = (
  id,
  name,
  state,
  latitude,
  longitude,
  zoom = 10
) => ({
  id,
  name,
  state,
  latitude,
  longitude,
  zoom,
});

export const APPLE_REGIONS = [
  {
    id: "IND",
    country: "India",
    flag: "🇮🇳",
    regions: [
      createRegion("IND_SHOPIAN", "Shopian", "Jammu & Kashmir", 33.72, 74.83),
      createRegion("IND_SOPORE", "Sopore", "Jammu & Kashmir", 34.30, 74.47),
      createRegion("IND_KULGAM", "Kulgam", "Jammu & Kashmir", 33.64, 75.02),
      createRegion("IND_PULWAMA", "Pulwama", "Jammu & Kashmir", 33.87, 74.90),
      createRegion("IND_ANANTNAG", "Anantnag", "Jammu & Kashmir", 33.73, 75.15),
      createRegion("IND_BARAMULLA", "Baramulla", "Jammu & Kashmir", 34.20, 74.34),
      createRegion("IND_SHIMLA", "Shimla", "Himachal Pradesh", 31.10, 77.17),
      createRegion("IND_KINNAUR", "Kinnaur", "Himachal Pradesh", 31.54, 78.27),
      createRegion("IND_KULLU", "Kullu", "Himachal Pradesh", 31.96, 77.11),
      createRegion("IND_KOTGARH", "Kotgarh", "Himachal Pradesh", 31.32, 77.48),
      createRegion("IND_ROHRU", "Rohru", "Himachal Pradesh", 31.20, 77.75),
      createRegion("IND_HARSIL", "Harsil", "Uttarakhand", 31.04, 78.74),
      createRegion("IND_MUKTESHWAR", "Mukteshwar", "Uttarakhand", 29.47, 79.65),
    ],
  },
  {
    id: "USA",
    country: "United States",
    flag: "🇺🇸",
    regions: [
      createRegion("USA_YAKIMA", "Yakima Valley", "Washington", 46.60, -120.51),
      createRegion("USA_WENATCHEE", "Wenatchee", "Washington", 47.42, -120.31),
      createRegion("USA_OKANOGAN", "Okanogan", "Washington", 48.36, -119.58),
      createRegion("USA_HUDSON", "Hudson Valley", "New York", 41.70, -73.93),
      createRegion("USA_LAKE_ONTARIO", "Lake Ontario", "New York", 43.23, -77.18),
      createRegion("USA_CHAMPLAIN", "Champlain Valley", "New York", 44.70, -73.46),
      createRegion("USA_FRUIT_RIDGE", "Fruit Ridge", "Michigan", 43.13, -85.80),
      createRegion("USA_ADAMS", "Adams County", "Pennsylvania", 39.95, -77.22),
      createRegion("USA_HOOD_RIVER", "Hood River Valley", "Oregon", 45.65, -121.55),
      createRegion("USA_SHENANDOAH", "Shenandoah Valley", "Virginia", 39.18, -78.17),
      createRegion("USA_HENDERSON", "Henderson County", "North Carolina", 35.33, -82.46),
      createRegion("USA_WATSONVILLE", "Watsonville", "California", 36.91, -121.76),
    ],
  },
  {
    id: "ITA",
    country: "Italy",
    flag: "🇮🇹",
    regions: [
      createRegion("ITA_SOUTH_TYROL", "South Tyrol", "Trentino-Alto Adige", 46.50, 11.35),
      createRegion("ITA_VAL_DI_NON", "Val di Non", "Trentino", 46.35, 11.05),
    ],
  },
  {
    id: "NZL",
    country: "New Zealand",
    flag: "🇳🇿",
    regions: [
      createRegion("NZL_HAWKES_BAY", "Hawke's Bay", "North Island", -39.64, 176.84),
      createRegion("NZL_NELSON", "Nelson", "South Island", -41.30, 173.15),
    ],
  },
  {
    id: "FRA",
    country: "France",
    flag: "🇫🇷",
    regions: [
      createRegion("FRA_LOIRE", "Loire Valley", "Centre-Val de Loire", 47.39, 0.69),
    ],
  },
  {
    id: "AUS",
    country: "Australia",
    flag: "🇦🇺",
    regions: [
      createRegion("AUS_HUON", "Huon Valley", "Tasmania", -43.03, 147.05),
      createRegion("AUS_STANTHORPE", "Stanthorpe", "Queensland", -28.65, 151.93),
    ],
  },
  {
    id: "CHL",
    country: "Chile",
    flag: "🇨🇱",
    regions: [
      createRegion("CHL_MAULE", "Maule", "Maule Region", -35.43, -71.65),
    ],
  },
  {
    id: "ZAF",
    country: "South Africa",
    flag: "🇿🇦",
    regions: [
      createRegion("ZAF_CERES", "Ceres", "Western Cape", -33.37, 19.31),
    ],
  },
  {
    id: "POL",
    country: "Poland",
    flag: "🇵🇱",
    regions: [
      createRegion("POL_GROJEC", "Grójec", "Masovian", 51.86, 20.87),
    ],
  },
  {
    id: "CHN",
    country: "China",
    flag: "🇨🇳",
    regions: [
      createRegion("CHN_LUOCHUAN", "Luochuan", "Shaanxi", 35.76, 109.43),
      createRegion("CHN_YANTAI", "Yantai", "Shandong", 37.46, 121.45),
    ],
  },
];

export const DEFAULT_COUNTRY = APPLE_REGIONS[0];
export const DEFAULT_REGION = DEFAULT_COUNTRY.regions[0];

export const DEFAULT_VIEW_STATE = {
  longitude: DEFAULT_REGION.longitude,
  latitude: DEFAULT_REGION.latitude,
  zoom: DEFAULT_REGION.zoom,
  pitch: 0,
  bearing: 0,
};

export const GEOSPATIAL_METADATA = {
  crop: "Apple",
  disease: "Fire Blight",
  source: "OpenStreetMap",
  synthetic: false,
  sourceGeoreferenced: false,
  actualOrchardSurvey: false,
};