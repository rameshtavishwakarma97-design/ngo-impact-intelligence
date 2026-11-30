import { DISTRICT_GEOJSON, STATES_GEOJSON } from '../../data/districtGeoJson';
import { CENTRES, BLOCKS } from '../../data/reference';

const STATE_KEY_TO_CANONICAL: Record<string, string> = {
  maharashtra: 'mh',
  madhya_pradesh: 'mp',
  tamil_nadu: 'tn',
};

const DISTRICT_KEY_TO_CANONICAL: Record<string, string> = {
  pune: 'mh/pune',
  thane: 'mh/thane',
  nashik: 'mh/nashik',
  chhindwara: 'mp/chhindwara',
  jabalpur: 'mp/jabalpur',
  coimbatore: 'tn/coimbatore',
};

export interface ShapeOnlyFeature {
  type: 'Feature';
  id: string;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
  properties: {
    areaId: string;
  };
}

export interface ShapeOnlyCollection {
  type: 'FeatureCollection';
  features: ShapeOnlyFeature[];
}

function collectCoords(geomType: 'Polygon' | 'MultiPolygon', coords: unknown): [number, number][] {
  const out: [number, number][] = [];
  if (geomType === 'Polygon') {
    for (const ring of coords as number[][][]) {
      for (const pt of ring) {
        out.push([pt[0], pt[1]]);
      }
    }
  } else {
    for (const poly of coords as number[][][][]) {
      for (const ring of poly) {
        for (const pt of ring) {
          out.push([pt[0], pt[1]]);
        }
      }
    }
  }
  return out;
}

function computeBboxFromGeometry(
  geomType: 'Polygon' | 'MultiPolygon',
  coords: unknown
): [number, number, number, number] {
  const pts = collectCoords(geomType, coords);
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of pts) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLng, minLat, maxLng, maxLat];
}

function computeCentroidFromBbox(bbox: [number, number, number, number]): [number, number] {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

// Pure geometry-only shapes: strips all numbers, KPIs, and colours embedded in the GeoJSON source
export const STATE_SHAPE_FEATURES: ShapeOnlyFeature[] = STATES_GEOJSON.features.map((f) => {
  const canonicalId = STATE_KEY_TO_CANONICAL[f.properties.id] ?? f.properties.id;
  return {
    type: 'Feature',
    id: canonicalId,
    geometry: f.geometry,
    properties: { areaId: canonicalId },
  };
});

export const DISTRICT_SHAPE_FEATURES: ShapeOnlyFeature[] = DISTRICT_GEOJSON.features.map((f) => {
  const canonicalId = DISTRICT_KEY_TO_CANONICAL[f.properties.id] ?? f.properties.id;
  return {
    type: 'Feature',
    id: canonicalId,
    geometry: f.geometry,
    properties: { areaId: canonicalId },
  };
});

export const SHAPE_BBOX: Record<string, [number, number, number, number]> = {};
export const SHAPE_CENTER: Record<string, [number, number]> = {};

for (const feat of [...STATE_SHAPE_FEATURES, ...DISTRICT_SHAPE_FEATURES]) {
  const bbox = computeBboxFromGeometry(feat.geometry.type, feat.geometry.coordinates);
  SHAPE_BBOX[feat.id] = bbox;
  SHAPE_CENTER[feat.id] = computeCentroidFromBbox(bbox);
}

// Union bounding box covering the three operating states (not all of India)
export const OPERATING_STATES_BBOX: [number, number, number, number] = (() => {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const feat of STATE_SHAPE_FEATURES) {
    const b = SHAPE_BBOX[feat.id];
    if (b[0] < minLng) minLng = b[0];
    if (b[1] < minLat) minLat = b[1];
    if (b[2] > maxLng) maxLng = b[2];
    if (b[3] > maxLat) maxLat = b[3];
  }
  return [minLng, minLat, maxLng, maxLat];
})();

export function getAreaCoordinates(areaId: string): [number, number] | null {
  if (SHAPE_CENTER[areaId]) return SHAPE_CENTER[areaId];

  const centre = CENTRES.find((c) => c.id === areaId);
  if (centre) return [centre.lng, centre.lat];

  const block = BLOCKS.find((b) => b.id === areaId);
  if (block) {
    if (block.isUnreached && block.lng !== null && block.lat !== null) {
      return [block.lng, block.lat];
    }
    const blockCentres = CENTRES.filter((c) => c.blockId === block.id);
    if (blockCentres.length > 0) {
      const avgLng = blockCentres.reduce((s, c) => s + c.lng, 0) / blockCentres.length;
      const avgLat = blockCentres.reduce((s, c) => s + c.lat, 0) / blockCentres.length;
      return [avgLng, avgLat];
    }
  }

  return null;
}
