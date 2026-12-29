import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, KeyRound, MapPin, Search, ShieldCheck, X } from 'lucide-react';
import { Lang, MapPoint, RawRegion } from '../types/map';
import { AtlasIcon } from './AtlasIcon';

type SearchTab = 'all' | 'uncollected' | 'vehicles' | 'codes' | 'interiors' | 'regions';

interface SearchSheetProps {
  open: boolean;
  lang: Lang;
  points: MapPoint[];
  regions: RawRegion[];
  collected: Set<string>;
  onSelectPoint: (pt: MapPoint) => void;
  onSelectRegion: (reg: RawRegion) => void;
  onClose: () => void;
}

export const SearchSheet: React.FC<SearchSheetProps> = ({
  open,
  lang,
  points,
  regions,
  collected,
  onSelectPoint,
  onSelectRegion,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const qNorm = query.trim().toLowerCase();

  const matchingRegions = useMemo(() => {
    if (tab !== 'all' && tab !== 'regions') return [];
    if (!qNorm && tab !== 'regions') return [];
    return regions.filter(
      (r) =>
        !qNorm ||
        r.ru.toLowerCase().includes(qNorm) ||
        r.en.toLowerCase().includes(qNorm),
    );
  }, [regions, qNorm, tab]);

  const matchingPoints = useMemo(() => {
    if (tab === 'regions') return [];

    const results: MapPoint[] = [];
    const limit = 80;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];

      if (tab === 'uncollected' && collected.has(p.uid)) continue;
      if (tab === 'vehicles' && p.kind !== 'curated' && !p.vehicle) continue;
      if (tab === 'codes' && !p.code && p.kind !== 'code') continue;
      if (
        tab === 'interiors' &&
        p.catId !== 99101 &&
        p.catId !== 99102 &&
        p.catId !== 99103 &&
        p.catId !== 99104
      ) {
        continue;
      }

      if (qNorm) {
        const tokens = qNorm.split(/\s+/);
        let ok = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!p.searchText.includes(tokens[t])) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      } else if (tab === 'all' || tab === 'uncollected') {
        // Without query on All tab, prioritize Curated Vehicles, Codes, Custom Pins, and Easter Eggs
        if (
          p.kind !== 'custom' &&
          p.kind !== 'code' &&
          p.kind !== 'curated' &&
          p.catId !== 10362
        ) {
          continue;
        }
      }

      results.push(p);
      if (results.length >= limit) break;
    }

    return results;
  }, [points, collected, qNorm, tab]);

  if (!open) return null;

  const tabs: { id: SearchTab; ru: string; en: string }[] = [
    { id: 'all', ru: 'Все', en: 'All' },
    { id: 'uncollected', ru: 'Не собрано', en: 'Uncollected' },
    { id: 'vehicles', ru: 'Авто (274)', en: 'Vehicles' },
    { id: 'codes', ru: 'Коды гаражей', en: 'Garage Codes' },
    { id: 'interiors', ru: 'Помещения', en: 'Interiors' },
    { id: 'regions', ru: 'Районы (40)', en: 'Districts' },
  ];

  return (
    <div className="modal-backdrop ui-overlay" onClick={onClose}>
      <div
        className="search-sheet-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Search map"
      >
        <div className="search-input-header">
          <Search size={19} className="search-lead-icon" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'ru'
                ? 'Поиск меток, авто, кодов (092319), районов...'
                : 'Search markers, vehicles, codes, districts...'
            }
          />
          {query && (
            <button
              type="button"
              className="btn-clear-input"
              onClick={() => setQuery('')}
              aria-label="Clear"
            >
              <X size={16} />
            </button>
          )}
          <button type="button" className="btn-close-text" onClick={onClose}>
            {lang === 'ru' ? 'Закрыть' : 'Close'}
          </button>
        </div>

        <div className="search-tabs-scroll">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`search-tab-chip ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {lang === 'ru' ? t.ru : t.en}
            </button>
          ))}
        </div>

        <div className="search-results-list">
          {matchingRegions.map((reg) => (
            <button
              key={reg.en}
              type="button"
              className="search-result-row region-row"
              onClick={() => {
                onSelectRegion(reg);
                onClose();
              }}
            >
              <span className="region-icon-box">
                <MapPin size={17} />
              </span>
              <div className="result-main">
                <span className="result-title">{lang === 'ru' ? reg.ru : reg.en}</span>
                <span className="result-sub">
                  {lang === 'ru' ? 'Район Леониды' : 'Leonida District'}
                </span>
              </div>
            </button>
          ))}

          {matchingPoints.map((pt) => {
            const isDone = collected.has(pt.uid);
            return (
              <button
                key={pt.uid}
                type="button"
                className={`search-result-row ${isDone ? 'is-done' : ''}`}
                onClick={() => {
                  onSelectPoint(pt);
                  onClose();
                }}
              >
                <AtlasIcon
                  rect={pt.rect}
                  color={pt.color}
                  size={30}
                  badgeText={pt.badgeLabel}
                />
                <div className="result-main">
                  <span className="result-title">
                    {lang === 'ru' ? pt.titleRu : pt.titleEn}
                  </span>
                  <span className="result-sub">
                    <span style={{ color: pt.color }}>
                      {lang === 'ru' ? pt.catRu : pt.catEn}
                    </span>
                    {pt.vehicle?.proto && ` · ${pt.vehicle.proto}`}
                  </span>
                </div>
                {pt.isCore ? (
                  <span className="source-badge source-core compact">
                    <ShieldCheck size={11} />
                    <span>{lang === 'ru' ? 'Ориг.' : 'Orig.'}</span>
                  </span>
                ) : pt.kind === 'marker' ? (
                  <span className="source-badge source-extra compact">
                    {lang === 'ru' ? 'Доп.' : 'Extra'}
                  </span>
                ) : null}
                {pt.code && (
                  <span className="result-code-pill">
                    <KeyRound size={12} />
                    {pt.code}
                  </span>
                )}
                {isDone && (
                  <span className="result-done-badge">
                    <Check size={15} />
                  </span>
                )}
              </button>
            );
          })}

          {matchingRegions.length === 0 && matchingPoints.length === 0 && (
            <div className="search-empty-state">
              {lang === 'ru'
                ? 'Ничего не найдено. Попробуйте другое слово или код.'
                : 'No matches found. Try another keyword or code.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
