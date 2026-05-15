export type GhanaCity = {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};

export const GHANA_CITIES: GhanaCity[] = [
  // Greater Accra
  { name: 'Accra', region: 'Greater Accra', latitude: 5.6037, longitude: -0.1870 },
  { name: 'Tema', region: 'Greater Accra', latitude: 5.6698, longitude: 0.0166 },
  { name: 'Madina', region: 'Greater Accra', latitude: 5.6820, longitude: -0.1667 },
  { name: 'Ashaiman', region: 'Greater Accra', latitude: 5.6993, longitude: 0.0327 },
  { name: 'Kasoa', region: 'Greater Accra', latitude: 5.5309, longitude: -0.4118 },
  { name: 'Achimota', region: 'Greater Accra', latitude: 5.6136, longitude: -0.2190 },
  // Ashanti
  { name: 'Kumasi', region: 'Ashanti', latitude: 6.6885, longitude: -1.6244 },
  { name: 'Obuasi', region: 'Ashanti', latitude: 6.2017, longitude: -1.6616 },
  { name: 'Ejisu', region: 'Ashanti', latitude: 6.6167, longitude: -1.4667 },
  { name: 'Konongo', region: 'Ashanti', latitude: 6.6167, longitude: -1.2000 },
  { name: 'Mampong', region: 'Ashanti', latitude: 7.0638, longitude: -1.4006 },
  { name: 'Bekwai', region: 'Ashanti', latitude: 6.4500, longitude: -1.5833 },
  // Western
  { name: 'Takoradi', region: 'Western', latitude: 4.9016, longitude: -1.7833 },
  { name: 'Tarkwa', region: 'Western', latitude: 5.2994, longitude: -1.9939 },
  { name: 'Axim', region: 'Western', latitude: 4.8648, longitude: -2.2401 },
  { name: 'Prestea', region: 'Western', latitude: 5.4326, longitude: -2.1482 },
  { name: 'Shama', region: 'Western', latitude: 4.9194, longitude: -1.6414 },
  // Central
  { name: 'Cape Coast', region: 'Central', latitude: 5.1315, longitude: -1.2795 },
  { name: 'Winneba', region: 'Central', latitude: 5.3500, longitude: -0.6200 },
  { name: 'Agona Swedru', region: 'Central', latitude: 5.5333, longitude: -0.7000 },
  { name: 'Saltpond', region: 'Central', latitude: 5.2000, longitude: -1.0833 },
  { name: 'Elmina', region: 'Central', latitude: 5.0849, longitude: -1.3494 },
  // Eastern
  { name: 'Koforidua', region: 'Eastern', latitude: 6.0940, longitude: -0.2610 },
  { name: 'Nkawkaw', region: 'Eastern', latitude: 6.5500, longitude: -0.7667 },
  { name: 'Nsawam', region: 'Eastern', latitude: 5.8000, longitude: -0.3500 },
  { name: 'Akim Oda', region: 'Eastern', latitude: 5.9267, longitude: -0.9900 },
  { name: 'Asamankese', region: 'Eastern', latitude: 5.8700, longitude: -0.6600 },
  // Volta
  { name: 'Ho', region: 'Volta', latitude: 6.6011, longitude: 0.4712 },
  { name: 'Hohoe', region: 'Volta', latitude: 7.1522, longitude: 0.4749 },
  { name: 'Keta', region: 'Volta', latitude: 5.9177, longitude: 1.0042 },
  { name: 'Aflao', region: 'Volta', latitude: 6.0879, longitude: 1.1845 },
  { name: 'Sogakope', region: 'Volta', latitude: 5.8833, longitude: 0.6000 },
  // Northern
  { name: 'Tamale', region: 'Northern', latitude: 9.4075, longitude: -0.8533 },
  { name: 'Yendi', region: 'Northern', latitude: 9.4433, longitude: -0.0167 },
  { name: 'Bimbilla', region: 'Northern', latitude: 9.8738, longitude: -0.1030 },
  { name: 'Salaga', region: 'Northern', latitude: 8.5557, longitude: -0.5167 },
  // Upper East
  { name: 'Bolgatanga', region: 'Upper East', latitude: 10.7874, longitude: -0.8510 },
  { name: 'Bawku', region: 'Upper East', latitude: 11.0569, longitude: -0.2420 },
  { name: 'Navrongo', region: 'Upper East', latitude: 10.8948, longitude: -1.0919 },
  { name: 'Zebilla', region: 'Upper East', latitude: 10.9167, longitude: -0.5167 },
  // Upper West
  { name: 'Wa', region: 'Upper West', latitude: 10.0601, longitude: -2.5099 },
  { name: 'Tumu', region: 'Upper West', latitude: 10.9000, longitude: -1.9833 },
  { name: 'Jirapa', region: 'Upper West', latitude: 10.8524, longitude: -2.7662 },
  // Bono
  { name: 'Sunyani', region: 'Bono', latitude: 7.3349, longitude: -2.3370 },
  { name: 'Berekum', region: 'Bono', latitude: 7.4508, longitude: -2.5860 },
  { name: 'Dormaa Ahenkro', region: 'Bono', latitude: 7.2996, longitude: -2.8534 },
  // Bono East
  { name: 'Techiman', region: 'Bono East', latitude: 7.5904, longitude: -1.9295 },
  { name: 'Kintampo', region: 'Bono East', latitude: 8.0500, longitude: -1.7333 },
  { name: 'Atebubu', region: 'Bono East', latitude: 7.7500, longitude: -0.9833 },
  // Oti
  { name: 'Dambai', region: 'Oti', latitude: 8.0624, longitude: 0.1760 },
  { name: 'Jasikan', region: 'Oti', latitude: 7.3979, longitude: 0.4170 },
  // Savannah
  { name: 'Damongo', region: 'Savannah', latitude: 9.0833, longitude: -1.8167 },
  { name: 'Buipe', region: 'Savannah', latitude: 8.2817, longitude: -1.5994 },
  // North East
  { name: 'Nalerigu', region: 'North East', latitude: 10.5255, longitude: -0.3694 },
  { name: 'Gambaga', region: 'North East', latitude: 10.5236, longitude: -0.4483 },
  // Western North
  { name: 'Sefwi Wiawso', region: 'Western North', latitude: 6.2067, longitude: -2.4844 },
  { name: 'Bibiani', region: 'Western North', latitude: 6.4667, longitude: -2.3333 },
  // Ahafo
  { name: 'Goaso', region: 'Ahafo', latitude: 6.8001, longitude: -2.5125 },
  { name: 'Kukuom', region: 'Ahafo', latitude: 7.0167, longitude: -2.5167 },
];

export const GHANA_MAP_REGION = {
  latitude: 7.9465,
  longitude: -1.0232,
  latitudeDelta: 8.5,
  longitudeDelta: 5.5,
};
