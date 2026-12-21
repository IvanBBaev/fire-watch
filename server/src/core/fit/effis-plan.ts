import { POLLING_BBOX } from '../config/polling-bbox.js';
import { defineConfig } from '../config/versioned-config.js';

const { west, south, east, north } = POLLING_BBOX.values;
// WFS 1.1 uses latitude first for EPSG:4326.
const extent = [south, west, north, east].join(',');

export const EFFIS_PLAN = defineConfig('effis_ba', 'effis_ba_v1', {
  bboxVersion: POLLING_BBOX.version,
  bboxDigest: POLLING_BBOX.digest,
  layers: [2020, 2021, 2022, 2023, 2024, 2025].map((year) => {
    const name = 'modis.ba.poly.' + String(year);
    return {
      year,
      fileName: name + '.geojson',
      url:
        'https://maps.effis.emergency.copernicus.eu/effis?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=' +
        name +
        '&OUTPUTFORMAT=geojson&BBOX=' +
        extent +
        ',urn:ogc:def:crs:EPSG::4326',
    };
  }),
});
