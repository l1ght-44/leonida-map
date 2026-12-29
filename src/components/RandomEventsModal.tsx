import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Crosshair,
  ListChecks,
  Minus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Lang, MapPoint } from '../types/map';
import { RandomEventGroup } from '../utils/randomEvents';

type GroupFilter = 'multi' | 'all' | 'pending';

interface RandomEventsModalProps {
  open: boolean;
  kind?: 'events' | 'eggs';
  lang: Lang;
  groups: RandomEventGroup[];
  collected: Set<string>;
  onToggleCollected: (uid: string) => void;
  onSetCollectedMany: (uids: string[], value: boolean) => void;
  onSelectPoint: (pt: MapPoint) => void;
  onClose: () => void;
}

export const RandomEventsModal: React.FC<RandomEventsModalProps> = ({
  open,
  kind = 'events',
  lang,
  groups,
  collected,
  onToggleCollected,
  onSetCollectedMany,
  onSelectPoint,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<GroupFilter>('multi');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  const multiCount = useMemo(
    () => groups.filter((g) => g.points.length >= 2).length,
    [groups],
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((g) => {
      if (filter === 'multi' && g.points.length < 2) return false;
      if (filter === 'pending') {
        const allDone = g.points.every((p) => collected.has(p.uid));
        if (allDone) return false;
      }
      if (q && !g.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [groups, filter, query, collected]);

  if (!open) return null;

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="modal-backdrop ui-overlay" onClick={onClose}>
      <div
        className="progress-modal-panel sync-modal-wide random-events-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={lang === 'ru' ? 'Списки случайных событий' : 'Random Event Groups'}
      >
        <div className="modal-header">
          <div className="modal-title-row">
            <ListChecks size={19} color={kind === 'eggs' ? '#c084fc' : '#ef4444'} />
            <span>
              {kind === 'eggs'
                ? lang === 'ru'
                  ? 'Пасхалки по спискам'
                  : 'Grouped Easter Eggs'
                : lang === 'ru'
                  ? 'Случайные события по спискам'
                  : 'Grouped Random Events'}
            </span>
          </div>
          <button type="button" className="btn-close-circle" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="re-modal-toolbar">
          <div className="cat-filter-search">
            <Search size={15} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                kind === 'eggs'
                  ? lang === 'ru'
                    ? 'Поиск пасхалки по названию...'
                    : 'Search Easter egg...'
                  : lang === 'ru'
                    ? 'Поиск события по названию...'
                    : 'Search random event...'
              }
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear">
                <X size={14} />
              </button>
            )}
          </div>

          <div className="re-filter-chips">
            <button
              type="button"
              className={`search-tab-chip ${filter === 'multi' ? 'active' : ''}`}
              onClick={() => setFilter('multi')}
            >
              {lang === 'ru' ? `Несколько точек (${multiCount})` : `Multi-spawn (${multiCount})`}
            </button>
            <button
              type="button"
              className={`search-tab-chip ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              {lang === 'ru' ? `Все (${groups.length})` : `All (${groups.length})`}
            </button>
            <button
              type="button"
              className={`search-tab-chip ${filter === 'pending' ? 'active' : ''}`}
              onClick={() => setFilter('pending')}
            >
              {lang === 'ru' ? 'Незавершённые' : 'Incomplete'}
            </button>
          </div>
        </div>

        <div className="re-modal-list">
          {filteredGroups.length === 0 ? (
            <div className="search-empty-state">
              {lang === 'ru' ? 'Событий по фильтру не найдено.' : 'No matching events.'}
            </div>
          ) : (
            filteredGroups.map((grp) => {
              const doneCount = grp.points.reduce(
                (acc, p) => acc + (collected.has(p.uid) ? 1 : 0),
                0,
              );
              const total = grp.points.length;
              const allDone = doneCount === total;
              const someDone = doneCount > 0 && !allDone;
              const isExpanded = expandedKeys.has(grp.key);

              return (
                <div
                  key={grp.key}
                  className={`re-group-card ${allDone ? 'all-done' : ''}`}
                >
                  <div className="re-group-header">
                    <button
                      type="button"
                      className={`re-check-box ${
                        allDone ? 'checked' : someDone ? 'partial' : ''
                      }`}
                      onClick={() =>
                        onSetCollectedMany(
                          grp.points.map((p) => p.uid),
                          !allDone,
                        )
                      }
                      title={
                        allDone
                          ? lang === 'ru'
                            ? 'Снять отметку со всех точек события'
                            : 'Unmark all spawn points'
                          : lang === 'ru'
                            ? `Отметить все точки события (${total})`
                            : `Mark all ${total} spawn points`
                      }
                      aria-label={allDone ? 'Unmark all' : 'Mark all'}
                    >
                      {allDone ? (
                        <Check size={14} strokeWidth={3} />
                      ) : someDone ? (
                        <Minus size={14} strokeWidth={3} />
                      ) : null}
                    </button>

                    <button
                      type="button"
                      className="re-group-title-btn"
                      onClick={() => toggleExpand(grp.key)}
                    >
                      <span className="re-group-name">{grp.title}</span>
                      <span className="re-group-meta">
                        <span className={`re-count-pill ${allDone ? 'done' : ''}`}>
                          {doneCount} / {total}
                        </span>
                        {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </span>
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="re-group-points">
                      {grp.points.map((pt, idx) => {
                        const isDone = collected.has(pt.uid);
                        return (
                          <div
                            key={pt.uid}
                            className={`re-point-row ${isDone ? 'done' : ''}`}
                          >
                            <button
                              type="button"
                              className={`re-check-box sm ${isDone ? 'checked' : ''}`}
                              onClick={() => onToggleCollected(pt.uid)}
                              aria-label={isDone ? 'Unmark point' : 'Mark point'}
                            >
                              {isDone && <Check size={12} strokeWidth={3} />}
                            </button>

                            <button
                              type="button"
                              className="re-point-jump"
                              onClick={() => {
                                onSelectPoint(pt);
                                onClose();
                              }}
                            >
                              <span className="re-point-idx">#{idx + 1}</span>
                              <span className="re-point-coords">
                                {Math.round(pt.wx)}, {Math.round(pt.wy)}
                              </span>
                              {pt.isCore ? (
                                <span className="source-badge source-core compact">
                                  <ShieldCheck size={10} />
                                  <span>{lang === 'ru' ? 'Ориг.' : 'Orig.'}</span>
                                </span>
                              ) : (
                                <span className="source-badge source-extra compact">
                                  {lang === 'ru' ? 'Доп.' : 'Extra'}
                                </span>
                              )}
                              <Crosshair size={14} className="re-jump-icon" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
