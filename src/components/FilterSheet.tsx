import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ListChecks,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { FilterState, Lang, NormalizedDataset } from '../types/map';
import { PRESETS, formatPresetLabel } from '../utils/presets';
import { AtlasIcon } from './AtlasIcon';

interface FilterSheetProps {
  open: boolean;
  isMobile: boolean;
  lang: Lang;
  dataset: NormalizedDataset;
  filters: FilterState;
  collected: Set<string>;
  customCount: number;
  hiddenCount?: number;
  multiEventGroupsCount?: number;
  multiEggGroupsCount?: number;
  visibleCount: number;
  onApplyPreset: (presetId: string) => void;
  onToggleCategory: (catId: number) => void;
  onToggleGroup: (groupId: number) => void;
  onUpdateFilter: (patch: Partial<FilterState>) => void;
  onOpenRandomEvents?: () => void;
  onOpenEasterEggs?: () => void;
  onOpenHiddenManager?: () => void;
  onClose: () => void;
}

export const FilterSheet: React.FC<FilterSheetProps> = ({
  open,
  isMobile,
  lang,
  dataset,
  filters,
  collected,
  customCount,
  hiddenCount = 0,
  multiEventGroupsCount = 0,
  multiEggGroupsCount = 0,
  visibleCount,
  onApplyPreset,
  onToggleCategory,
  onToggleGroup,
  onUpdateFilter,
  onOpenRandomEvents,
  onOpenEasterEggs,
  onOpenHiddenManager,
  onClose,
}) => {
  const [catQuery, setCatQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(
    () => new Set([99001, 99002, 99003]),
  );

  // Precompute collected counts per category
  const collectedByCat = useMemo(() => {
    const counts = new Map<number, number>();
    for (const uid of collected) {
      const pt = dataset.pointByUid.get(uid);
      if (pt) {
        counts.set(pt.catId, (counts.get(pt.catId) ?? 0) + 1);
      }
    }
    return counts;
  }, [collected, dataset]);

  if (!open) return null;

  const toggleGroupExpand = (gid: number) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(gid)) next.delete(gid);
      else next.add(gid);
      return next;
    });
  };

  const q = catQuery.trim().toLowerCase();

  const content = (
    <aside
      className={`filter-panel ${isMobile ? 'mobile' : 'desktop'} ui-overlay`}
      onClick={(e) => e.stopPropagation()}
      aria-label="Map filters"
    >
      <div className="filter-panel-header">
        <div className="filter-header-title">
          <SlidersHorizontal size={18} />
          <span>{lang === 'ru' ? 'Фильтры и категории' : 'Filters & Categories'}</span>
          <span className="active-count-pill">{visibleCount}</span>
        </div>
        <button type="button" className="btn-close-circle" onClick={onClose} aria-label="Close">
          <X size={19} />
        </button>
      </div>

      <div className="filter-panel-scroll">
        {/* Quick Presets */}
        <div className="filter-section">
          <div className="section-label">
            {lang === 'ru' ? 'Быстрые наборы (можно несколько)' : 'Quick Presets (Multi-select)'}
          </div>
          <div className="presets-grid">
            {PRESETS.map((pr) => {
              const isEmpty =
                filters.enabledCats.size === 0 && !filters.showCurated && !filters.showCodes;
              const isActive =
                pr.id === 'none' ? isEmpty : filters.activePresets.has(pr.id);
              return (
                <button
                  key={pr.id}
                  type="button"
                  className={`preset-btn ${isActive ? 'active' : ''}`}
                  style={
                    isActive && pr.accent
                      ? { borderColor: pr.accent, color: '#ffffff' }
                      : undefined
                  }
                  onClick={() => onApplyPreset(pr.id)}
                >
                  {formatPresetLabel(pr, dataset, lang)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Special Layers & Modifiers */}
        <div className="filter-section">
          <div className="section-label">
            {lang === 'ru' ? 'Особые слои и режим' : 'Special Layers & Modifiers'}
          </div>
          <div className="toggles-list">
            <label className="touch-toggle-row">
              <span>
                {lang === 'ru'
                  ? `Топ-45 Авто/Мото (${dataset.curatedCount})`
                  : `Top-45 Vehicles (${dataset.curatedCount})`}
              </span>
              <input
                type="checkbox"
                checked={filters.showCurated}
                onChange={(e) =>
                  onUpdateFilter({ showCurated: e.target.checked, activePresets: new Set() })
                }
              />
              <span className="ios-switch" />
            </label>

            <label className="touch-toggle-row">
              <span>
                {lang === 'ru'
                  ? `Коды гаражей (${dataset.codesCount})`
                  : `Garage Codes (${dataset.codesCount})`}
              </span>
              <input
                type="checkbox"
                checked={filters.showCodes}
                onChange={(e) =>
                  onUpdateFilter({ showCodes: e.target.checked, activePresets: new Set() })
                }
              />
              <span className="ios-switch" />
            </label>

            <label className="touch-toggle-row">
              <span>
                {lang === 'ru'
                  ? `Мои личные метки (${customCount})`
                  : `My Custom Pins (${customCount})`}
              </span>
              <input
                type="checkbox"
                checked={filters.showCustom}
                onChange={(e) => onUpdateFilter({ showCustom: e.target.checked })}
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

            <label className="touch-toggle-row">
              <span>
                {lang === 'ru' ? 'Умная кластеризация' : 'Smart Clustering'}
              </span>
              <input
                type="checkbox"
                checked={filters.clustering}
                onChange={(e) => onUpdateFilter({ clustering: e.target.checked })}
              />
              <span className="ios-switch" />
            </label>

            <label className="touch-toggle-row">
              <span>
                {lang === 'ru' ? 'Только ночные (00:00–06:00)' : 'Night Only (00:00–06:00)'}
              </span>
              <input
                type="checkbox"
                checked={filters.onlyNight}
                onChange={(e) => onUpdateFilter({ onlyNight: e.target.checked })}
              />
              <span className="ios-switch" />
            </label>

            <label className="touch-toggle-row">
              <span>
                {lang === 'ru' ? 'Только пропускаемые (Missable)' : 'Missable Only'}
              </span>
              <input
                type="checkbox"
                checked={filters.onlyMissable}
                onChange={(e) => onUpdateFilter({ onlyMissable: e.target.checked })}
              />
              <span className="ios-switch" />
            </label>

            {multiEventGroupsCount > 0 && onOpenRandomEvents && (
              <button
                type="button"
                className="filter-re-banner"
                onClick={() => {
                  onClose();
                  onOpenRandomEvents();
                }}
              >
                <ListChecks size={15} />
                <span>
                  {lang === 'ru'
                    ? `Списки случайных событий (${multiEventGroupsCount} групп)`
                    : `Grouped Random Events (${multiEventGroupsCount} groups)`}
                </span>
              </button>
            )}

            {multiEggGroupsCount > 0 && onOpenEasterEggs && (
              <button
                type="button"
                className="filter-egg-banner"
                onClick={() => {
                  onClose();
                  onOpenEasterEggs();
                }}
              >
                <ListChecks size={15} />
                <span>
                  {lang === 'ru'
                    ? `Списки пасхалок (${multiEggGroupsCount} групп)`
                    : `Grouped Easter Eggs (${multiEggGroupsCount} groups)`}
                </span>
              </button>
            )}

            {hiddenCount > 0 && onOpenHiddenManager && (
              <button
                type="button"
                className="filter-hidden-banner"
                onClick={() => {
                  onClose();
                  onOpenHiddenManager();
                }}
              >
                <RotateCcw size={15} />
                <span>
                  {lang === 'ru'
                    ? `Удалённые метки (${hiddenCount}) — восстановить…`
                    : `Deleted Markers (${hiddenCount}) — restore…`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Category Groups Accordion */}
        <div className="filter-section">
          <div className="cat-filter-search">
            <Search size={15} />
            <input
              type="search"
              value={catQuery}
              onChange={(e) => setCatQuery(e.target.value)}
              placeholder={
                lang === 'ru' ? 'Фильтр по названию категории...' : 'Filter categories...'
              }
            />
            {catQuery && (
              <button type="button" onClick={() => setCatQuery('')} aria-label="Clear">
                <X size={14} />
              </button>
            )}
          </div>

          <div className="groups-accordion">
            {dataset.groups.map((grp) => {
              const visibleCats = q
                ? grp.categories.filter(
                    (c) =>
                      c.ru.toLowerCase().includes(q) ||
                      c.en.toLowerCase().includes(q) ||
                      grp.ru.toLowerCase().includes(q),
                  )
                : grp.categories;

              if (visibleCats.length === 0) return null;

              const enabledInGroup = grp.categories.filter((c) =>
                filters.enabledCats.has(c.id),
              ).length;
              const allGroupOn = enabledInGroup === grp.categories.length;
              const someGroupOn = enabledInGroup > 0 && !allGroupOn;
              const isOpen = Boolean(q) || expandedGroups.has(grp.id);

              let groupDone = 0;
              for (const c of grp.categories) {
                groupDone += collectedByCat.get(c.id) ?? 0;
              }

              return (
                <div key={grp.id} className="group-card">
                  <div className="group-header-row">
                    <button
                      type="button"
                      className="group-expand-btn"
                      onClick={() => toggleGroupExpand(grp.id)}
                    >
                      {isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                      <span
                        className="group-color-dot"
                        style={{ backgroundColor: grp.color }}
                      />
                      <span className="group-title">
                        {lang === 'ru' ? grp.ru : grp.en}
                      </span>
                      <span className="group-counter">
                        {groupDone}/{grp.totalCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`group-toggle-pill ${
                        allGroupOn ? 'on' : someGroupOn ? 'partial' : ''
                      }`}
                      onClick={() => onToggleGroup(grp.id)}
                    >
                      {allGroupOn
                        ? lang === 'ru'
                          ? 'Все'
                          : 'All'
                        : someGroupOn
                          ? `${enabledInGroup}`
                          : lang === 'ru'
                            ? 'Выкл'
                            : 'Off'}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="group-cats-list">
                      {visibleCats.map((cat) => {
                        const active = filters.enabledCats.has(cat.id);
                        const done = collectedByCat.get(cat.id) ?? 0;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            className={`cat-item-row ${active ? 'active' : ''}`}
                            onClick={() => onToggleCategory(cat.id)}
                          >
                            <AtlasIcon rect={cat.rect} color={cat.color} size={24} />
                            <span className="cat-item-name">
                              {lang === 'ru' ? cat.ru : cat.en}
                            </span>
                            <span className="cat-item-count">
                              {done > 0 ? `${done}/` : ''}
                              {cat.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {isMobile && (
        <div className="filter-mobile-footer">
          <button type="button" className="btn-apply-filters" onClick={onClose}>
            {lang === 'ru'
              ? `Показать на карте (${visibleCount})`
              : `Show on Map (${visibleCount})`}
          </button>
        </div>
      )}
    </aside>
  );

  if (isMobile) {
    return (
      <div className="modal-backdrop ui-overlay" onClick={onClose}>
        {content}
      </div>
    );
  }

  return content;
};
