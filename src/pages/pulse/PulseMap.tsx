import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { type GeoJSONSource, type Map as MapLibreMap, NavigationControl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Building2 } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import type { PlaceLevel } from '../../state/filters';
import {
  DISTRICT_SHAPE_FEATURES,
  OPERATING_STATES_BBOX,
  SHAPE_BBOX,
  STATE_SHAPE_FEATURES,
} from './boundaryShapes';
import { STATE_LABELS } from './format';
import type { ColourByOption, PulseMapArea } from './pulseAreas';

// Reuse local-first MapLibre worker setup from SpatialMap.tsx (without modifying SpatialMap.tsx)
if (
  typeof window !== 'undefined' &&
  typeof (maplibregl as unknown as { setWorkerUrl?: (url: string) => void }).setWorkerUrl ===
    'function'
) {
  (maplibregl as unknown as { setWorkerUrl: (url: string) => void }).setWorkerUrl(
    '/maplibre-gl-worker.mjs'
  );
}

const BAJAJ_BLUE_STEPS = [
  '#D9E7F3',
  '#A5C7E4',
  '#6CA0CD',
  '#3174AD',
  '#0B4A7D',
] as const;
const GREY_NO_DATA = '#C9C3B8';
const STROKE_ACTIVE = '#181D24';

const COLOUR_BY_OPTIONS: { id: ColourByOption; label: string }[] = [
  { id: 'success', label: 'Success' },
  { id: 'coverage', label: 'Follow-up coverage' },
  { id: 'cost', label: 'Cost per success' },
  { id: 'flags', label: 'Open flags' },
  { id: 'unreached', label: 'Unreached women' },
];

export interface PulseMapProps {
  level: PlaceLevel;
  parentPlaceId: string | null;
  parentDistrictId: string | null;
  parentLabel: string;
  parentFormattedValue: string;
  areas: readonly PulseMapArea[];
  colourBy: ColourByOption;
  onColourByChange: (next: ColourByOption) => void;
  showLegendProgrammeSwitch: boolean;
  legendProgramme: ProgrammeId;
  onLegendProgrammeChange: (next: ProgrammeId) => void;
  highlightedId: string | null;
  onHoverArea: (areaId: string | null) => void;
  onSelectArea: (drillPlace: string | null) => void;
  is3D: boolean;
  onToggle3D: () => void;
  heightClassName?: string;
}

interface HoveredTooltipState {
  x: number;
  y: number;
  area: PulseMapArea;
}

function formatScaleTick(value: number, colourBy: ColourByOption, useDecimals = false): string {
  if (colourBy === 'success' || colourBy === 'coverage') {
    return `${(value * 100).toFixed(useDecimals ? 1 : 0)}%`;
  }
  if (colourBy === 'cost') {
    if (value >= 1000) return `₹${(value / 1000).toFixed(1)}k`;
    return `₹${Math.round(value)}`;
  }
  return Math.round(value).toLocaleString('en-IN');
}

function getCircleRadius(area: PulseMapArea, maxScaleRef: number, colourBy: ColourByOption): number {
  if (area.isUnreached) {
    if (colourBy === 'unreached' && area.estimateCount && maxScaleRef > 0) {
      return Math.max(9, Math.min(24, 22 * Math.sqrt(area.estimateCount / maxScaleRef)));
    }
    return 9;
  }
  if (area.enrolledCount <= 0 || maxScaleRef <= 0) return 8;
  // Circle area pi*r^2 proportional to enrolled women => r proportional to sqrt(enrolled)
  return Math.max(8, Math.min(26, 25 * Math.sqrt(area.enrolledCount / maxScaleRef)));
}

type GeoJsonInput = Parameters<GeoJSONSource['setData']>[0];

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export const PulseMap: React.FC<PulseMapProps> = ({
  level,
  parentPlaceId,
  parentDistrictId,
  parentLabel,
  parentFormattedValue,
  areas,
  colourBy,
  onColourByChange,
  showLegendProgrammeSwitch,
  legendProgramme,
  onLegendProgrammeChange,
  highlightedId,
  onHoverArea,
  onSelectArea,
  is3D,
  onToggle3D,
  heightClassName = 'h-[480px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [tileError, setTileError] = useState(() => !detectWebGLSupport());
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredTooltipState | null>(null);

  const areasRef = useRef<readonly PulseMapArea[]>(areas);
  const onHoverRef = useRef(onHoverArea);
  const onSelectRef = useRef(onSelectArea);

  useEffect(() => {
    areasRef.current = areas;
    onHoverRef.current = onHoverArea;
    onSelectRef.current = onSelectArea;
  }, [areas, onHoverArea, onSelectArea]);

  const isCentreLevel = level === 'centre' || level === 'batch';
  const showPolygons = level === 'india' || level === 'state';

  // Compute 5 sequential blue steps purely from props `areas`
  const colourScale = useMemo(() => {
    const validNums = areas
      .filter((a) => a.metricStatus === 'ok' && a.numericValue !== null)
      .map((a) => a.numericValue as number);

    if (validNums.length === 0) {
      return {
        hasScale: false,
        minVal: 0,
        maxVal: 0,
        span: 0,
        useDecimals: false,
        swatches: BAJAJ_BLUE_STEPS.map((hex) => ({ hex, label: '—' })),
        getColour: () => GREY_NO_DATA,
      };
    }

    const minVal = Math.min(...validNums);
    const maxVal = Math.max(...validNums);
    const span = maxVal - minVal;
    const useDecimals = (colourBy === 'success' || colourBy === 'coverage') && (span === 0 || span < 0.08);

    const swatches = BAJAJ_BLUE_STEPS.map((hex, i) => {
      if (span === 0) {
        return {
          hex,
          label: i === 0 ? formatScaleTick(minVal, colourBy, useDecimals) : '',
        };
      }
      const lo = minVal + (span * i) / 5;
      const hi = minVal + (span * (i + 1)) / 5;
      return {
        hex,
        label:
          i === 0
            ? formatScaleTick(lo, colourBy, useDecimals)
            : i === 4
            ? formatScaleTick(hi, colourBy, useDecimals)
            : formatScaleTick((lo + hi) / 2, colourBy, useDecimals),
      };
    });

    const getColour = (area: PulseMapArea): string => {
      if (area.metricStatus !== 'ok' || area.numericValue === null) {
        return GREY_NO_DATA;
      }
      if (span === 0) {
        return maxVal === 0 ? BAJAJ_BLUE_STEPS[0] : BAJAJ_BLUE_STEPS[3];
      }
      const rawStep = Math.floor(((area.numericValue - minVal) / span) * 5);
      const idx = Math.max(0, Math.min(4, area.numericValue === maxVal ? 4 : rawStep));
      return BAJAJ_BLUE_STEPS[idx];
    };

    return { hasScale: true, minVal, maxVal, span, useDecimals, swatches, getColour };
  }, [areas, colourBy]);

  // Precompute GeoJSON feature collections purely from geometry-only shapes + props
  const mapGeoJsonData = useMemo(() => {
    const areaById = new Map(areas.map((a) => [a.id, a]));

    const parentOutlineFeatures =
      !showPolygons && parentDistrictId
        ? DISTRICT_SHAPE_FEATURES.filter((f) => f.id === parentDistrictId).map((f) => ({
            ...f,
            properties: { areaId: f.id },
          }))
        : [];

    const polygonShapes =
      level === 'india'
        ? STATE_SHAPE_FEATURES
        : level === 'state'
        ? DISTRICT_SHAPE_FEATURES.filter((f) => areas.some((a) => a.id === f.id))
        : [];

    const polygonFeatures = polygonShapes
      .filter((shape) => areaById.has(shape.id))
      .map((shape) => {
        const area = areaById.get(shape.id)!;
        const fillColor = colourScale.getColour(area);
        return {
          type: 'Feature' as const,
          id: area.id,
          geometry: shape.geometry,
          properties: {
            areaId: area.id,
            label: area.label,
            formattedValue: area.formattedValue,
            drillPlace: area.drillPlace ?? '',
            fillColor,
            highlighted: highlightedId === area.id,
            displayText: `${area.label}\n${area.formattedValue}`,
          },
        };
      });

    const polygonLabelFeatures = polygonFeatures
      .map((pf) => {
        const area = areaById.get(pf.properties.areaId);
        if (!area || !area.coordinates) return null;
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: area.coordinates },
          properties: {
            areaId: area.id,
            displayText: pf.properties.displayText,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const maxScaleRef = Math.max(
      1,
      ...areas.map((a) =>
        colourBy === 'unreached' && a.isUnreached
          ? a.estimateCount ?? 0
          : a.enrolledCount
      )
    );

    const pointFeatures = !showPolygons
      ? areas
          .filter((a) => a.coordinates !== null)
          .map((area) => {
            const fillColor = area.isUnreached && colourBy !== 'unreached'
              ? GREY_NO_DATA
              : colourScale.getColour(area);
            const radius = getCircleRadius(area, maxScaleRef, colourBy);
            const isHighlighted = highlightedId === area.id;
            const valueText = area.isUnreached
              ? colourBy === 'unreached'
                ? `${area.formattedValue} (Estimate)`
                : 'Estimate'
              : area.formattedValue;
            return {
              type: 'Feature' as const,
              id: area.id,
              geometry: {
                type: 'Point' as const,
                coordinates: area.coordinates!,
              },
              properties: {
                areaId: area.id,
                label: area.label,
                formattedValue: area.formattedValue,
                drillPlace: area.drillPlace ?? '',
                fillColor,
                strokeColor: area.isUnreached ? '#48443D' : '#FCFBF8',
                circleRadius: radius,
                highlighted: isHighlighted,
                isUnreached: area.isUnreached,
                displayText: `${area.label}\n${valueText}`,
              },
            };
          })
      : [];

    return {
      parentOutline: { type: 'FeatureCollection' as const, features: parentOutlineFeatures },
      polygons: { type: 'FeatureCollection' as const, features: polygonFeatures },
      polygonLabels: { type: 'FeatureCollection' as const, features: polygonLabelFeatures },
      points: { type: 'FeatureCollection' as const, features: pointFeatures },
    };
  }, [areas, colourBy, colourScale, highlightedId, level, parentDistrictId, showPolygons]);

  // Initialize MapLibre once with worker + Positron base style + 3D buildings (off by default)
  useEffect(() => {
    if (!containerRef.current || !detectWebGLSupport()) return;

    let styleHasLoaded = false;

    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: [77.5, 18.5],
        zoom: 4.8,
        pitch: 0,
        bearing: 0,
        cooperativeGestures: true,
        canvasContextAttributes: { antialias: true },
        attributionControl: false,
      });

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
      map.addControl(
        new NavigationControl({ showCompass: false }),
        isMobile ? 'top-right' : 'bottom-left'
      );

      const ro = new ResizeObserver(() => {
        map.resize();
      });
      ro.observe(containerRef.current);

      map.on('error', (e: unknown) => {
        const errObj = e as {
          sourceId?: string;
          error?: { name?: string; status?: number; message?: string };
        };
        if (errObj?.error?.name === 'AbortError') return;
        const status = errObj?.error?.status;
        const msg = errObj?.error?.message ?? '';
        const isBaseStyleOrTiles =
          !errObj?.sourceId ||
          errObj.sourceId === 'openmaptiles' ||
          errObj.sourceId === 'openfreemap';
        if (
          !styleHasLoaded ||
          (isBaseStyleOrTiles &&
            (status === 0 ||
              (typeof status === 'number' && status >= 400) ||
              /failed to fetch|network|ajaxerror|err_/i.test(msg)))
        ) {
          setTileError(true);
        }
      });

      map.on('load', () => {
        styleHasLoaded = true;
        try {
          const style = map.getStyle();
          let labelLayerId: string | undefined;
          if (style?.layers) {
            for (const layer of style.layers) {
              if (
                layer.type === 'symbol' &&
                layer.layout &&
                (layer.layout as Record<string, unknown>)['text-field']
              ) {
                labelLayerId = layer.id;
                break;
              }
            }
          }

          // Reused 3D architectural buildings setup (hidden by default; shown only at centre level when toggled)
          const buildingSource = map.getSource('openmaptiles')
            ? 'openmaptiles'
            : 'openfreemap-buildings';
          if (!map.getSource(buildingSource)) {
            try {
              map.addSource('openfreemap-buildings', {
                type: 'vector',
                url: 'https://tiles.openfreemap.org/planet',
              });
            } catch {
              // ignore optional 3D source init error if offline
            }
          }
          const activeBuildingSource = map.getSource('openfreemap-buildings')
            ? 'openfreemap-buildings'
            : 'openmaptiles';
          if (map.getSource(activeBuildingSource) && !map.getLayer('pulse-3d-buildings')) {
            map.addLayer(
              {
                id: 'pulse-3d-buildings',
                source: activeBuildingSource,
                'source-layer': 'building',
                type: 'fill-extrusion',
                minzoom: 12.5,
                filter: ['!=', ['get', 'hide_3d'], true],
                layout: { visibility: 'none' },
                paint: {
                  'fill-extrusion-color': [
                    'interpolate',
                    ['linear'],
                    ['coalesce', ['get', 'render_height'], 10],
                    0,
                    '#D9E7F3',
                    25,
                    '#6CA0CD',
                    70,
                    '#0B4A7D',
                  ],
                  'fill-extrusion-height': [
                    'interpolate',
                    ['linear'],
                    ['zoom'],
                    12.5,
                    0,
                    13.5,
                    ['coalesce', ['get', 'render_height'], 12],
                  ],
                  'fill-extrusion-base': 0,
                  'fill-extrusion-opacity': 0.86,
                },
              },
              labelLayerId
            );
          }

          map.addSource('pulse-parent-outline', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer(
            {
              id: 'pulse-parent-outline-line',
              type: 'line',
              source: 'pulse-parent-outline',
              paint: {
                'line-color': '#646058',
                'line-width': 1.4,
                'line-dasharray': [3, 2],
                'line-opacity': 0.7,
              },
            },
            labelLayerId
          );

          map.addSource('pulse-polygons', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer(
            {
              id: 'pulse-polygons-fill',
              type: 'fill',
              source: 'pulse-polygons',
              paint: {
                'fill-color': ['get', 'fillColor'],
                'fill-opacity': ['case', ['boolean', ['get', 'highlighted'], false], 0.9, 0.72],
              },
            },
            labelLayerId
          );
          map.addLayer(
            {
              id: 'pulse-polygons-border',
              type: 'line',
              source: 'pulse-polygons',
              paint: {
                'line-color': [
                  'case',
                  ['boolean', ['get', 'highlighted'], false],
                  STROKE_ACTIVE,
                  '#FCFBF8',
                ],
                'line-width': ['case', ['boolean', ['get', 'highlighted'], false], 2.5, 1.3],
              },
            },
            labelLayerId
          );

          map.addSource('pulse-polygon-labels', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'pulse-polygon-labels-sym',
            type: 'symbol',
            source: 'pulse-polygon-labels',
            layout: {
              'text-field': ['get', 'displayText'],
              'text-size': 11,
              'text-line-height': 1.2,
              'text-justify': 'center',
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#181D24',
              'text-halo-color': '#FCFBF8',
              'text-halo-width': 1.6,
            },
          });

          map.addSource('pulse-points', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'pulse-points-circle',
            type: 'circle',
            source: 'pulse-points',
            paint: {
              'circle-color': ['get', 'fillColor'],
              'circle-radius': ['get', 'circleRadius'],
              'circle-opacity': 0.92,
              'circle-stroke-color': [
                'case',
                ['boolean', ['get', 'highlighted'], false],
                STROKE_ACTIVE,
                ['get', 'strokeColor'],
              ],
              'circle-stroke-width': [
                'case',
                ['boolean', ['get', 'highlighted'], false],
                3,
                1.8,
              ],
            },
          });
          map.addLayer({
            id: 'pulse-points-labels',
            type: 'symbol',
            source: 'pulse-points',
            layout: {
              'text-field': ['get', 'displayText'],
              'text-size': 11,
              'text-line-height': 1.2,
              'text-offset': [0, 1.6],
              'text-anchor': 'top',
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#181D24',
              'text-halo-color': '#FCFBF8',
              'text-halo-width': 1.6,
            },
          });

          const handleHover = (layerId: string) => {
            map.on('mousemove', layerId, (e) => {
              const feat = e.features?.[0];
              if (!feat) return;
              const areaId = feat.properties?.areaId as string | undefined;
              if (!areaId) return;
              const matched = areasRef.current.find((a) => a.id === areaId);
              if (!matched) return;
              map.getCanvas().style.cursor = matched.drillPlace ? 'pointer' : 'default';
              onHoverRef.current(areaId);
              setHoveredTooltip({
                x: e.point.x,
                y: e.point.y,
                area: matched,
              });
            });

            map.on('mouseleave', layerId, () => {
              map.getCanvas().style.cursor = '';
              onHoverRef.current(null);
              setHoveredTooltip(null);
            });

            map.on('click', layerId, (e) => {
              const feat = e.features?.[0];
              const drill = feat?.properties?.drillPlace as string | undefined;
              if (drill) {
                onSelectRef.current(drill);
              }
            });
          };

          handleHover('pulse-polygons-fill');
          handleHover('pulse-points-circle');

          mapRef.current = map;
          setMapLoaded(true);
        } catch {
          setTileError(true);
        }
      });

      return () => {
        ro.disconnect();
        map.remove();
        mapRef.current = null;
      };
    } catch {
      queueMicrotask(() => setTileError(true));
    }
  }, []);

  // Push GeoJSON updates cleanly whenever props or highlight change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    (map.getSource('pulse-parent-outline') as GeoJSONSource | undefined)?.setData(
      mapGeoJsonData.parentOutline as GeoJsonInput
    );
    (map.getSource('pulse-polygons') as GeoJSONSource | undefined)?.setData(
      mapGeoJsonData.polygons as GeoJsonInput
    );
    (map.getSource('pulse-polygon-labels') as GeoJSONSource | undefined)?.setData(
      mapGeoJsonData.polygonLabels as GeoJsonInput
    );
    (map.getSource('pulse-points') as GeoJSONSource | undefined)?.setData(
      mapGeoJsonData.points as GeoJsonInput
    );
  }, [mapGeoJsonData, mapLoaded]);

  // Toggle 3D buildings layer visibility and pitch strictly at centre level
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const active3D = isCentreLevel && is3D;
    if (map.getLayer('pulse-3d-buildings')) {
      map.setLayoutProperty('pulse-3d-buildings', 'visibility', active3D ? 'visible' : 'none');
    }
    map.easeTo({
      pitch: active3D ? 55 : 0,
      bearing: active3D ? -20 : 0,
      duration: 450,
    });
  }, [is3D, isCentreLevel, mapLoaded]);

  // Fit bounds when breadcrumb level / parent place changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    if (level === 'india') {
      map.fitBounds(
        [
          [OPERATING_STATES_BBOX[0], OPERATING_STATES_BBOX[1]],
          [OPERATING_STATES_BBOX[2], OPERATING_STATES_BBOX[3]],
        ],
        { padding: 34, maxZoom: 6.2, pitch: 0, bearing: 0, duration: 500 }
      );
      return;
    }

    if (level === 'state' && parentPlaceId && SHAPE_BBOX[parentPlaceId]) {
      const b = SHAPE_BBOX[parentPlaceId];
      map.fitBounds(
        [
          [b[0], b[1]],
          [b[2], b[3]],
        ],
        { padding: 36, maxZoom: 7.8, pitch: 0, bearing: 0, duration: 500 }
      );
      return;
    }

    if (level === 'district' && parentPlaceId && SHAPE_BBOX[parentPlaceId]) {
      const b = [...SHAPE_BBOX[parentPlaceId]] as [number, number, number, number];
      for (const a of areas) {
        if (!a.coordinates) continue;
        if (a.coordinates[0] < b[0]) b[0] = a.coordinates[0];
        if (a.coordinates[1] < b[1]) b[1] = a.coordinates[1];
        if (a.coordinates[0] > b[2]) b[2] = a.coordinates[0];
        if (a.coordinates[1] > b[3]) b[3] = a.coordinates[1];
      }
      map.fitBounds(
        [
          [b[0], b[1]],
          [b[2], b[3]],
        ],
        { padding: 40, maxZoom: 9.8, pitch: 0, bearing: 0, duration: 500 }
      );
      return;
    }

    if (level === 'block') {
      const pts = areas.map((a) => a.coordinates).filter((c): c is [number, number] => c !== null);
      if (pts.length === 1) {
        map.flyTo({ center: pts[0], zoom: 11.4, pitch: 0, bearing: 0, duration: 500 });
      } else if (pts.length > 1) {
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
        map.fitBounds(
          [
            [minLng, minLat],
            [maxLng, maxLat],
          ],
          { padding: 56, maxZoom: 12.4, pitch: 0, bearing: 0, duration: 500 }
        );
      }
      return;
    }

    if (isCentreLevel) {
      const pt = areas[0]?.coordinates;
      if (pt) {
        map.flyTo({
          center: pt,
          zoom: 14.4,
          pitch: is3D ? 55 : 0,
          bearing: is3D ? -20 : 0,
          duration: 500,
        });
      }
    }
  }, [level, parentPlaceId, mapLoaded, isCentreLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeHoveredRow =
    hoveredTooltip?.area ?? (highlightedId ? areas.find((a) => a.id === highlightedId) ?? null : null);

  return (
    <div
      data-testid="pulse-map-panel"
      className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] overflow-hidden flex flex-col"
    >
      {/* Colour by controls + Centre-only 3D buildings toggle */}
      <div className="px-2.5 py-2 border-b border-[#E5DFD3] bg-[#F7F4ED] flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5">
        <div
          role="radiogroup"
          aria-label="Colour by"
          className="flex flex-wrap items-center gap-1"
        >
          {COLOUR_BY_OPTIONS.map((opt) => {
            const active = colourBy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`colour-by-${opt.id}`}
                onClick={() => onColourByChange(opt.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B4A7D] text-white'
                    : 'bg-[#FCFBF8] border border-[#E5DFD3] text-[#48443D] hover:border-[#0B4A7D] hover:text-[#0B4A7D]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {isCentreLevel && (
          <button
            type="button"
            data-testid="pulse-map-3d-toggle"
            aria-pressed={is3D}
            onClick={onToggle3D}
            className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap flex-shrink-0 flex items-center gap-1 border transition-colors cursor-pointer ${
              is3D
                ? 'bg-[#0B4A7D] border-[#0B4A7D] text-white'
                : 'bg-[#FCFBF8] border-[#E5DFD3] text-[#181D24] hover:border-[#0B4A7D]'
            }`}
          >
            <Building2 size={12} aria-hidden="true" />
            <span>3D buildings</span>
          </button>
        )}
      </div>

      {/* Map Canvas Container */}
      <div className={`relative w-full ${heightClassName} bg-[#EFECE3]`}>
        {tileError ? (
          <div
            data-testid="pulse-map-unavailable"
            className="w-full h-full flex items-center justify-center text-sm font-medium text-[#646058]"
          >
            Map unavailable
          </div>
        ) : (
          <div ref={containerRef} className="w-full h-full" />
        )}

        {/* Linked Hover / Inspection Readout */}
        {!tileError && activeHoveredRow && (
          <div
            data-testid="pulse-map-tooltip"
            className="pointer-events-none absolute top-3 left-3 lg:left-auto lg:right-3 z-10 w-56 rounded-lg bg-[#FCFBF8]/95 border border-[#D5CEC0] shadow-md px-3 py-2 text-xs space-y-0.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#181D24] truncate">
                {activeHoveredRow.label}
              </span>
              {activeHoveredRow.isUnreached && (
                <span className="px-1.5 py-0.2 rounded bg-[#EFECE4] border border-[#D5CEC0] text-[10px] font-medium text-[#48443D] flex-shrink-0">
                  Estimate
                </span>
              )}
            </div>
            <div className="text-sm font-semibold text-[#0B4A7D] tabular-nums">
              {activeHoveredRow.formattedValue}
            </div>
            <div className="text-[11px] text-[#48443D] tabular-nums">
              {activeHoveredRow.countDetail}
            </div>
            <div className="text-[10px] text-[#646058] tabular-nums pt-0.5 border-t border-[#E5DFD3]">
              {parentLabel}: {parentFormattedValue}
            </div>
          </div>
        )}
      </div>

      {/* Numeric Legend & Grey States & Optional Colour-Only Programme Switch */}
      <div
        data-testid="pulse-map-legend"
        className="px-3 py-2.5 border-t border-[#E5DFD3] bg-[#FCFBF8] flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* 5-step Bajaj Blue numeric swatches */}
          {colourScale.hasScale ? (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded overflow-hidden border border-[#D5CEC0]">
                {colourScale.swatches.map((sw, idx) => (
                  <div
                    key={idx}
                    title={sw.label}
                    className="w-6 h-3.5"
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
              <span className="text-[#48443D] tabular-nums font-medium">
                {colourScale.span === 0
                  ? formatScaleTick(colourScale.minVal, colourBy, colourScale.useDecimals)
                  : `${formatScaleTick(colourScale.minVal, colourBy, colourScale.useDecimals)} – ${formatScaleTick(
                      colourScale.maxVal,
                      colourBy,
                      colourScale.useDecimals
                    )}`}
              </span>
            </div>
          ) : (
            <span className="text-[#646058] font-medium">
              {areas.some((a) => a.metricStatus === 'not_tracked')
                ? STATE_LABELS.notTracked
                : areas.some((a) => a.metricStatus === 'not_due')
                ? STATE_LABELS.notDue
                : STATE_LABELS.tooFew}
            </span>
          )}

          {/* Labelled Grey States */}
          <div className="flex items-center gap-2 text-[#646058]">
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-xs border border-[#A8A298]"
                style={{ backgroundColor: GREY_NO_DATA }}
              />
              <span>{STATE_LABELS.tooFew}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-xs border border-[#A8A298]"
                style={{ backgroundColor: GREY_NO_DATA }}
              />
              <span>{STATE_LABELS.noProgramme}</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!showPolygons && (
            <span className="inline-flex items-center gap-1 text-[#646058]">
              <span
                className="w-2.5 h-2.5 rounded-full border border-[#646058]"
                style={{ backgroundColor: '#D9E7F3' }}
              />
              <span>Circle area: enrolled</span>
            </span>
          )}

          {showLegendProgrammeSwitch && (
            <div
              role="group"
              aria-label="Map colour programme"
              className="inline-flex items-center rounded-md border border-[#E5DFD3] bg-[#F7F4ED] p-0.5 text-[10px]"
            >
              <button
                type="button"
                onClick={() => onLegendProgrammeChange('micro-skilling')}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  legendProgramme === 'micro-skilling'
                    ? 'bg-[#0B4A7D] text-white'
                    : 'text-[#48443D] hover:text-[#181D24]'
                }`}
              >
                Micro-skilling
              </button>
              <button
                type="button"
                onClick={() => onLegendProgrammeChange('literacy')}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  legendProgramme === 'literacy'
                    ? 'bg-[#0B4A7D] text-white'
                    : 'text-[#48443D] hover:text-[#181D24]'
                }`}
              >
                Literacy
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
