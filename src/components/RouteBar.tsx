import React from 'react';
import { Check, ChevronLeft, ChevronRight, Route, X } from 'lucide-react';
import { Lang, MapPoint } from '../types/map';
import { formatDistance } from '../utils/coords';

interface RouteBarProps {
  open: boolean;
  lang: Lang;
  routePoints: MapPoint[];
  totalMeters: number;
  currentStep: number;
  maxStops: number;
  candidateCount: number;
  onChangeMaxStops: (stops: number) => void;
  onRebuildRoute: () => void;
  onStepTo: (index: number) => void;
  onCollectAndNext: () => void;
  onClose: () => void;
}

const STOP_OPTIONS = [15, 30, 75, 150, 300, 600];

export const RouteBar: React.FC<RouteBarProps> = ({
  open,
  lang,
  routePoints,
  totalMeters,
  currentStep,
  maxStops,
  candidateCount,
  onChangeMaxStops,
  onRebuildRoute,
  onStepTo,
  onCollectAndNext,
  onClose,
}) => {
  if (!open) return null;

  const activePoint = routePoints[currentStep] ?? null;

  return (
    <div className="route-bar-card ui-overlay" role="region" aria-label="TSP Route Planner">
      <div className="route-bar-top">
        <div className="route-title-group">
          <Route size={17} color="#22d3ee" />
          <span className="route-headline">
            {lang === 'ru' ? 'Маршрут сбора (TSP)' : 'Optimal Route (TSP)'}
          </span>
          {routePoints.length > 0 && (
            <span className="route-dist-badge">{formatDistance(totalMeters, lang)}</span>
          )}
        </div>
        <button type="button" className="btn-close-circle sm" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>

      <div className="route-stops-selector">
        <span className="stops-label">
          {lang === 'ru' ? 'Точек:' : 'Stops:'}
        </span>
        <div className="stops-chips">
          {STOP_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`stop-opt-chip ${maxStops === opt ? 'active' : ''}`}
              onClick={() => onChangeMaxStops(opt)}
            >
              {opt >= 600 ? (lang === 'ru' ? 'Все' : 'All') : opt}
            </button>
          ))}
        </div>
        <button type="button" className="btn-rebuild-route" onClick={onRebuildRoute}>
          {lang === 'ru' ? 'Перестроить' : 'Rebuild'}
        </button>
      </div>

      {routePoints.length === 0 ? (
        <div className="route-empty-hint">
          {candidateCount === 0
            ? lang === 'ru'
              ? 'Нет активных несобранных меток. Включите нужные категории в фильтрах.'
              : 'No uncollected active markers. Enable categories in Filters.'
            : lang === 'ru'
              ? 'Нажмите «Перестроить», чтобы проложить кратчайший путь от центра экрана.'
              : 'Tap Rebuild to generate the shortest path from screen center.'}
        </div>
      ) : (
        <div className="route-Controls-row">
          <button
            type="button"
            className="btn-route-step"
            disabled={currentStep <= 0}
            onClick={() => onStepTo(currentStep - 1)}
            aria-label="Previous stop"
          >
            <ChevronLeft size={19} />
          </button>

          <div
            className="route-current-info"
            onClick={() => onStepTo(currentStep)}
          >
            <span className="route-step-counter">
              {currentStep + 1} / {routePoints.length}
            </span>
            <span className="route-step-name">
              {activePoint
                ? lang === 'ru'
                  ? activePoint.titleRu
                  : activePoint.titleEn
                : ''}
            </span>
          </div>

          <button
            type="button"
            className="btn-route-collect-next"
            onClick={onCollectAndNext}
            title={lang === 'ru' ? 'Отметить собранным и к следующей' : 'Collect & Next'}
          >
            <Check size={16} />
            <span>{lang === 'ru' ? 'Далее' : 'Next'}</span>
          </button>

          <button
            type="button"
            className="btn-route-step"
            disabled={currentStep >= routePoints.length - 1}
            onClick={() => onStepTo(currentStep + 1)}
            aria-label="Next stop"
          >
            <ChevronRight size={19} />
          </button>
        </div>
      )}
    </div>
  );
};
