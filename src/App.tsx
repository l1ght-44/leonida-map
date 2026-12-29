import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  Contrast,
  Download,
  Eye,
  EyeOff,
  Gamepad2,
  GitBranch,
  Layers,
  Map as MapIcon,
  MapPinPlus,
  Minus,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Route,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { CheatsView } from './components/CheatsView';
import { ChecklistView } from './components/ChecklistView';
import { CustomPinModal } from './components/CustomPinModal';
import { EndingsView } from './components/EndingsView';
import { FilterSheet } from './components/FilterSheet';
import { HorizontalScroller } from './components/HorizontalScroller';
import { LayersPopover } from './components/LayersPopover';
import { LeonidaMapHandle, LeonidaMapView } from './components/LeonidaMapView';
import { MarkerSheet } from './components/MarkerSheet';
import { ProgressModal } from './components/ProgressModal';
import { QuestOverlayBar } from './components/QuestOverlayBar';
import { QuestsView } from './components/QuestsView';
import { RandomEventsModal } from './components/RandomEventsModal';
import { RouteBar } from './components/RouteBar';
import { SearchSheet } from './components/SearchSheet';
import { VehiclesView } from './components/VehiclesView';
import { CompletionMilestone } from './data/checklistData';
import { QUEST_BY_ID, resolveQuestSteps } from './data/questsData';
import { PinTapPayload } from './map/canvasPinsLayer';
import {
  CustomPin,
  FilterState,
  Lang,
  MapPoint,
  MapTheme,
  NormalizedDataset,
  RawRegion,
  ScaleOverlayState,
} from './types/map';
import { customPinToMapPoint, loadLeonidaDataset } from './utils/dataLoader';
import {
  applyPresetToFilter,
  createInitialFilterState,
  formatPresetLabel,
  PRESETS,
} from './utils/presets';
import { loadSettings, saveSettings } from './utils/storage';
import {
  buildEasterEggGroups,
  buildRandomEventGroups,
  EASTER_EGG_CAT_ID,
  normalizeEventTitleKey,
  RANDOM_EVENT_CAT_ID,
} from './utils/randomEvents';
import { useLeonidaSync } from './utils/syncClient';
import { buildOptimalRoute } from './utils/tsp';
import { usePwaInstall } from './utils/usePwaInstall';

type AppTab = 'map' | 'quests' | 'vehicles' | 'checklist' | 'endings' | 'cheats';

function useIsMobile(breakpoint = 960): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false,
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [breakpoint]);

  return isMobile;
}

interface ParsedHash {
  lat?: number;
  lng?: number;
  uiZoom?: number;
  pointUid?: string;
  tab?: AppTab;
}

function parseUrlHash(): ParsedHash {
  try {
    const raw = window.location.hash.replace(/^#/, '');
    if (!raw) return {};
    const params = new URLSearchParams(raw);
    const z = params.get('z');
    const lat = params.get('lat');
    const lng = params.get('lng');
    const p = params.get('p');
    const t = params.get('tab');

    const out: ParsedHash = {};
    if (z !== null && Number.isFinite(Number(z))) out.uiZoom = Number(z);
    if (lat !== null && Number.isFinite(Number(lat))) out.lat = Number(lat);
    if (lng !== null && Number.isFinite(Number(lng))) out.lng = Number(lng);
    if (p) out.pointUid = p;
    if (
      t === 'map' ||
      t === 'quests' ||
      t === 'vehicles' ||
      t === 'checklist' ||
      t === 'endings' ||
      t === 'cheats'
    ) {
      out.tab = t;
    }
    return out;
  } catch {
    return {};
  }
}

export const App: React.FC = () => {
  const isMobile = useIsMobile(960);
  const mapRef = useRef<LeonidaMapHandle | null>(null);

  const initialHash = useMemo(() => parseUrlHash(), []);
  const viewRef = useRef<{ lat: number; lng: number; uiZoom: number }>({
    lat: initialHash.lat ?? -132,
    lng: initialHash.lng ?? 160,
    uiZoom: initialHash.uiZoom ?? 12,
  });
  const hashRestoredRef = useRef(false);

  const [dataset, setDataset] = useState<NormalizedDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const initialSettings = useMemo(() => loadSettings(), []);
  const [lang, setLang] = useState<Lang>(initialSettings.lang);
  const [theme, setTheme] = useState<MapTheme>(initialSettings.theme);
  const [mobileTopOffset, setMobileTopOffset] = useState<number>(
    initialSettings.mobileTopOffset ?? 38,
  );
  const [topMenuHidden, setTopMenuHidden] = useState<boolean>(
    Boolean(initialSettings.topMenuHidden ?? initialSettings.mobileTopHidden),
  );
  const [sideMenuHidden, setSideMenuHidden] = useState<boolean>(
    Boolean(initialSettings.sideMenuHidden ?? initialSettings.mobileSideHidden),
  );
  const [uiZoom, setUiZoom] = useState<number>(initialHash.uiZoom ?? 12);
  const [activeTab, setActiveTab] = useState<AppTab>(initialHash.tab ?? 'map');

  const [filters, setFilters] = useState<FilterState>(() => {
    const base = createInitialFilterState();
    return {
      ...base,
      clustering: initialSettings.clustering,
      hideCollected: initialSettings.hideCollected,
      showRegions: initialSettings.showRegions,
    };
  });

  // Real-Time PC <-> Phone CRDT Sync Engine & PWA Install Hook
  const sync = useLeonidaSync(isMobile);
  const pwa = usePwaInstall();

  // UI Overlays state
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [groupedModalKind, setGroupedModalKind] = useState<'events' | 'eggs' | null>(null);
  const [progressInitialTab, setProgressInitialTab] = useState<'sync' | 'progress'>('sync');
  const [progressFocusHidden, setProgressFocusHidden] = useState(false);
  const [undoHideToast, setUndoHideToast] = useState<{ uid: string; title: string } | null>(null);
  const undoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingCustomCoords, setPendingCustomCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  // Selected Marker & Nearby stack
  const [selectedPoint, setSelectedPoint] = useState<MapPoint | null>(null);
  const [nearbyPoints, setNearbyPoints] = useState<MapPoint[]>([]);

  // TSP Route Planner state
  const [routeOpen, setRouteOpen] = useState(false);
  const [routeMaxStops, setRouteMaxStops] = useState(30);
  const [routePoints, setRoutePoints] = useState<MapPoint[]>([]);
  const [routeMeters, setRouteMeters] = useState(0);
  const [routeStep, setRouteStep] = useState(0);

  // Active Quest Route state on map
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);
  const [activeQuestStep, setActiveQuestStep] = useState<number>(0);

  // Scale comparison GTA V / GTA IV
  const [scaleOverlay, setScaleOverlay] = useState<ScaleOverlayState>({
    gtaV: false,
    gtaIV: false,
    opacity: 0.62,
    gtaVCenter: [-132, 160],
    gtaIVCenter: [-135, 118],
  });

  // Load dataset
  useEffect(() => {
    let cancelled = false;
    loadLeonidaDataset()
      .then((data) => {
        if (!cancelled) setDataset(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Ошибка загрузки карты');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Write URL hash helper
  const updateUrlHash = useCallback(
    (lat: number, lng: number, z: number, pointUid: string | null, tab: AppTab) => {
      const params = new URLSearchParams();
      params.set('z', String(Math.round(z)));
      params.set('lat', lat.toFixed(2));
      params.set('lng', lng.toFixed(2));
      if (pointUid) params.set('p', pointUid);
      if (tab !== 'map') params.set('tab', tab);
      const nextHash = `#${params.toString()}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    },
    [],
  );

  // Restore selected marker from URL hash once dataset loads
  useEffect(() => {
    if (!dataset || hashRestoredRef.current) return;
    hashRestoredRef.current = true;
    if (initialHash.pointUid) {
      const found =
        dataset.pointByUid.get(initialHash.pointUid) ??
        sync.customPins
          .map(customPinToMapPoint)
          .find((p) => p.uid === initialHash.pointUid);
      if (found) {
        setSelectedPoint(found);
        setNearbyPoints([found]);
      }
    }
  }, [dataset, initialHash.pointUid, sync.customPins]);

  // Keep URL hash synced when selected marker or tab changes
  useEffect(() => {
    if (!dataset) return;
    updateUrlHash(
      viewRef.current.lat,
      viewRef.current.lng,
      viewRef.current.uiZoom,
      selectedPoint?.uid ?? null,
      activeTab,
    );
  }, [dataset, selectedPoint?.uid, activeTab, updateUrlHash]);

  // Persist settings
  useEffect(() => {
    saveSettings({
      lang,
      theme,
      clustering: filters.clustering,
      hideCollected: filters.hideCollected,
      showRegions: filters.showRegions,
      mobileTopOffset,
      topMenuHidden,
      sideMenuHidden,
      mobileTopHidden: topMenuHidden,
      mobileSideHidden: sideMenuHidden,
    });
  }, [
    lang,
    theme,
    filters.clustering,
    filters.hideCollected,
    filters.showRegions,
    mobileTopOffset,
    topMenuHidden,
    sideMenuHidden,
  ]);

  // Keyboard shortcut Ctrl+K / Cmd+K for search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('map');
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Merge dataset points (excluding user-hidden supplementary markers; core 6i6 points are always protected) + custom personal pins
  const allPoints = useMemo(() => {
    if (!dataset) return [];
    const base =
      sync.hidden.size === 0
        ? dataset.points
        : dataset.points.filter((p) => p.isCore || !sync.hidden.has(p.uid));
    if (sync.customPins.length === 0) return base;
    return [...sync.customPins.map(customPinToMapPoint), ...base];
  }, [dataset, sync.customPins, sync.hidden]);

  const activeHiddenCount = useMemo(() => {
    if (!dataset || sync.hidden.size === 0) return 0;
    let count = 0;
    for (const uid of sync.hidden) {
      const pt = dataset.pointByUid.get(uid);
      if (!pt || !pt.isCore) count++;
    }
    return count;
  }, [dataset, sync.hidden]);

  // Grouped Random Events & Easter Eggs (identical names -> unified lists for batch or selective marking)
  const randomEventGroups = useMemo(
    () => buildRandomEventGroups(allPoints, lang),
    [allPoints, lang],
  );

  const easterEggGroups = useMemo(
    () => buildEasterEggGroups(allPoints, lang),
    [allPoints, lang],
  );

  const randomEventGroupByKey = useMemo(() => {
    const map = new Map<string, MapPoint[]>();
    for (const g of randomEventGroups) map.set(g.key, g.points);
    return map;
  }, [randomEventGroups]);

  const easterEggGroupByKey = useMemo(() => {
    const map = new Map<string, MapPoint[]>();
    for (const g of easterEggGroups) map.set(g.key, g.points);
    return map;
  }, [easterEggGroups]);

  const multiEventGroupsCount = useMemo(
    () => randomEventGroups.filter((g) => g.points.length >= 2).length,
    [randomEventGroups],
  );

  const multiEggGroupsCount = useMemo(
    () => easterEggGroups.filter((g) => g.points.length >= 2).length,
    [easterEggGroups],
  );

  const selectedSameEventPoints = useMemo(() => {
    if (!selectedPoint || selectedPoint.kind !== 'marker') return undefined;
    const title = (lang === 'ru' ? selectedPoint.titleRu : selectedPoint.titleEn).trim();
    const key = normalizeEventTitleKey(title);
    if (selectedPoint.catId === RANDOM_EVENT_CAT_ID) {
      const list = randomEventGroupByKey.get(key);
      return list && list.length > 1 ? list : undefined;
    }
    if (selectedPoint.catId === EASTER_EGG_CAT_ID) {
      const list = easterEggGroupByKey.get(key);
      return list && list.length > 1 ? list : undefined;
    }
    return undefined;
  }, [selectedPoint, lang, randomEventGroupByKey, easterEggGroupByKey]);

  // Filtered points for rendering on Canvas
  const visiblePoints = useMemo(() => {
    if (!dataset || filters.hideAllTemp) return [];

    const out: MapPoint[] = [];
    let includedSelected = false;

    for (let i = 0; i < allPoints.length; i++) {
      const p = allPoints[i];
      if (selectedPoint && p.uid === selectedPoint.uid) {
        out.push(p);
        includedSelected = true;
        continue;
      }

      if (p.kind === 'custom') {
        if (!filters.showCustom) continue;
      } else if (p.kind === 'curated') {
        if (!filters.showCurated) continue;
      } else if (p.kind === 'code') {
        if (!filters.showCodes) continue;
      } else {
        if (!filters.enabledCats.has(p.catId)) continue;
      }

      if (filters.hideCollected && sync.collected.has(p.uid)) continue;
      if (filters.onlyNight && !p.isNight) continue;
      if (filters.onlyMissable && !p.isMissable) continue;

      out.push(p);
    }

    if (
      selectedPoint &&
      !includedSelected &&
      (selectedPoint.isCore || !sync.hidden.has(selectedPoint.uid))
    ) {
      out.push(selectedPoint);
    }

    return out;
  }, [dataset, allPoints, filters, sync.collected, sync.hidden, selectedPoint]);

  const uncollectedCandidates = useMemo(
    () => visiblePoints.filter((p) => !sync.collected.has(p.uid)),
    [visiblePoints, sync.collected],
  );

  const activeQuestData = useMemo(() => {
    if (!dataset || !activeQuestId) return null;
    const quest = QUEST_BY_ID.get(activeQuestId);
    if (!quest) return null;
    const steps = resolveQuestSteps(quest, dataset);
    return {
      quest,
      steps,
      activeStepIndex: Math.min(activeQuestStep, Math.max(0, steps.length - 1)),
    };
  }, [dataset, activeQuestId, activeQuestStep]);

  const handleOpenQuestOnMap = useCallback(
    (questId: string, stepIndex?: number) => {
      if (!dataset) return;
      const quest = QUEST_BY_ID.get(questId);
      if (!quest) return;
      const steps = resolveQuestSteps(quest, dataset);
      const targetIdx = typeof stepIndex === 'number' ? Math.min(stepIndex, steps.length - 1) : 0;

      setRouteOpen(false);
      setRoutePoints([]);
      setSelectedPoint(null);
      setActiveQuestId(questId);
      setActiveQuestStep(targetIdx);
      setActiveTab('map');
      setFilterOpen(false);

      setTimeout(() => {
        if (typeof stepIndex === 'number' && stepIndex > 0 && steps[targetIdx]) {
          mapRef.current?.flyToPoint(steps[targetIdx].lat, steps[targetIdx].lng, 6);
        } else {
          mapRef.current?.fitBounds(steps.map((s) => [s.lat, s.lng] as [number, number]));
        }
      }, 40);
    },
    [dataset],
  );

  const handleSelectQuestStep = useCallback(
    (idx: number) => {
      if (!activeQuestData) return;
      const clamped = Math.max(0, Math.min(idx, activeQuestData.steps.length - 1));
      setActiveQuestStep(clamped);
      const step = activeQuestData.steps[clamped];
      if (step) {
        mapRef.current?.flyToPoint(step.lat, step.lng, 6);
      }
    },
    [activeQuestData],
  );

  const handleQuestCompleteAndNext = useCallback(() => {
    if (!activeQuestData) return;
    const cur = activeQuestData.steps[activeQuestData.activeStepIndex];
    if (cur && !sync.collected.has(cur.storeId)) {
      sync.toggleCollected(cur.storeId);
    }
    if (activeQuestData.activeStepIndex + 1 < activeQuestData.steps.length) {
      handleSelectQuestStep(activeQuestData.activeStepIndex + 1);
    }
  }, [activeQuestData, sync, handleSelectQuestStep]);

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      if (!dataset) return;
      setFilters((prev) => applyPresetToFilter(presetId, dataset, prev));
    },
    [dataset],
  );

  const handleToggleCategory = useCallback((catId: number) => {
    setFilters((prev) => {
      const next = new Set(prev.enabledCats);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return {
        ...prev,
        enabledCats: next,
        hideAllTemp: false,
        activePresets: new Set(),
      };
    });
  }, []);

  const handleToggleGroup = useCallback(
    (groupId: number) => {
      if (!dataset) return;
      const grp = dataset.groups.find((g) => g.id === groupId);
      if (!grp) return;

      setFilters((prev) => {
        const next = new Set(prev.enabledCats);
        const allEnabled = grp.categories.every((c) => next.has(c.id));
        for (const c of grp.categories) {
          if (allEnabled) next.delete(c.id);
          else next.add(c.id);
        }
        return {
          ...prev,
          enabledCats: next,
          hideAllTemp: false,
          activePreset: null,
        };
      });
    },
    [dataset],
  );

  const handleUpdateFilter = useCallback((patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectFromCanvas = useCallback((payload: PinTapPayload) => {
    setSelectedPoint(payload.point);
    setNearbyPoints(payload.nearby);
  }, []);

  const handleJumpToPoint = useCallback((pt: MapPoint, zoom?: number) => {
    setActiveTab('map');
    setSelectedPoint(pt);
    setNearbyPoints([pt]);
    setTimeout(() => {
      mapRef.current?.flyToPoint(pt.lat, pt.lng, zoom ?? 6);
    }, 30);
  }, []);

  const handleShowPointByUid = useCallback(
    (pointUid: string) => {
      if (!dataset) return;
      const pt =
        dataset.pointByUid.get(pointUid) ??
        sync.customPins.map(customPinToMapPoint).find((p) => p.uid === pointUid);
      if (pt) {
        handleJumpToPoint(pt, 6);
      }
    },
    [dataset, sync.customPins, handleJumpToPoint],
  );

  const handleFilterMilestoneOnMap = useCallback((ms: CompletionMilestone) => {
    setFilters((prev) => ({
      ...prev,
      enabledCats: new Set(ms.catIds),
      showCurated: ms.kind === 'curated',
      showCodes: ms.kind === 'codes',
      hideAllTemp: false,
      activePresets: new Set(),
    }));
    setActiveTab('map');
    setFilterOpen(false);
  }, []);

  const handleSelectRegion = useCallback((reg: RawRegion) => {
    setActiveTab('map');
    mapRef.current?.flyToPoint(reg.lat, reg.lng, reg.tier === 1 ? 5 : 6);
  }, []);

  const handleViewMoveEnd = useCallback(
    (lat: number, lng: number, z: number) => {
      viewRef.current = { lat, lng, uiZoom: z };
      updateUrlHash(lat, lng, z, selectedPoint?.uid ?? null, activeTab);
    },
    [selectedPoint?.uid, activeTab, updateUrlHash],
  );

  // TSP Route Building
  const rebuildRoute = useCallback(
    (stopsLimit = routeMaxStops) => {
      const center = mapRef.current?.getCenter() ?? { lat: -132, lng: 160 };
      const res = buildOptimalRoute(
        uncollectedCandidates,
        center.lat,
        center.lng,
        stopsLimit,
      );
      setRoutePoints(res.ordered);
      setRouteMeters(res.totalMeters);
      setRouteStep(0);
      if (res.ordered.length > 0) {
        setSelectedPoint(res.ordered[0]);
        setNearbyPoints([res.ordered[0]]);
        mapRef.current?.flyToPoint(res.ordered[0].lat, res.ordered[0].lng, 6);
      }
    },
    [uncollectedCandidates, routeMaxStops],
  );

  const handleToggleRoutePanel = () => {
    if (routeOpen) {
      setRouteOpen(false);
      setRoutePoints([]);
      setRouteMeters(0);
    } else {
      setActiveQuestId(null);
      setRouteOpen(true);
      rebuildRoute(routeMaxStops);
    }
  };

  const handleRouteStepTo = (idx: number) => {
    if (idx < 0 || idx >= routePoints.length) return;
    setRouteStep(idx);
    const pt = routePoints[idx];
    setSelectedPoint(pt);
    setNearbyPoints([pt]);
    mapRef.current?.flyToPoint(pt.lat, pt.lng, 6);
  };

  const handleRouteCollectAndNext = () => {
    const cur = routePoints[routeStep];
    if (!cur) return;
    if (!sync.collected.has(cur.uid)) {
      sync.toggleCollected(cur.uid);
    }
    if (routeStep + 1 < routePoints.length) {
      handleRouteStepTo(routeStep + 1);
    }
  };

  // Custom Pins handlers
  const handleCreateCustomPin = (title: string, note: string, color: string) => {
    if (!pendingCustomCoords) return;
    const newPin: CustomPin = {
      id: `${Date.now().toString(36)}`,
      lat: pendingCustomCoords.lat,
      lng: pendingCustomCoords.lng,
      title,
      note,
      color,
      createdAt: Date.now(),
    };
    sync.addOrUpdateCustomPin(newPin);
    setPendingCustomCoords(null);
    const mp = customPinToMapPoint(newPin);
    setSelectedPoint(mp);
    setNearbyPoints([mp]);
  };

  const handleDeleteCustomPin = (id: string) => {
    sync.deleteCustomPin(id);
    if (selectedPoint?.uid === `u_${id}`) {
      setSelectedPoint(null);
    }
  };

  const handleHidePoint = (pt: MapPoint) => {
    if (pt.isCore || pt.kind !== 'marker') return;
    sync.hidePoint(pt.uid);
    setSelectedPoint(null);
    setNearbyPoints((prev) => prev.filter((p) => p.uid !== pt.uid));
    if (undoHideTimerRef.current) clearTimeout(undoHideTimerRef.current);
    setUndoHideToast({
      uid: pt.uid,
      title: lang === 'ru' ? pt.titleRu : pt.titleEn,
    });
    undoHideTimerRef.current = setTimeout(() => {
      setUndoHideToast(null);
      undoHideTimerRef.current = null;
    }, 6000);
  };

  const handleUndoHide = () => {
    if (!undoHideToast) return;
    const uid = undoHideToast.uid;
    sync.restorePoint(uid);
    if (undoHideTimerRef.current) {
      clearTimeout(undoHideTimerRef.current);
      undoHideTimerRef.current = null;
    }
    setUndoHideToast(null);
    const pt = dataset?.pointByUid.get(uid);
    if (pt) {
      setSelectedPoint(pt);
      setNearbyPoints([pt]);
    }
  };

  const handleAcceptBeacon = () => {
    const b = sync.incomingBeacon;
    if (!b || !dataset) return;
    const found =
      dataset.pointByUid.get(b.pointUid) ??
      sync.customPins.map(customPinToMapPoint).find((p) => p.uid === b.pointUid);
    if (found) {
      handleJumpToPoint(found, 6);
    } else {
      setActiveTab('map');
      mapRef.current?.flyToPoint(b.lat, b.lng, 6);
    }
    sync.dismissBeacon();
  };

  if (loadError) {
    return (
      <div className="app-loading-screen">
        <div className="error-card">
          <h1>LEONIDA MAP</h1>
          <p>{loadError}</p>
          <button type="button" onClick={() => window.location.reload()}>
            Повторить загрузку
          </button>
        </div>
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="app-loading-screen">
        <div className="loader-spinner" />
        <div className="loader-brand">LEONIDA // GTA VI</div>
        <div className="loader-sub">Загрузка меток и слоёв карты Леониды...</div>
      </div>
    );
  }

  const navItems: { id: AppTab; ru: string; en: string; icon: React.ReactNode }[] = [
    { id: 'map', ru: 'Карта', en: 'Map', icon: <MapIcon size={17} /> },
    { id: 'quests', ru: 'Квесты', en: 'Quests', icon: <Compass size={17} /> },
    { id: 'vehicles', ru: 'Авто', en: 'Cars', icon: <Car size={17} /> },
    { id: 'checklist', ru: '100%', en: '100%', icon: <CheckSquare size={17} /> },
    { id: 'endings', ru: 'Финал', en: 'Endings', icon: <GitBranch size={17} /> },
    { id: 'cheats', ru: 'Читы', en: 'Cheats', icon: <Gamepad2 size={17} /> },
  ];

  const activeTabMeta = navItems.find((n) => n.id === activeTab) || navItems[0];
  const fabElevated = isMobile && (Boolean(selectedPoint) || routeOpen || Boolean(activeQuestData));

  return (
    <div
      className={`leonida-app-shell ${activeTab === 'map' && topMenuHidden ? 'top-collapsed' : ''} ${pwa.isStandalone ? 'is-standalone' : ''}`}
      style={{ '--custom-camera-offset': `${mobileTopOffset}px` } as React.CSSProperties}
    >
      {/* Mobile Camera Cutout Dark Vignette */}
      <div className="mobile-camera-shield" aria-hidden="true" />

      {/* Main Interactive Map (Always Mounted for 0ms Tab Switch) */}
      <LeonidaMapView
        ref={mapRef}
        theme={theme}
        lang={lang}
        points={visiblePoints}
        regions={dataset.regions}
        showRegions={filters.showRegions}
        collected={sync.collected}
        selectedUid={selectedPoint?.uid ?? null}
        routePoints={routePoints}
        activeQuest={activeQuestData}
        clustering={filters.clustering}
        isMobile={isMobile}
        initialView={
          initialHash.lat !== undefined && initialHash.lng !== undefined
            ? {
                lat: initialHash.lat,
                lng: initialHash.lng,
                uiZoom: initialHash.uiZoom ?? 12,
              }
            : undefined
        }
        scaleOverlay={scaleOverlay}
        onUpdateScaleCenter={(which, center) =>
          setScaleOverlay((prev) =>
            which === 'gtaV' ? { ...prev, gtaVCenter: center } : { ...prev, gtaIVCenter: center },
          )
        }
        onSelectPoint={handleSelectFromCanvas}
        onSelectQuestStep={handleSelectQuestStep}
        onEmptyTap={() => {
          if (isMobile && selectedPoint) {
            setSelectedPoint(null);
          }
        }}
        onRequestCustomPin={(lat, lng) => setPendingCustomCoords({ lat, lng })}
        onZoomChange={setUiZoom}
        onViewMoveEnd={handleViewMoveEnd}
      />

      {/* Undo Toast after Deleting / Hiding a Duplicate Marker */}
      {undoHideToast && (
        <div className="undo-hide-toast ui-overlay" role="status">
          <span className="undo-hide-text">
            {lang === 'ru' ? 'Метка удалена:' : 'Marker deleted:'}{' '}
            <strong>{undoHideToast.title}</strong>
          </span>
          <button type="button" className="btn-undo-hide" onClick={handleUndoHide}>
            <RotateCcw size={14} />
            <span>{lang === 'ru' ? 'Отменить' : 'Undo'}</span>
          </button>
          <button
            type="button"
            className="btn-beacon-close"
            onClick={() => setUndoHideToast(null)}
            aria-label="Close"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Incoming Device Beacon Toast */}
      {sync.incomingBeacon && (
        <div className="beacon-toast ui-overlay" role="status">
          <span className="beacon-icon">
            {sync.incomingBeacon.senderDevice === 'mobile' ? (
              <Smartphone size={17} />
            ) : (
              <Monitor size={17} />
            )}
          </span>
          <div className="beacon-text">
            <span className="beacon-label">
              {sync.incomingBeacon.senderDevice === 'mobile'
                ? lang === 'ru'
                  ? 'С телефона'
                  : 'From Phone'
                : lang === 'ru'
                  ? 'С ПК'
                  : 'From PC'}
            </span>
            <strong className="beacon-title">{sync.incomingBeacon.title}</strong>
          </div>
          <button type="button" className="btn-beacon-show" onClick={handleAcceptBeacon}>
            {lang === 'ru' ? 'Показать' : 'Show'}
          </button>
          <button
            type="button"
            className="btn-beacon-close"
            onClick={sync.dismissBeacon}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Full-Width Desktop Command Bar / Mobile Safe-Area Top HUD */}
      <div className="top-hud-container ui-overlay">
        {!isMobile ? (
          activeTab === 'map' && topMenuHidden ? (
            <div className="mobile-top-reveal-row desktop-top-reveal-row">
              <button
                type="button"
                className="mobile-top-reveal-pill"
                onClick={() => setTopMenuHidden(false)}
                aria-label={lang === 'ru' ? 'Показать верхнее меню' : 'Show top menu'}
                title={lang === 'ru' ? 'Показать верхнее меню' : 'Show top menu'}
              >
                <ChevronDown size={17} />
                <span>{lang === 'ru' ? 'Меню' : 'Menu'}</span>
                <span className="hud-count-badge">{visiblePoints.length}</span>
                <span className={`sync-dot status-${sync.syncStatus}`} />
              </button>
            </div>
          ) : (
            <header className="top-hud-bar desktop-command-bar">
              {/* Left: 6-Tab Desktop Navigation */}
              <nav className="desktop-nav-dock" aria-label="Main sections">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`desktop-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => setActiveTab(item.id)}
                  >
                    {item.icon}
                    <span>{lang === 'ru' ? item.ru : item.en}</span>
                  </button>
                ))}
              </nav>

              {/* Center: Map Filters + Wide Search (on Map tab) */}
              {activeTab === 'map' && (
                <div className="desktop-cmd-center">
                  <button
                    type="button"
                    className={`hud-btn-filters ${filterOpen ? 'active' : ''}`}
                    onClick={() => setFilterOpen((v) => !v)}
                    aria-label={lang === 'ru' ? 'Фильтры' : 'Filters'}
                  >
                    <SlidersHorizontal size={18} />
                    <span>{lang === 'ru' ? 'Фильтры' : 'Filters'}</span>
                    <span className="hud-count-badge">{visiblePoints.length}</span>
                  </button>

                  <button
                    type="button"
                    className="hud-search-trigger"
                    onClick={() => setSearchOpen(true)}
                    aria-label={lang === 'ru' ? 'Поиск по карте' : 'Search map'}
                  >
                    <Search size={17} className="hud-search-icon" />
                    <span className="hud-search-placeholder">
                      {lang === 'ru'
                        ? 'Поиск меток, авто, кодов, районов...'
                        : 'Search markers, cars, codes, districts...'}
                    </span>
                    <kbd className="hud-kbd">Ctrl K</kbd>
                  </button>
                </div>
              )}

              {/* Right: Inline Theme Switcher + Lang + Install + Live Sync/Progress + Collapse */}
              <div className="desktop-cmd-right">
                {pwa.canPrompt && (
                  <button
                    type="button"
                    className="hud-install-pill"
                    onClick={() => void pwa.install()}
                    title={lang === 'ru' ? 'Установить как приложение на ПК' : 'Install as Desktop App'}
                  >
                    <Download size={15} />
                    <span>{lang === 'ru' ? 'Установить' : 'Install'}</span>
                  </button>
                )}

                {activeTab === 'map' && (
                  <div className="inline-theme-pill" role="group" aria-label="Map theme">
                    <button
                      type="button"
                      className={theme === 'noir' ? 'active' : ''}
                      onClick={() => setTheme('noir')}
                      title="NOIR"
                    >
                      <Contrast size={15} />
                    </button>
                    <button
                      type="button"
                      className={theme === 'night' ? 'active' : ''}
                      onClick={() => setTheme('night')}
                      title="NIGHT"
                    >
                      <Moon size={15} />
                    </button>
                    <button
                      type="button"
                      className={theme === 'day' ? 'active' : ''}
                      onClick={() => setTheme('day')}
                      title="DAY"
                    >
                      <Sun size={15} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="hud-lang-pill"
                  onClick={() => setLang((l) => (l === 'ru' ? 'en' : 'ru'))}
                  title="Switch Language"
                >
                  {lang.toUpperCase()}
                </button>

                <button
                  type="button"
                  className="hud-progress-pill"
                  onClick={() => {
                    setProgressInitialTab('sync');
                    setProgressFocusHidden(false);
                    setProgressOpen(true);
                  }}
                  title={
                    lang === 'ru'
                      ? 'Синхронизация ПК ↔ Телефон и прогресс'
                      : 'PC ↔ Phone Sync & Progress'
                  }
                >
                  <span className={`sync-dot status-${sync.syncStatus}`} />
                  <CheckCircle2 size={17} color="#10b981" />
                  <span>
                    {sync.collected.size}{' '}
                    <small>/ {Math.max(0, dataset.points.length - activeHiddenCount)}</small>
                  </span>
                </button>

                {activeTab === 'map' && (
                  <button
                    type="button"
                    className="hud-collapse-top-btn"
                    onClick={() => setTopMenuHidden(true)}
                    aria-label={lang === 'ru' ? 'Спрятать верхнее меню' : 'Hide top menu'}
                    title={lang === 'ru' ? 'Спрятать верхнее меню' : 'Hide top menu'}
                  >
                    <ChevronUp size={18} />
                  </button>
                )}
              </div>
            </header>
          )
        ) : activeTab === 'map' ? (
          topMenuHidden ? (
            <div className="mobile-top-reveal-row">
              <button
                type="button"
                className="mobile-top-reveal-pill"
                onClick={() => setTopMenuHidden(false)}
                aria-label={lang === 'ru' ? 'Показать верхнее меню' : 'Show top menu'}
              >
                <ChevronDown size={17} />
                <span>{lang === 'ru' ? 'Меню' : 'Menu'}</span>
                <span className="hud-count-badge">{visiblePoints.length}</span>
                <span className={`sync-dot status-${sync.syncStatus}`} />
              </button>
            </div>
          ) : (
            <header className="top-hud-bar mobile-map-bar">
              <button
                type="button"
                className={`hud-btn-filters ${filterOpen ? 'active' : ''}`}
                onClick={() => setFilterOpen((v) => !v)}
                aria-label={lang === 'ru' ? 'Фильтры' : 'Filters'}
              >
                <SlidersHorizontal size={18} />
                <span className="hud-count-badge">{visiblePoints.length}</span>
              </button>

              <button
                type="button"
                className="hud-search-trigger"
                onClick={() => setSearchOpen(true)}
                aria-label={lang === 'ru' ? 'Поиск по карте' : 'Search map'}
              >
                <Search size={17} className="hud-search-icon" />
                <span className="hud-search-placeholder">
                  {lang === 'ru' ? 'Поиск меток, авто, кодов...' : 'Search map...'}
                </span>
              </button>

              <button
                type="button"
                className="hud-progress-pill"
                onClick={() => {
                  setProgressInitialTab('sync');
                  setProgressOpen(true);
                }}
                aria-label="Sync and progress"
              >
                <span className={`sync-dot status-${sync.syncStatus}`} />
                <CheckCircle2 size={16} color="#10b981" />
                <span>{sync.collected.size}</span>
              </button>

              <button
                type="button"
                className="hud-collapse-top-btn"
                onClick={() => setTopMenuHidden(true)}
                aria-label={lang === 'ru' ? 'Спрятать верхнее меню' : 'Hide top menu'}
                title={lang === 'ru' ? 'Спрятать верхнее меню' : 'Hide top menu'}
              >
                <ChevronUp size={18} />
              </button>
            </header>
          )
        ) : (
          <header className="top-hud-bar mobile-subpage-bar">
            <div className="mobile-subpage-brand">
              {activeTabMeta.icon}
              <span>{lang === 'ru' ? activeTabMeta.ru : activeTabMeta.en}</span>
            </div>
            <div className="mobile-subpage-right">
              <button
                type="button"
                className="hud-lang-pill sm"
                onClick={() => setLang((l) => (l === 'ru' ? 'en' : 'ru'))}
              >
                {lang.toUpperCase()}
              </button>
              <button
                type="button"
                className="hud-progress-pill sm"
                onClick={() => {
                  setProgressInitialTab('sync');
                  setProgressOpen(true);
                }}
              >
                <span className={`sync-dot status-${sync.syncStatus}`} />
                <CheckCircle2 size={15} color="#10b981" />
                <span>{sync.collected.size}</span>
              </button>
            </div>
          </header>
        )}

        {/* Full-Width Drag & Wheel Scrollable Quick Presets */}
        {activeTab === 'map' && !topMenuHidden && (
          <HorizontalScroller
            className={`quick-chips-scroller ${isMobile ? 'mobile-bleed' : ''}`}
            trackClassName="quick-chips-strip"
            ariaLabel="Quick map presets"
          >
            {PRESETS.map((chip) => {
              const isEmpty =
                filters.enabledCats.size === 0 && !filters.showCurated && !filters.showCodes;
              const active =
                !filters.hideAllTemp &&
                (chip.id === 'none' ? isEmpty : filters.activePresets.has(chip.id));
              return (
                <button
                  key={chip.id}
                  type="button"
                  className={`quick-preset-chip ${active ? 'active' : ''}`}
                  onClick={() => handleApplyPreset(chip.id)}
                >
                  {chip.accent && (
                    <span
                      className="chip-dot"
                      style={{ backgroundColor: chip.accent }}
                    />
                  )}
                  <span>{formatPresetLabel(chip, dataset, lang)}</span>
                </button>
              );
            })}
          </HorizontalScroller>
        )}
      </div>

      {/* Sub-Page Workspaces Over Mounted Map */}
      {activeTab === 'quests' && (
        <QuestsView
          lang={lang}
          dataset={dataset}
          collected={sync.collected}
          onToggleCollected={sync.toggleCollected}
          onStartQuestOnMap={handleOpenQuestOnMap}
        />
      )}

      {activeTab === 'vehicles' && (
        <VehiclesView
          lang={lang}
          vehicles={dataset.catalogVehicles}
          codes={dataset.garageCodes}
          collected={sync.collected}
          onToggleCollected={sync.toggleCollected}
          onShowOnMap={handleShowPointByUid}
        />
      )}

      {activeTab === 'checklist' && (
        <ChecklistView
          lang={lang}
          dataset={dataset}
          collected={sync.collected}
          onToggleCollected={sync.toggleCollected}
          onShowOnMap={handleShowPointByUid}
          onFilterCategoriesOnMap={handleFilterMilestoneOnMap}
          onOpenQuest={(qId) => handleOpenQuestOnMap(qId)}
          onOpenEndings={() => setActiveTab('endings')}
        />
      )}

      {activeTab === 'endings' && <EndingsView lang={lang} />}

      {activeTab === 'cheats' && (
        <CheatsView
          lang={lang}
          collected={sync.collected}
          onToggleCollected={sync.toggleCollected}
        />
      )}

      {/* Map-Only Floating Action Stack */}
      {activeTab === 'map' && (
        <div
          className={`thumb-fab-stack ${fabElevated ? 'elevated' : ''} ui-overlay`}
          aria-label="Map controls"
        >
          {!sideMenuHidden && (
            <>
              <button
                type="button"
                className={`fab-btn ${layersOpen ? 'active' : ''}`}
                onClick={() => setLayersOpen((v) => !v)}
                title={
                  lang === 'ru'
                    ? 'Слои, режим карты и отступ под камеру'
                    : 'Map Layers & Camera Offset'
                }
                aria-label="Map Layers"
              >
                <Layers size={20} />
              </button>

              <button
                type="button"
                className={`fab-btn ${routeOpen ? 'active-cyan' : ''}`}
                onClick={handleToggleRoutePanel}
                title={lang === 'ru' ? 'Кратчайший маршрут сбора (TSP)' : 'Optimal Route (TSP)'}
                aria-label="Route Planner"
              >
                <Route size={20} />
              </button>

              <button
                type="button"
                className="fab-btn"
                onClick={() => {
                  const c = mapRef.current?.getCenter() ?? { lat: -132, lng: 160 };
                  setPendingCustomCoords(c);
                }}
                title={lang === 'ru' ? 'Добавить мою метку' : 'Add personal pin'}
                aria-label="Add personal pin"
              >
                <MapPinPlus size={20} />
              </button>

              <button
                type="button"
                className="fab-btn mono-text"
                onClick={() => mapRef.current?.resetViceCity()}
                title={lang === 'ru' ? 'Перелететь в Вайс-Сити' : 'Fly to Vice City'}
              >
                VC
              </button>

              {(!isMobile || !fabElevated) && (
                <div className="zoom-pill-group">
                  <button
                    type="button"
                    className="zoom-step-btn"
                    onClick={() => mapRef.current?.zoomIn()}
                    aria-label="Zoom in"
                  >
                    <Plus size={18} />
                  </button>
                  <span className="zoom-level-readout">Z{uiZoom}</span>
                  <button
                    type="button"
                    className="zoom-step-btn"
                    onClick={() => mapRef.current?.zoomOut()}
                    aria-label="Zoom out"
                  >
                    <Minus size={18} />
                  </button>
                </div>
              )}
            </>
          )}

          {/* Always-visible pinned pair on both Desktop & Mobile */}
          <button
            type="button"
            className={`fab-btn ${filters.hideAllTemp ? 'warn' : ''}`}
            onClick={() => handleUpdateFilter({ hideAllTemp: !filters.hideAllTemp })}
            title={
              lang === 'ru'
                ? 'Временно скрыть / показать все метки'
                : 'Toggle markers visibility'
            }
            aria-label="Toggle pins"
          >
            {filters.hideAllTemp ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>

          <button
            type="button"
            className={`fab-btn side-toggle-btn ${sideMenuHidden ? 'collapsed' : 'active'}`}
            onClick={() =>
              setSideMenuHidden((v) => {
                const next = !v;
                if (next) setLayersOpen(false);
                return next;
              })
            }
            aria-label={
              sideMenuHidden
                ? lang === 'ru'
                  ? 'Открыть боковое меню'
                  : 'Open side menu'
                : lang === 'ru'
                  ? 'Свернуть боковое меню'
                  : 'Collapse side menu'
            }
            title={
              sideMenuHidden
                ? lang === 'ru'
                  ? 'Открыть боковое меню'
                  : 'Open side menu'
                : lang === 'ru'
                  ? 'Свернуть боковое меню'
                  : 'Collapse side menu'
            }
          >
            {sideMenuHidden ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
        </div>
      )}

      {/* TSP Route Floating Controller */}
      {activeTab === 'map' && (
        <RouteBar
          open={routeOpen}
          lang={lang}
          routePoints={routePoints}
          totalMeters={routeMeters}
          currentStep={routeStep}
          maxStops={routeMaxStops}
          candidateCount={uncollectedCandidates.length}
          onChangeMaxStops={(stops) => {
            setRouteMaxStops(stops);
            rebuildRoute(stops);
          }}
          onRebuildRoute={() => rebuildRoute(routeMaxStops)}
          onStepTo={handleRouteStepTo}
          onCollectAndNext={handleRouteCollectAndNext}
          onClose={() => {
            setRouteOpen(false);
            setRoutePoints([]);
          }}
        />
      )}

      {/* Filter Drawer (Desktop) / Bottom-Full Sheet (Mobile) */}
      <FilterSheet
        open={filterOpen && activeTab === 'map'}
        isMobile={isMobile}
        lang={lang}
        dataset={dataset}
        filters={filters}
        collected={sync.collected}
        customCount={sync.customPins.length}
        hiddenCount={activeHiddenCount}
        multiEventGroupsCount={multiEventGroupsCount}
        multiEggGroupsCount={multiEggGroupsCount}
        visibleCount={visiblePoints.length}
        onApplyPreset={handleApplyPreset}
        onToggleCategory={handleToggleCategory}
        onToggleGroup={handleToggleGroup}
        onUpdateFilter={handleUpdateFilter}
        onOpenRandomEvents={() => setGroupedModalKind('events')}
        onOpenEasterEggs={() => setGroupedModalKind('eggs')}
        onOpenHiddenManager={() => {
          setProgressInitialTab('progress');
          setProgressFocusHidden(true);
          setProgressOpen(true);
        }}
        onClose={() => setFilterOpen(false)}
      />

      {/* Active Quest Route Navigator on Map */}
      {activeTab === 'map' && activeQuestData && (
        <QuestOverlayBar
          quest={activeQuestData.quest}
          steps={activeQuestData.steps}
          activeStepIndex={activeQuestData.activeStepIndex}
          collected={sync.collected}
          lang={lang}
          onSelectStep={handleSelectQuestStep}
          onToggleStepCollected={sync.toggleCollected}
          onCompleteAndNext={handleQuestCompleteAndNext}
          onFitRoute={() =>
            mapRef.current?.fitBounds(
              activeQuestData.steps.map((s) => [s.lat, s.lng] as [number, number]),
            )
          }
          onClose={() => setActiveQuestId(null)}
        />
      )}

      {/* Non-Blocking 3-Snap Mobile Bottom Sheet / Desktop Right Inspector */}
      {activeTab === 'map' && (
        <MarkerSheet
          point={selectedPoint}
          nearbyPoints={nearbyPoints}
          sameEventPoints={selectedSameEventPoints}
          collectedSet={sync.collected}
          lang={lang}
          isMobile={isMobile}
          isCollected={selectedPoint ? sync.collected.has(selectedPoint.uid) : false}
          note={selectedPoint ? sync.notes[selectedPoint.uid] ?? '' : ''}
          onSelectNearby={(pt) => setSelectedPoint(pt)}
          onJumpToPoint={(pt) => handleJumpToPoint(pt, 6)}
          onToggleCollected={sync.toggleCollected}
          onSetCollectedMany={sync.setCollectedMany}
          onOpenRandomEvents={() =>
            setGroupedModalKind(selectedPoint?.catId === EASTER_EGG_CAT_ID ? 'eggs' : 'events')
          }
          onSaveNote={sync.setNote}
          onDeleteCustomPin={handleDeleteCustomPin}
          onHidePoint={handleHidePoint}
          onZoomMax={(pt) => mapRef.current?.flyToPoint(pt.lat, pt.lng, 8)}
          onOpenQuest={handleOpenQuestOnMap}
          onSendBeacon={(pt) => sync.sendPointBeacon(pt, lang)}
          canSendBeacon={sync.syncStatus !== 'offline'}
          onClose={() => setSelectedPoint(null)}
        />
      )}

      {/* Dedicated Mobile 5-Tab Bottom Navigation Bar */}
      {isMobile && (
        <nav className="mobile-bottom-nav ui-overlay" aria-label="Bottom navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{lang === 'ru' ? item.ru : item.en}</span>
            </button>
          ))}
        </nav>
      )}

      {/* Full Mobile & Desktop Search Sheet */}
      <SearchSheet
        open={searchOpen}
        lang={lang}
        points={allPoints}
        regions={dataset.regions}
        collected={sync.collected}
        onSelectPoint={(pt) => handleJumpToPoint(pt, 6)}
        onSelectRegion={handleSelectRegion}
        onClose={() => setSearchOpen(false)}
      />

      {/* Layers & Theme Popover */}
      <LayersPopover
        open={layersOpen}
        lang={lang}
        theme={theme}
        filters={filters}
        scaleOverlay={scaleOverlay}
        mobileTopOffset={mobileTopOffset}
        onChangeTheme={setTheme}
        onChangeLang={setLang}
        onUpdateFilter={handleUpdateFilter}
        onUpdateScale={(patch) => setScaleOverlay((prev) => ({ ...prev, ...patch }))}
        onChangeMobileTopOffset={setMobileTopOffset}
        onClose={() => setLayersOpen(false)}
      />

      {/* 2-Tab Sync & Personal Progress Modal */}
      <ProgressModal
        open={progressOpen}
        initialTab={progressInitialTab}
        focusHidden={progressFocusHidden}
        lang={lang}
        dataset={dataset}
        sync={sync}
        pwa={pwa}
        onResetCollected={sync.resetCurrentProfile}
        onFlyToCustomPin={(pin) => {
          const mp = customPinToMapPoint(pin);
          handleJumpToPoint(mp, 6);
        }}
        onDeleteCustomPin={handleDeleteCustomPin}
        onAddCustomPinAtCenter={() => {
          setActiveTab('map');
          const c = mapRef.current?.getCenter() ?? { lat: -132, lng: 160 };
          setPendingCustomCoords(c);
        }}
        onRestoreAndShowPoint={(pt) => {
          handleJumpToPoint(pt, 6);
        }}
        onClose={() => {
          setProgressOpen(false);
          setProgressFocusHidden(false);
        }}
      />

      {/* Grouped Random Events & Easter Eggs Modal */}
      <RandomEventsModal
        open={groupedModalKind !== null}
        kind={groupedModalKind ?? 'events'}
        lang={lang}
        groups={groupedModalKind === 'eggs' ? easterEggGroups : randomEventGroups}
        collected={sync.collected}
        onToggleCollected={sync.toggleCollected}
        onSetCollectedMany={sync.setCollectedMany}
        onSelectPoint={(pt) => handleJumpToPoint(pt, 6)}
        onClose={() => setGroupedModalKind(null)}
      />

      {/* Create Custom Pin Dialog */}
      <CustomPinModal
        coords={pendingCustomCoords}
        lang={lang}
        onSave={handleCreateCustomPin}
        onClose={() => setPendingCustomCoords(null)}
      />
    </div>
  );
};
