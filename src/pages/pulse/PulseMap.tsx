import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  type GeoJSONSource,
  Map as MapLibreMap,
  type MapLayerMouseEvent,
  NavigationControl,
  getWorkerUrl,
  setWorkerUrl,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Building2 } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import type { PlaceLevel } from '../../state/filters';
import {
  DISTRICT_SHAPE_FEATURES,
  OPERATING_STATES_BBOX,
  SHAPE_BBOX,
  SHAPE_CENTER,
  STATE_SHAPE_FEATURES,
} from './boundaryShapes';
import type { MapMeasureOption, PulseMapArea } from './pulseAreas';
import { STATUS_COLORS, getStatusBadgeClass } from './statusStyles';

if (typeof window !== 'undefined' && !getWorkerUrl()) {
  setWorkerUrl('/maplibre-gl-worker.mjs');
}

const STROKE_ACTIVE = '#0B4A7D';

const MEASURE_OPTIONS: { id: MapMeasureOption; label: string }[] = [
  { id: 'flags', label: 'Flags' },
  { id: 'success', label: 'Success' },
  { id: 'coverage', label: 'Follow-up' },
  { id: 'cost', label: 'Cost per success' },
  { id: 'unreached', label: 'Unreached women' },
];

export interface PulseMapProps {
  level: PlaceLevel;
  parentPlaceId: string | null;
  parentDistrictId: string | null;
  parentLabel: string;
  parentFormattedValue: string;
  areas: readonly PulseMapArea[];
  measure: MapMeasureOption;
  onMeasureChange: (next: MapMeasureOption) => void;
  showProgrammeSwitch: boolean;
  activeProgramme: ProgrammeId;
  onProgrammeChange: (next: ProgrammeId) => void;
  highlightedId: string | null;
  onHoverArea: (areaId: string | null) => void;
  onSelectArea: (drillPlace: string | null) => void;
  is3D: boolean;
  onToggle3D: () => void;
  rightPaddingPx: number;
  floatingCard?: React.ReactNode;
  reopenCardControl?: React.ReactNode;
  heightClassName?: string;
}

interface HoveredTooltipState {
  x: number;
  y: number;
  area: PulseMapArea;
}

function getCircleRadius(
  area: PulseMapArea,
  maxScaleRef: number,
  measure: MapMeasureOption
): number {
  if (area.isUnreached) {
    if (measure === 'unreached' && area.estimateCount && maxScaleRef > 0) {
      return Math.max(10, Math.min(26, 24 * Math.sqrt(area.estimateCount / maxScaleRef)));
    }
    return 10;
  }
  if (area.enrolledCount <= 0 || maxScaleRef <= 0) return 9;
  // Circle area pi*r^2 proportional to enrolled women => r proportional to sqrt(enrolled)
  return Math.max(9, Math.min(28, 27 * Math.sqrt(area.enrolledCount / maxScaleRef)));
}

function getStatusVisuals(area: PulseMapArea): {
  fillColor: string;
  strokeColor: string;
  textColor: string;
  isDashed: boolean;
} {
  switch (area.statusTone) {
    case 'red':
      return {
        fillColor: '#F7CFCB',
        strokeColor: STATUS_COLORS.redInk,
        textColor: STATUS_COLORS.redInk,
        isDashed: false,
      };
    case 'amber':
      return {
        fillColor: '#FBE5BB',
        strokeColor: STATUS_COLORS.amberInk,
        textColor: STATUS_COLORS.amberInk,
        isDashed: false,
      };
    case 'muted':
      return {
        fillColor: STATUS_COLORS.mutedFill,
        strokeColor: STATUS_COLORS.mutedStroke,
        textColor: STATUS_COLORS.inkMuted,
        isDashed: true,
      };
    default:
      return {
        fillColor: STATUS_COLORS.neutralFill,
        strokeColor: STATUS_COLORS.neutralStroke,
        textColor: STATUS_COLORS.inkPrimary,
        isDashed: false,
      };
  }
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

function createDashedCircleData(): ImageData {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = STATUS_COLORS.mutedStroke;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  return ctx
    ? ctx.getImageData(0, 0, size, size)
    : new ImageData(size, size);
}

export const PulseMap: React.FC<PulseMapProps> = ({
  level,
  parentPlaceId,
  parentDistrictId,
  parentLabel,
  parentFormattedValue,
  areas,
  measure,
  onMeasureChange,
  showProgrammeSwitch,
  activeProgramme,
  onProgrammeChange,
  highlightedId,
  onHoverArea,
  onSelectArea,
  is3D,
  onToggle3D,
  rightPaddingPx,
  floatingCard,
  reopenCardControl,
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
        const vis = getStatusVisuals(area);
        const valueLine =
          measure === 'flags'
            ? area.flagCount > 0
              ? `${area.statusSymbol} ${area.flagCount}`
              : '✓ None'
            : area.statusSymbol
            ? `${area.statusSymbol} ${area.formattedValue}`
            : area.formattedValue;
        return {
          type: 'Feature' as const,
          id: area.id,
          geometry: shape.geometry,
          properties: {
            areaId: area.id,
            label: area.label,
            formattedValue: area.formattedValue,
            drillPlace: area.drillPlace ?? '',
            fillColor: vis.fillColor,
            strokeColor: vis.strokeColor,
            textColor: vis.textColor,
            isDashed: vis.isDashed,
            highlighted: highlightedId === area.id,
            displayText: `${area.label}\n${valueLine}`,
          },
        };
      });

    const polygonLabelFeatures = polygonFeatures
      .map((pf) => {
        const area = areaById.get(pf.properties.areaId);
        if (!area) return null;
        const center = area.coordinates ?? SHAPE_CENTER[area.id];
        if (!center) return null;
        return {
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: center,
          },
          properties: {
            areaId: area.id,
            displayText: pf.properties.displayText,
            textColor: pf.properties.textColor,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const maxScaleRef = Math.max(
      1,
      ...areas.map((a) =>
        measure === 'unreached' && a.isUnreached
          ? a.estimateCount ?? 0
          : a.enrolledCount
      )
    );

    const pointFeatures = !showPolygons
      ? areas
          .filter((a) => a.coordinates !== null)
          .map((area) => {
            const vis = getStatusVisuals(area);
            const radius = getCircleRadius(area, maxScaleRef, measure);
            const isHighlighted = highlightedId === area.id;
            const valueText = area.isUnreached
              ? measure === 'unreached'
                ? `${area.formattedValue} (Estimate)`
                : 'Estimate'
              : measure === 'flags'
              ? area.flagCount > 0
                ? `${area.statusSymbol} ${area.flagCount}`
                : '✓ None'
              : area.statusSymbol
              ? `${area.statusSymbol} ${area.formattedValue}`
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
                fillColor: vis.fillColor,
                strokeColor: vis.strokeColor,
                textColor: vis.textColor,
                isDashed: vis.isDashed,
                circleRadius: radius,
                dashedIconScale: (radius * 2 + 4) / 96,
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
  }, [areas, measure, highlightedId, level, parentDistrictId, showPolygons]);

  useEffect(() => {
    if (!containerRef.current || !detectWebGLSupport()) return;

    let styleHasLoaded = false;

    try {
      const map = new MapLibreMap({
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

      map.addControl(new NavigationControl({ showCompass: false }), 'bottom-left');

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
          if (!map.hasImage('pulse-dashed-ring')) {
            map.addImage('pulse-dashed-ring', createDashedCircleData(), { pixelRatio: 2 });
          }

          const layers = map.getStyle().layers ?? [];
          let labelLayerId: string | undefined;
          let styleTextFont: string[] = ['Noto Sans Regular'];
          for (const layer of layers) {
            if (layer.type === 'symbol') {
              if (!labelLayerId) labelLayerId = layer.id;
              const tf = (layer as { layout?: Record<string, unknown> }).layout?.['text-font'];
              if (Array.isArray(tf) && tf.every((x) => typeof x === 'string')) {
                styleTextFont = tf as string[];
                break;
              }
            }
          }

          if (!map.getSource('openfreemap-buildings')) {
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
                'line-opacity': 0.75,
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
                'fill-opacity': [
                  'case',
                  ['boolean', ['get', 'highlighted'], false],
                  0.92,
                  ['boolean', ['get', 'isDashed'], false],
                  0.45,
                  0.78,
                ],
              },
            },
            labelLayerId
          );
          map.addLayer(
            {
              id: 'pulse-polygons-border-solid',
              type: 'line',
              source: 'pulse-polygons',
              filter: ['!', ['boolean', ['get', 'isDashed'], false]],
              paint: {
                'line-color': [
                  'case',
                  ['boolean', ['get', 'highlighted'], false],
                  STROKE_ACTIVE,
                  ['get', 'strokeColor'],
                ],
                'line-width': ['case', ['boolean', ['get', 'highlighted'], false], 2.8, 1.6],
              },
            },
            labelLayerId
          );
          map.addLayer(
            {
              id: 'pulse-polygons-border-dashed',
              type: 'line',
              source: 'pulse-polygons',
              filter: ['boolean', ['get', 'isDashed'], false],
              paint: {
                'line-color': [
                  'case',
                  ['boolean', ['get', 'highlighted'], false],
                  STROKE_ACTIVE,
                  ['get', 'strokeColor'],
                ],
                'line-width': ['case', ['boolean', ['get', 'highlighted'], false], 2.5, 1.5],
                'line-dasharray': [3, 2],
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
              'text-font': styleTextFont,
              'text-size': 11,
              'text-line-height': 1.2,
              'text-justify': 'center',
              'text-allow-overlap': true,
              'text-ignore-placement': true,
            },
            paint: {
              'text-color': ['get', 'textColor'],
              'text-halo-color': '#FCFBF8',
              'text-halo-width': 1.8,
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
              'circle-opacity': ['case', ['boolean', ['get', 'isDashed'], false], 0.72, 0.94],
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
                ['boolean', ['get', 'isDashed'], false],
                0,
                2,
              ],
            },
          });
          map.addLayer({
            id: 'pulse-points-dashed-ring',
            type: 'symbol',
            source: 'pulse-points',
            filter: ['boolean', ['get', 'isDashed'], false],
            layout: {
              'icon-image': 'pulse-dashed-ring',
              'icon-size': ['get', 'dashedIconScale'],
              'icon-allow-overlap': true,
            },
          });
          map.addLayer({
            id: 'pulse-points-labels',
            type: 'symbol',
            source: 'pulse-points',
            layout: {
              'text-field': ['get', 'displayText'],
              'text-font': styleTextFont,
              'text-size': 11,
              'text-line-height': 1.2,
              'text-offset': [0, 1.6],
              'text-anchor': 'top',
              'text-allow-overlap': true,
              'text-ignore-placement': true,
            },
            paint: {
              'text-color': ['get', 'textColor'],
              'text-halo-color': '#FCFBF8',
              'text-halo-width': 1.8,
            },
          });

          const handleHover = (layerId: string) => {
            map.on('mousemove', layerId, (e: MapLayerMouseEvent) => {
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

            map.on('click', layerId, (e: MapLayerMouseEvent) => {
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
      duration: 400,
    });
  }, [is3D, isCentreLevel, mapLoaded]);

  // Fit bounds with right camera padding equal to the 320px floating card when open
  const areaCoordsKey = areas
    .map((a) => `${a.id}:${a.coordinates?.join(',') ?? ''}`)
    .join('|');

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const padding = {
      top: 40,
      bottom: 40,
      left: 36,
      right: rightPaddingPx,
    };

    if (level === 'india') {
      map.fitBounds(
        [
          [OPERATING_STATES_BBOX[0], OPERATING_STATES_BBOX[1]],
          [OPERATING_STATES_BBOX[2], OPERATING_STATES_BBOX[3]],
        ],
        { padding, maxZoom: 6.2, pitch: 0, bearing: 0, duration: 450 }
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
        { padding, maxZoom: 7.8, pitch: 0, bearing: 0, duration: 450 }
      );
      return;
    }

    if (level === 'district' && parentPlaceId && SHAPE_BBOX[parentPlaceId]) {
      const b = [...SHAPE_BBOX[parentPlaceId]] as [number, number, number, number];
      for (const a of areasRef.current) {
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
        { padding, maxZoom: 9.8, pitch: 0, bearing: 0, duration: 450 }
      );
      return;
    }

    if (level === 'block') {
      const pts = areasRef.current
        .map((a) => a.coordinates)
        .filter((c): c is [number, number] => c !== null);
      if (pts.length === 1) {
        map.flyTo({ center: pts[0], zoom: 11.4, padding, pitch: 0, bearing: 0, duration: 450 });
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
          { padding, maxZoom: 12.2, pitch: 0, bearing: 0, duration: 450 }
        );
      }
      return;
    }

    if (isCentreLevel) {
      const pt = areasRef.current[0]?.coordinates;
      if (pt) {
        map.flyTo({
          center: pt,
          zoom: 14.4,
          padding,
          pitch: is3D ? 55 : 0,
          bearing: is3D ? -20 : 0,
          duration: 450,
        });
      }
    }
  }, [level, parentPlaceId, areaCoordsKey, isCentreLevel, is3D, mapLoaded, rightPaddingPx]);

  const activeHoveredRow =
    hoveredTooltip?.area ??
    (highlightedId ? areas.find((a) => a.id === highlightedId) ?? null : null);

  return (
    <div
      data-testid="pulse-map-panel"
      className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] overflow-hidden flex flex-col w-full"
    >
      {/* Top Toolbar: Measure selector + Shared programme switch + Centre-only 3D toggle */}
      <div className="px-3 py-2 border-b border-[#E5DFD3] bg-[#F7F4ED] flex flex-wrap items-center justify-between gap-2">
        <div
          role="radiogroup"
          aria-label="Map measure"
          className="flex flex-wrap items-center gap-1"
        >
          {MEASURE_OPTIONS.map((opt) => {
            const active = measure === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`measure-${opt.id}`}
                onClick={() => onMeasureChange(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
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

        <div className="flex items-center gap-2 flex-wrap">
          {showProgrammeSwitch && (measure === 'success' || measure === 'cost') && (
            <div
              role="group"
              aria-label="Programme"
              className="inline-flex items-center rounded-md border border-[#E5DFD3] bg-[#FCFBF8] p-0.5 text-[11px]"
            >
              <button
                type="button"
                data-testid="map-programme-micro"
                onClick={() => onProgrammeChange('micro-skilling')}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  activeProgramme === 'micro-skilling'
                    ? 'bg-[#0B4A7D] text-white'
                    : 'text-[#48443D] hover:text-[#181D24]'
                }`}
              >
                Micro-skilling
              </button>
              <button
                type="button"
                data-testid="map-programme-literacy"
                onClick={() => onProgrammeChange('literacy')}
                className={`px-2 py-0.5 rounded font-medium cursor-pointer transition-colors ${
                  activeProgramme === 'literacy'
                    ? 'bg-[#0B4A7D] text-white'
                    : 'text-[#48443D] hover:text-[#181D24]'
                }`}
              >
                Literacy
              </button>
            </div>
          )}

          {isCentreLevel && (
            <button
              type="button"
              data-testid="pulse-map-3d-toggle"
              aria-pressed={is3D}
              onClick={onToggle3D}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap flex items-center gap-1 border transition-colors cursor-pointer ${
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
      </div>

      {/* Full-width Tall Map Canvas + Floating Right Card */}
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

        {/* Hover Tooltip (top-left of canvas so never obscured by right card) */}
        {!tileError && activeHoveredRow && (
          <div
            data-testid="pulse-map-tooltip"
            className="pointer-events-none absolute top-3 left-3 z-10 w-56 rounded-lg bg-[#FCFBF8]/96 border border-[#D5CEC0] shadow-md px-3 py-2 text-xs space-y-0.5"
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
            <div className="text-sm tabular-nums">
              <span className={getStatusBadgeClass(activeHoveredRow.statusTone)}>
                {activeHoveredRow.statusSymbol && (
                  <span aria-hidden="true">{activeHoveredRow.statusSymbol}</span>
                )}
                <span>{activeHoveredRow.formattedValue}</span>
              </span>
            </div>
            <div className="text-[11px] text-[#48443D] tabular-nums">
              {activeHoveredRow.countDetail}
            </div>
            <div className="text-[10px] text-[#646058] tabular-nums pt-0.5 border-t border-[#E5DFD3]">
              {parentLabel}: {parentFormattedValue}
            </div>
          </div>
        )}

        {/* Desktop Floating 320px Card (right) OR Reopen Pill */}
        {floatingCard && (
          <div className="hidden lg:block absolute top-3 right-3 bottom-3 z-20 pointer-events-none">
            <div className="pointer-events-auto h-full flex items-start">{floatingCard}</div>
          </div>
        )}
        {!floatingCard && reopenCardControl && (
          <div className="absolute top-3 right-3 z-20">{reopenCardControl}</div>
        )}
      </div>

      {/* Status-only Legend (Section 10) */}
      <div
        data-testid="pulse-map-legend"
        className="px-3 py-2 border-t border-[#E5DFD3] bg-[#FCFBF8] flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)] font-medium">
            <span aria-hidden="true">▼</span>
            <span>limit broken</span>
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)] font-medium">
            <span aria-hidden="true">●</span>
            <span>worth a look</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#48443D]">
            <span
              className="w-3 h-3 rounded-xs border"
              style={{
                backgroundColor: STATUS_COLORS.neutralFill,
                borderColor: STATUS_COLORS.neutralStroke,
              }}
            />
            <span>no colour: on track</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#646058]">
            <span
              className="w-3 h-3 rounded-xs border border-dashed"
              style={{
                backgroundColor: STATUS_COLORS.mutedFill,
                borderColor: STATUS_COLORS.mutedStroke,
              }}
            />
            <span>Too few / No programme here</span>
          </span>
        </div>

        {!showPolygons && (
          <span className="inline-flex items-center gap-1 text-[#646058]">
            <span
              className="w-2.5 h-2.5 rounded-full border"
              style={{
                backgroundColor: STATUS_COLORS.neutralFill,
                borderColor: STATUS_COLORS.neutralStroke,
              }}
            />
            <span>Circle area: enrolled</span>
          </span>
        )}
      </div>
    </div>
  );
};
