import React, { useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ASSETS } from '../config/assets';
import { QuestDef, ResolvedQuestStep } from '../data/questsData';
import { CanvasPinsOverlay, PinTapPayload } from '../map/canvasPinsLayer';
import { ClusterNode } from '../map/clusterer';
import { createLeonidaPMTilesLayer } from '../map/pmtilesLayer';
import { Lang, MapPoint, MapTheme, RawRegion, ScaleOverlayState } from '../types/map';
import { MAP_CONSTANTS } from '../utils/coords';

export interface LeonidaMapHandle {
  flyToPoint: (lat: number, lng: number, zoom?: number) => void;
  fitBounds: (coords: [number, number][]) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetViceCity: () => void;
  getCenter: () => { lat: number; lng: number };
  getZoom: () => number;
}

export interface ActiveQuestMapState {
  quest: QuestDef;
  steps: ResolvedQuestStep[];
  activeStepIndex: number;
}

interface LeonidaMapViewProps {
  theme: MapTheme;
  lang: Lang;
  points: MapPoint[];
  regions: RawRegion[];
  showRegions: boolean;
  collected: Set<string>;
  selectedUid: string | null;
  routePoints: MapPoint[];
  activeQuest?: ActiveQuestMapState | null;
  clustering: boolean;
  isMobile: boolean;
  initialView?: { lat: number; lng: number; uiZoom: number };
  scaleOverlay: ScaleOverlayState;
  onUpdateScaleCenter: (which: 'gtaV' | 'gtaIV', center: [number, number]) => void;
  onSelectPoint: (payload: PinTapPayload) => void;
  onSelectQuestStep?: (stepIndex: number) => void;
  onEmptyTap: () => void;
  onRequestCustomPin: (lat: number, lng: number) => void;
  onZoomChange: (uiZoom: number) => void;
  onViewMoveEnd?: (lat: number, lng: number, uiZoom: number) => void;
}

export const LeonidaMapView = React.forwardRef<LeonidaMapHandle, LeonidaMapViewProps>(
  (
    {
      theme,
      lang,
      points,
      regions,
      showRegions,
      collected,
      selectedUid,
      routePoints,
      activeQuest,
      clustering,
      isMobile,
      initialView,
      scaleOverlay,
      onUpdateScaleCenter,
      onSelectPoint,
      onSelectQuestStep,
      onEmptyTap,
      onRequestCustomPin,
      onZoomChange,
      onViewMoveEnd,
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const baseOverlayRef = useRef<L.ImageOverlay | null>(null);
    const pmtilesLayerRef = useRef<L.GridLayer | null>(null);
    const currentLayerModeRef = useRef<'night' | 'day' | null>(null);
    const pinsOverlayRef = useRef<CanvasPinsOverlay | null>(null);
    const regionsLayerGroupRef = useRef<L.LayerGroup | null>(null);
    const routeLineRef = useRef<L.Polyline | null>(null);
    const routeGlowLineRef = useRef<L.Polyline | null>(null);
    const questLayerGroupRef = useRef<L.LayerGroup | null>(null);
    const gtaVMarkerRef = useRef<L.Marker | null>(null);
    const gtaIVMarkerRef = useRef<L.Marker | null>(null);

    const callbacksRef = useRef({
      onSelectPoint,
      onSelectQuestStep,
      onEmptyTap,
      onRequestCustomPin,
      onZoomChange,
      onUpdateScaleCenter,
      onViewMoveEnd,
    });
    callbacksRef.current = {
      onSelectPoint,
      onSelectQuestStep,
      onEmptyTap,
      onRequestCustomPin,
      onZoomChange,
      onUpdateScaleCenter,
      onViewMoveEnd,
    };

    useImperativeHandle(ref, () => ({
      flyToPoint(lat: number, lng: number, targetZoom?: number) {
        const map = mapRef.current;
        if (!map) return;
        const z = targetZoom ?? Math.max(map.getZoom(), 6);
        // On mobile, offset slightly downward so bottom sheet in peek mode doesn't cover the pin
        if (isMobile) {
          const targetPt = map.project([lat, lng], z);
          const shiftedPt = L.point(targetPt.x, targetPt.y + 55);
          const shiftedLatLng = map.unproject(shiftedPt, z);
          map.flyTo(shiftedLatLng, z, { duration: 0.45 });
        } else {
          map.flyTo([lat, lng], z, { duration: 0.45 });
        }
      },
      fitBounds(coords: [number, number][]) {
        const map = mapRef.current;
        if (!map || coords.length === 0) return;
        if (coords.length === 1) {
          map.flyTo(coords[0], 6, { duration: 0.45 });
          return;
        }
        const bounds = L.latLngBounds(coords);
        map.fitBounds(bounds, {
          padding: isMobile ? [54, 96] : [80, 90],
          maxZoom: 6,
          animate: true,
        });
      },
      zoomIn() {
        mapRef.current?.zoomIn(1);
      },
      zoomOut() {
        mapRef.current?.zoomOut(1);
      },
      resetViceCity() {
        mapRef.current?.flyTo(MAP_CONSTANTS.INITIAL_CENTER, MAP_CONSTANTS.INITIAL_ZOOM, {
          duration: 0.5,
        });
      },
      getCenter() {
        const c = mapRef.current?.getCenter();
        return c ? { lat: c.lat, lng: c.lng } : { lat: -132, lng: 160 };
      },
      getZoom() {
        return (mapRef.current?.getZoom() ?? 4) + MAP_CONSTANTS.UI_ZOOM_OFFSET;
      },
    }));

    // Initialize Leaflet Map once
    useEffect(() => {
      const el = containerRef.current;
      if (!el || mapRef.current) return;

      const map = L.map(el, {
        crs: L.CRS.Simple,
        minZoom: MAP_CONSTANTS.MIN_ZOOM,
        maxZoom: MAP_CONSTANTS.MAX_ZOOM,
        zoomSnap: 1,
        zoomDelta: 1,
        wheelDebounceTime: 40,
        wheelPxPerZoomLevel: 90,
        zoomControl: false,
        attributionControl: false,
        preferCanvas: true,
        maxBounds: MAP_CONSTANTS.MAX_BOUNDS,
        maxBoundsViscosity: 0.75,
      });

      const initLat = initialView ? initialView.lat : MAP_CONSTANTS.INITIAL_CENTER[0];
      const initLng = initialView ? initialView.lng : MAP_CONSTANTS.INITIAL_CENTER[1];
      const initZoom = initialView
        ? Math.min(
            MAP_CONSTANTS.MAX_ZOOM,
            Math.max(MAP_CONSTANTS.MIN_ZOOM, initialView.uiZoom - MAP_CONSTANTS.UI_ZOOM_OFFSET),
          )
        : MAP_CONSTANTS.INITIAL_ZOOM;

      map.setView([initLat, initLng], initZoom, { animate: false });
      mapRef.current = map;

      regionsLayerGroupRef.current = L.layerGroup().addTo(map);
      questLayerGroupRef.current = L.layerGroup().addTo(map);

      const pinsOverlay = new CanvasPinsOverlay(map, {
        onSelectPoint: (payload) => callbacksRef.current.onSelectPoint(payload),
        onSelectCluster: (cluster: ClusterNode) => {
          const nextZoom = Math.min(MAP_CONSTANTS.MAX_ZOOM, map.getZoom() + 2);
          map.flyTo([cluster.lat, cluster.lng], nextZoom, { duration: 0.38 });
        },
        onEmptyMapTap: () => callbacksRef.current.onEmptyTap(),
      });
      pinsOverlayRef.current = pinsOverlay;

      const handleZoom = () => {
        callbacksRef.current.onZoomChange(map.getZoom() + MAP_CONSTANTS.UI_ZOOM_OFFSET);
      };
      const handleMoveEnd = () => {
        const c = map.getCenter();
        callbacksRef.current.onViewMoveEnd?.(
          c.lat,
          c.lng,
          map.getZoom() + MAP_CONSTANTS.UI_ZOOM_OFFSET,
        );
      };
      map.on('zoomend', handleZoom);
      map.on('moveend zoomend', handleMoveEnd);
      handleZoom();

      const inMapBounds = (lat: number, lng: number) =>
        lat <= 0 && lat >= -256 && lng >= 0 && lng <= 256;

      // Cross-platform iOS Safari + Android single-finger long-press (520ms)
      let touchTimer: ReturnType<typeof setTimeout> | null = null;
      let touchStartPt: { x: number; y: number } | null = null;
      let lastTouchLongPress = 0;

      const clearTouchTimer = () => {
        if (touchTimer) {
          clearTimeout(touchTimer);
          touchTimer = null;
        }
        touchStartPt = null;
      };

      const onTouchStart = (ev: TouchEvent) => {
        if (ev.touches.length !== 1) {
          clearTouchTimer();
          return;
        }
        const target = ev.target as HTMLElement | null;
        if (target?.closest('button, a, input, select, textarea, .ui-overlay, .g6-region-pill')) {
          clearTouchTimer();
          return;
        }
        const t = ev.touches[0];
        touchStartPt = { x: t.clientX, y: t.clientY };
        const rect = el.getBoundingClientRect();
        const relPt = L.point(t.clientX - rect.left, t.clientY - rect.top);

        touchTimer = setTimeout(() => {
          touchTimer = null;
          lastTouchLongPress = performance.now();
          const latlng = map.containerPointToLatLng(relPt);
          if (inMapBounds(latlng.lat, latlng.lng)) {
            navigator.vibrate?.(25);
            callbacksRef.current.onRequestCustomPin(latlng.lat, latlng.lng);
          }
        }, 520);
      };

      const onTouchMove = (ev: TouchEvent) => {
        if (!touchStartPt || ev.touches.length !== 1) {
          clearTouchTimer();
          return;
        }
        const t = ev.touches[0];
        if (Math.hypot(t.clientX - touchStartPt.x, t.clientY - touchStartPt.y) > 9) {
          clearTouchTimer();
        }
      };

      el.addEventListener('touchstart', onTouchStart, { passive: true });
      el.addEventListener('touchmove', onTouchMove, { passive: true });
      el.addEventListener('touchend', clearTouchTimer, { passive: true });
      el.addEventListener('touchcancel', clearTouchTimer, { passive: true });

      // Desktop right-click creates a personal custom pin (deduped against touch long-press)
      map.on('contextmenu', (e: L.LeafletMouseEvent) => {
        if (performance.now() - lastTouchLongPress < 700) return;
        if (inMapBounds(e.latlng.lat, e.latlng.lng)) {
          callbacksRef.current.onRequestCustomPin(e.latlng.lat, e.latlng.lng);
        }
      });

      return () => {
        clearTouchTimer();
        el.removeEventListener('touchstart', onTouchStart);
        el.removeEventListener('touchmove', onTouchMove);
        el.removeEventListener('touchend', clearTouchTimer);
        el.removeEventListener('touchcancel', clearTouchTimer);
        pinsOverlay.destroy();
        pinsOverlayRef.current = null;
        map.remove();
        mapRef.current = null;
        currentLayerModeRef.current = null;
      };
    }, []);

    // Switch Day / Night base overlay + PMTiles archive when needed
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;

      const targetMode: 'night' | 'day' = theme === 'day' ? 'day' : 'night';
      if (currentLayerModeRef.current === targetMode) return;
      currentLayerModeRef.current = targetMode;

      if (baseOverlayRef.current) {
        baseOverlayRef.current.remove();
      }
      if (pmtilesLayerRef.current) {
        pmtilesLayerRef.current.remove();
      }

      const baseUrl = targetMode === 'day' ? ASSETS.baseDayWebp : ASSETS.baseNightWebp;
      const pmtilesUrl = targetMode === 'day' ? ASSETS.pmtilesDay : ASSETS.pmtilesNight;

      baseOverlayRef.current = L.imageOverlay(baseUrl, MAP_CONSTANTS.BASE_BOUNDS, {
        interactive: false,
        pane: 'tilePane',
        zIndex: 1,
      }).addTo(map);

      pmtilesLayerRef.current = createLeonidaPMTilesLayer(pmtilesUrl).addTo(map);
    }, [theme]);

    // Sync Canvas markers state
    useEffect(() => {
      pinsOverlayRef.current?.updateState({
        points,
        collected,
        selectedUid,
        routePoints,
        clustering,
        isMobile,
      });
    }, [points, collected, selectedUid, routePoints, clustering, isMobile]);

    // Sync TSP Route polyline
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;

      if (routeLineRef.current) {
        routeLineRef.current.remove();
        routeLineRef.current = null;
      }
      if (routeGlowLineRef.current) {
        routeGlowLineRef.current.remove();
        routeGlowLineRef.current = null;
      }

      if (routePoints.length >= 2) {
        const latlngs = routePoints.map((p) => [p.lat, p.lng] as [number, number]);
        routeGlowLineRef.current = L.polyline(latlngs, {
          color: '#06b6d4',
          weight: 7,
          opacity: 0.22,
          interactive: false,
        }).addTo(map);

        routeLineRef.current = L.polyline(latlngs, {
          color: '#22d3ee',
          weight: 2.6,
          opacity: 0.92,
          dashArray: '8 7',
          interactive: false,
        }).addTo(map);
      }
    }, [routePoints]);

    // Sync Active Quest Route Polyline & Numbered Step Pins
    useEffect(() => {
      const group = questLayerGroupRef.current;
      if (!group) return;
      group.clearLayers();
      if (!activeQuest || activeQuest.steps.length === 0) return;

      const { quest, steps, activeStepIndex } = activeQuest;
      if (steps.length >= 2) {
        const latlngs = steps.map((s) => [s.lat, s.lng] as [number, number]);
        L.polyline(latlngs, {
          color: quest.color,
          weight: 6.5,
          opacity: 0.24,
          interactive: false,
        }).addTo(group);

        L.polyline(latlngs, {
          color: quest.color,
          weight: 2.6,
          opacity: 0.95,
          dashArray: '8 7',
          interactive: false,
        }).addTo(group);
      }

      steps.forEach((st, idx) => {
        const isCurrent = idx === activeStepIndex;
        const isDone = collected.has(st.storeId);
        const icon = L.divIcon({
          className: 'g6-qstep-wrap',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          html: `<button type="button" class="g6-qstep-pin ${isCurrent ? 'current' : ''} ${
            isDone ? 'done' : ''
          }" style="--qcol:${quest.color}">${isDone ? '✓' : idx + 1}</button>`,
        });

        const marker = L.marker([st.lat, st.lng], {
          icon,
          zIndexOffset: isCurrent ? 1200 : 800 + idx,
        });
        marker.on('click', () => {
          callbacksRef.current.onSelectQuestStep?.(idx);
        });
        marker.addTo(group);
      });
    }, [activeQuest, collected]);

    // Sync District / Region labels according to zoom & toggle
    useEffect(() => {
      const map = mapRef.current;
      const group = regionsLayerGroupRef.current;
      if (!map || !group) return;

      const renderRegions = () => {
        group.clearLayers();
        if (!showRegions) return;
        const z = map.getZoom();

        for (const reg of regions) {
          const visible =
            reg.tier === 1 ? z >= 2 && z <= 5 : z >= 4 && z <= 7;
          if (!visible) continue;

          const label = lang === 'ru' ? reg.ru : reg.en;
          const icon = L.divIcon({
            className: 'g6-region-marker-wrap',
            html: `<button type="button" class="g6-region-pill tier-${reg.tier}">${label}</button>`,
            iconSize: [0, 0],
          });

          const marker = L.marker([reg.lat, reg.lng], {
            icon,
            interactive: true,
          });
          marker.on('click', () => {
            map.flyTo([reg.lat, reg.lng], reg.tier === 1 ? 5 : 6, { duration: 0.45 });
          });
          group.addLayer(marker);
        }
      };

      renderRegions();
      map.on('zoomend', renderRegions);
      return () => {
        map.off('zoomend', renderRegions);
      };
    }, [regions, showRegions, lang]);

    // Sync Draggable GTA V / GTA IV 1:1 Scale Overlays
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;

      const updateScaleMarker = (
        enabled: boolean,
        which: 'gtaV' | 'gtaIV',
        center: [number, number],
        size: { w: number; h: number },
        imgUrl: string,
        markerRef: React.MutableRefObject<L.Marker | null>,
      ) => {
        if (!enabled) {
          if (markerRef.current) {
            markerRef.current.remove();
            markerRef.current = null;
          }
          return;
        }

        const updateIconSize = () => {
          if (!markerRef.current) return;
          const scale = Math.pow(2, map.getZoom());
          const pxW = size.w * scale;
          const pxH = size.h * scale;
          markerRef.current.setIcon(
            L.divIcon({
              className: 'gta-scale-compare-icon',
              iconSize: [pxW, pxH],
              iconAnchor: [pxW / 2, pxH / 2],
              html: `<div class="scale-overlay-box" style="width:${pxW}px;height:${pxH}px;opacity:${scaleOverlay.opacity}">
                <img src="${imgUrl}" alt="${which}" draggable="false" />
                <span class="scale-overlay-tag">${which === 'gtaV' ? 'GTA V (1:1)' : 'GTA IV (1:1)'}</span>
              </div>`,
            }),
          );
        };

        if (!markerRef.current) {
          const m = L.marker(center, { draggable: true, zIndexOffset: -200 }).addTo(map);
          m.on('dragend', () => {
            const pos = m.getLatLng();
            callbacksRef.current.onUpdateScaleCenter(which, [pos.lat, pos.lng]);
          });
          markerRef.current = m;
        } else {
          markerRef.current.setLatLng(center);
        }

        updateIconSize();
      };

      updateScaleMarker(
        scaleOverlay.gtaV,
        'gtaV',
        scaleOverlay.gtaVCenter,
        MAP_CONSTANTS.GTAV_SIZE,
        ASSETS.compareGtaVWebp,
        gtaVMarkerRef,
      );
      updateScaleMarker(
        scaleOverlay.gtaIV,
        'gtaIV',
        scaleOverlay.gtaIVCenter,
        MAP_CONSTANTS.GTAIV_SIZE,
        ASSETS.compareGtaIVWebp,
        gtaIVMarkerRef,
      );

      const handleZoomResize = () => {
        if (gtaVMarkerRef.current) {
          const scale = Math.pow(2, map.getZoom());
          const pxW = MAP_CONSTANTS.GTAV_SIZE.w * scale;
          const pxH = MAP_CONSTANTS.GTAV_SIZE.h * scale;
          gtaVMarkerRef.current.setIcon(
            L.divIcon({
              className: 'gta-scale-compare-icon',
              iconSize: [pxW, pxH],
              iconAnchor: [pxW / 2, pxH / 2],
              html: `<div class="scale-overlay-box" style="width:${pxW}px;height:${pxH}px;opacity:${scaleOverlay.opacity}">
                <img src="${ASSETS.compareGtaVWebp}" alt="GTA V" draggable="false" />
                <span class="scale-overlay-tag">GTA V (1:1)</span>
              </div>`,
            }),
          );
        }
        if (gtaIVMarkerRef.current) {
          const scale = Math.pow(2, map.getZoom());
          const pxW = MAP_CONSTANTS.GTAIV_SIZE.w * scale;
          const pxH = MAP_CONSTANTS.GTAIV_SIZE.h * scale;
          gtaIVMarkerRef.current.setIcon(
            L.divIcon({
              className: 'gta-scale-compare-icon',
              iconSize: [pxW, pxH],
              iconAnchor: [pxW / 2, pxH / 2],
              html: `<div class="scale-overlay-box" style="width:${pxW}px;height:${pxH}px;opacity:${scaleOverlay.opacity}">
                <img src="${ASSETS.compareGtaIVWebp}" alt="GTA IV" draggable="false" />
                <span class="scale-overlay-tag">GTA IV (1:1)</span>
              </div>`,
            }),
          );
        }
      };

      map.on('zoomend', handleZoomResize);
      return () => {
        map.off('zoomend', handleZoomResize);
      };
    }, [scaleOverlay]);

    return (
      <div className={`leonida-map-wrap theme-${theme}`}>
        <div ref={containerRef} className="leonida-leaflet-root" />
      </div>
    );
  },
);
