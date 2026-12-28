import React from 'react';
import { Globe, Layers, Moon, Sun, Contrast, X } from 'lucide-react';
import { FilterState, Lang, MapTheme, ScaleOverlayState } from '../types/map';

interface LayersPopoverProps {
  open: boolean;
  lang: Lang;
  theme: MapTheme;
  filters: FilterState;
  scaleOverlay: ScaleOverlayState;
  mobileTopOffset: number;
  onChangeTheme: (theme: MapTheme) => void;
  onChangeLang: (lang: Lang) => void;
  onUpdateFilter: (patch: Partial<FilterState>) => void;
  onUpdateScale: (patch: Partial<ScaleOverlayState>) => void;
  onChangeMobileTopOffset: (px: number) => void;
  onClose: () => void;
}

export const LayersPopover: React.FC<LayersPopoverProps> = ({
  open,
  lang,
  theme,
  filters,
  scaleOverlay,
  mobileTopOffset,
  onChangeTheme,
  onChangeLang,
  onUpdateFilter,
  onUpdateScale,
  onChangeMobileTopOffset,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="popover-backdrop ui-overlay" onClick={onClose}>
      <div
        className="layers-popover-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Map layers and settings"
      >
        <div className="popover-header">
          <div className="popover-title">
            <Layers size={16} />
            <span>{lang === 'ru' ? 'Слои и вид карты' : 'Map Style & Layers'}</span>
          </div>
          <button type="button" className="btn-close-circle sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Map Theme Selector */}
        <div className="theme-segmented">
          <button
            type="button"
            className={`theme-seg-btn ${theme === 'noir' ? 'active' : ''}`}
            onClick={() => onChangeTheme('noir')}
          >
            <Contrast size={15} />
            <span>NOIR</span>
          </button>
          <button
            type="button"
            className={`theme-seg-btn ${theme === 'night' ? 'active' : ''}`}
            onClick={() => onChangeTheme('night')}
          >
            <Moon size={15} />
            <span>NIGHT</span>
          </button>
          <button
            type="button"
            className={`theme-seg-btn ${theme === 'day' ? 'active' : ''}`}
            onClick={() => onChangeTheme('day')}
          >
            <Sun size={15} />
            <span>DAY</span>
          </button>
        </div>

        {/* Language Toggle */}
        <div className="lang-row">
          <span className="lang-label">
            <Globe size={15} />
            {lang === 'ru' ? 'Язык меток' : 'Language'}
          </span>
          <div className="lang-pills">
            <button
              type="button"
              className={lang === 'ru' ? 'active' : ''}
              onClick={() => onChangeLang('ru')}
            >
              RU
            </button>
            <button
              type="button"
              className={lang === 'en' ? 'active' : ''}
              onClick={() => onChangeLang('en')}
            >
              EN
            </button>
          </div>
        </div>

        <div className="popover-divider" />

        {/* Quick Display Toggles */}
        <div className="toggles-list compact">
          <label className="touch-toggle-row">
            <span>{lang === 'ru' ? 'Кластеризация меток' : 'Pin Clustering'}</span>
            <input
              type="checkbox"
              checked={filters.clustering}
              onChange={(e) => onUpdateFilter({ clustering: e.target.checked })}
            />
            <span className="ios-switch" />
          </label>

          <label className="touch-toggle-row">
            <span>{lang === 'ru' ? 'Названия районов' : 'District Labels'}</span>
            <input
              type="checkbox"
              checked={filters.showRegions}
              onChange={(e) => onUpdateFilter({ showRegions: e.target.checked })}
            />
            <span className="ios-switch" />
          </label>

          <label className="touch-toggle-row">
            <span>{lang === 'ru' ? 'Скрыть собранные' : 'Hide Collected'}</span>
            <input
              type="checkbox"
              checked={filters.hideCollected}
              onChange={(e) => onUpdateFilter({ hideCollected: e.target.checked })}
            />
            <span className="ios-switch" />
          </label>
        </div>

        <div className="popover-divider" />

        {/* Scale Comparison GTA V / GTA IV */}
        <div className="scale-compare-section">
          <span className="sub-caption">
            {lang === 'ru'
              ? 'Сравнение масштаба 1:1 (можно двигать)'
              : '1:1 Scale Overlay (Draggable)'}
          </span>
          <div className="scale-btns-row">
            <button
              type="button"
              className={`scale-toggle-btn ${scaleOverlay.gtaV ? 'active' : ''}`}
              onClick={() => onUpdateScale({ gtaV: !scaleOverlay.gtaV })}
            >
              GTA V
            </button>
            <button
              type="button"
              className={`scale-toggle-btn ${scaleOverlay.gtaIV ? 'active' : ''}`}
              onClick={() => onUpdateScale({ gtaIV: !scaleOverlay.gtaIV })}
            >
              GTA IV
            </button>
          </div>
          {(scaleOverlay.gtaV || scaleOverlay.gtaIV) && (
            <div className="opacity-slider-row">
              <span>{lang === 'ru' ? 'Прозрачность' : 'Opacity'}</span>
              <input
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={scaleOverlay.opacity}
                onChange={(e) => onUpdateScale({ opacity: parseFloat(e.target.value) })}
              />
            </div>
          )}
        </div>

        <div className="popover-divider" />

        {/* Mobile Camera Cutout Offset */}
        <div className="scale-compare-section">
          <div className="camera-offset-head">
            <span className="sub-caption">
              {lang === 'ru'
                ? `Отступ сверху (камера): ${mobileTopOffset} пкс`
                : `Top camera offset: ${mobileTopOffset}px`}
            </span>
            {mobileTopOffset !== 38 && (
              <button
                type="button"
                className="btn-reset-offset"
                onClick={() => onChangeMobileTopOffset(38)}
              >
                {lang === 'ru' ? 'Сброс' : 'Reset'}
              </button>
            )}
          </div>
          <div className="opacity-slider-row">
            <input
              type="range"
              min={0}
              max={64}
              step={2}
              value={mobileTopOffset}
              onChange={(e) => onChangeMobileTopOffset(Number(e.target.value))}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
