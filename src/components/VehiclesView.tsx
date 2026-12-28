import React, { useMemo, useState } from 'react';
import { Car, Check, Copy, EyeOff, KeyRound, MapPin, Search, X } from 'lucide-react';
import { CatalogVehicleEntry, GarageCodeEntry, Lang } from '../types/map';
import { HorizontalScroller } from './HorizontalScroller';

type CatalogFilter =
  | 'all'
  | 'exclusive'
  | 'moto'
  | 'yellow'
  | 'red'
  | 'water_air'
  | 'police'
  | 'standout'
  | 'notracker'
  | 'codes';

type CatalogSort = 'featured' | 'speed' | 'accel' | 'hand' | 'sell' | 'name';

interface VehiclesViewProps {
  lang: Lang;
  vehicles: CatalogVehicleEntry[];
  codes: GarageCodeEntry[];
  collected: Set<string>;
  onToggleCollected: (pointUid: string) => void;
  onShowOnMap: (pointUid: string) => void;
}

function parseMoney(val?: string): number {
  if (!val) return 0;
  const num = Number(val.replace(/[^\d.]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

function sanitizeClass(vclass?: string): string {
  if (!vclass) return '';
  const trimmed = vclass.trim();
  if (trimmed.startsWith('.') || trimmed.length > 28) return '';
  return trimmed;
}

export const VehiclesView: React.FC<VehiclesViewProps> = ({
  lang,
  vehicles,
  codes,
  collected,
  onToggleCollected,
  onShowOnMap,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [collection, setCollection] = useState<string>('all');
  const [hideCollected, setHideCollected] = useState(false);
  const [sort, setSort] = useState<CatalogSort>('featured');
  const [limit, setLimit] = useState(60);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const qNorm = query.trim().toLowerCase();

  // Dynamic exact counts
  const counts = useMemo(() => {
    let exclusive = 0;
    let moto = 0;
    let yellow = 0;
    let red = 0;
    let waterAir = 0;
    let police = 0;
    let standout = 0;
    let notracker = 0;

    for (const entry of vehicles) {
      const v = entry.vehicle;
      if (v.section === 'exclusive') exclusive++;
      if (v.kind === 'moto' || v.section === 'moto') moto++;
      if (v.tracker === 'yellow') yellow++;
      if (v.tracker === 'red') red++;
      if (v.kind === 'boat' || v.kind === 'air') waterAir++;
      if (v.kind === 'police') police++;
      if (!entry.isCurated) standout++;
      if (!v.tracker || v.tracker === 'none') notracker++;
    }

    return {
      all: vehicles.length,
      exclusive,
      moto,
      yellow,
      red,
      water_air: waterAir,
      police,
      standout,
      notracker,
      codes: codes.length,
    };
  }, [vehicles, codes]);

  // Unique collections dropdown from standouts (and curated when relevant)
  const collectionOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of vehicles) {
      if (entry.isCurated) continue;
      const en = entry.vehicle.collectionEn?.trim();
      const ru = entry.vehicle.collectionRu?.trim();
      if (en && !map.has(en)) {
        map.set(en, ru || en);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [vehicles]);

  const filteredCodes = useMemo(() => {
    if (filter !== 'codes') return [];
    return codes.filter((c) => {
      if (hideCollected && collected.has(c.pointUid)) return false;
      if (!qNorm) return true;
      const text =
        `${c.raw.code} ${c.raw.titleRu} ${c.raw.titleEn} ${c.raw.whereRu} ${c.raw.whereEn}`.toLowerCase();
      return text.includes(qNorm);
    });
  }, [codes, filter, hideCollected, collected, qNorm]);

  const filteredVehicles = useMemo(() => {
    if (filter === 'codes') return [];

    const out = vehicles.filter((entry) => {
      const v = entry.vehicle;
      if (hideCollected && collected.has(entry.pointUid)) return false;
      if (filter === 'exclusive' && v.section !== 'exclusive') return false;
      if (filter === 'moto' && v.kind !== 'moto' && v.section !== 'moto') return false;
      if (filter === 'yellow' && v.tracker !== 'yellow') return false;
      if (filter === 'red' && v.tracker !== 'red') return false;
      if (filter === 'water_air' && v.kind !== 'boat' && v.kind !== 'air') return false;
      if (filter === 'police' && v.kind !== 'police') return false;
      if (filter === 'standout' && entry.isCurated) return false;
      if (filter === 'notracker' && v.tracker && v.tracker !== 'none') return false;
      if (collection !== 'all' && v.collectionEn?.trim() !== collection) return false;

      if (qNorm) {
        const hay =
          `${v.nameRu} ${v.name} ${v.proto ?? ''} ${v.protoRu ?? ''} ${v.vclass ?? ''} ${v.collectionRu ?? ''} ${v.collectionEn ?? ''} ${v.whereRu ?? ''} ${v.whereEn ?? ''} ${v.districtRu ?? ''} ${v.code ?? ''}`.toLowerCase();
        const tokens = qNorm.split(/\s+/);
        for (const t of tokens) {
          if (!hay.includes(t)) return false;
        }
      }
      return true;
    });

    if (sort !== 'featured') {
      out.sort((a, b) => {
        if (sort === 'speed') return (b.vehicle.speed ?? 0) - (a.vehicle.speed ?? 0);
        if (sort === 'accel') return (b.vehicle.accel ?? 0) - (a.vehicle.accel ?? 0);
        if (sort === 'hand') return (b.vehicle.hand ?? 0) - (a.vehicle.hand ?? 0);
        if (sort === 'sell') return parseMoney(b.vehicle.sell) - parseMoney(a.vehicle.sell);
        return (a.vehicle.name || '').localeCompare(b.vehicle.name || '');
      });
    }

    return out;
  }, [vehicles, collected, filter, collection, hideCollected, qNorm, sort]);

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const shownVehicles = filteredVehicles.slice(0, limit);
  const hasMore = filteredVehicles.length > shownVehicles.length;

  const filterChips: { id: CatalogFilter; ru: string; en: string }[] = [
    { id: 'all', ru: `Все (${counts.all})`, en: `All (${counts.all})` },
    {
      id: 'exclusive',
      ru: `Топ-Эксклюзивы (${counts.exclusive})`,
      en: `Top Exclusives (${counts.exclusive})`,
    },
    {
      id: 'moto',
      ru: `Мотоциклы (${counts.moto})`,
      en: `Motorcycles (${counts.moto})`,
    },
    {
      id: 'yellow',
      ru: `Жёлтый трекер (${counts.yellow})`,
      en: `Yellow Tracker (${counts.yellow})`,
    },
    {
      id: 'red',
      ru: `Красный трекер (${counts.red})`,
      en: `Red Tracker (${counts.red})`,
    },
    {
      id: 'water_air',
      ru: `Лодки и авиация (${counts.water_air})`,
      en: `Boats & Aircraft (${counts.water_air})`,
    },
    {
      id: 'police',
      ru: `Полиция (${counts.police})`,
      en: `Law & Order (${counts.police})`,
    },
    {
      id: 'standout',
      ru: `Standout / Редкие (${counts.standout})`,
      en: `Standout / Rare (${counts.standout})`,
    },
    {
      id: 'notracker',
      ru: `Без трекера (${counts.notracker})`,
      en: `No Tracker (${counts.notracker})`,
    },
    {
      id: 'codes',
      ru: `Коды гаражей (${counts.codes})`,
      en: `Garage Codes (${counts.codes})`,
    },
  ];

  const totalCollectedVehicles = useMemo(
    () => vehicles.filter((e) => collected.has(e.pointUid)).length,
    [vehicles, collected],
  );

  return (
    <div className="subpage-workspace">
      <div className="subpage-inner">
        <div className="subpage-hero-row">
          <div>
            <h1 className="subpage-title">
              <Car size={24} color="#ffd43b" />
              <span>
                {lang === 'ru' ? 'Каталог транспорта и кодов' : 'Vehicles & Garage Codes'}
              </span>
            </h1>
            <p className="subpage-subtitle">
              {lang === 'ru'
                ? `В гараже отмечено ${totalCollectedVehicles} из ${vehicles.length} · Показано: ${filter === 'codes' ? filteredCodes.length : filteredVehicles.length}`
                : `Owned ${totalCollectedVehicles} / ${vehicles.length} · Showing: ${filter === 'codes' ? filteredCodes.length : filteredVehicles.length}`}
            </p>
          </div>
        </div>

        <div className="vehicles-toolbar-card">
          <div className="vehicles-search-box">
            <Search size={17} className="search-lead-icon" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(60);
              }}
              placeholder={
                lang === 'ru'
                  ? 'Модель, прототип (Bugatti), коллекция, код...'
                  : 'Model, prototype (Bugatti), collection, code...'
              }
            />
            {query && (
              <button type="button" className="btn-clear-input" onClick={() => setQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <HorizontalScroller className="mobile-bleed-scroller" ariaLabel="Vehicle filters">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`search-tab-chip ${filter === chip.id ? 'active' : ''}`}
                onClick={() => {
                  setFilter(chip.id);
                  setCollection('all');
                  setLimit(60);
                }}
              >
                {lang === 'ru' ? chip.ru : chip.en}
              </button>
            ))}
          </HorizontalScroller>

          <div className="vehicles-meta-filters">
            {filter !== 'codes' && (
              <>
                <select
                  className="styled-select"
                  value={collection}
                  onChange={(e) => {
                    setCollection(e.target.value);
                    setLimit(60);
                  }}
                  aria-label="Collection filter"
                >
                  <option value="all">
                    {lang === 'ru' ? 'Все коллекции' : 'All Collections'}
                  </option>
                  {collectionOptions.map(([en, ru]) => (
                    <option key={en} value={en}>
                      {lang === 'ru' ? ru : en}
                    </option>
                  ))}
                </select>

                <select
                  className="styled-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as CatalogSort)}
                  aria-label="Sort vehicles"
                >
                  <option value="featured">
                    {lang === 'ru' ? 'По умолчанию (Топ)' : 'Featured Order'}
                  </option>
                  <option value="speed">
                    {lang === 'ru' ? 'Скорость ↓' : 'Speed ↓'}
                  </option>
                  <option value="accel">
                    {lang === 'ru' ? 'Разгон ↓' : 'Accel ↓'}
                  </option>
                  <option value="hand">
                    {lang === 'ru' ? 'Управление ↓' : 'Handling ↓'}
                  </option>
                  <option value="sell">
                    {lang === 'ru' ? 'Цена продажи ↓' : 'Sell Price ↓'}
                  </option>
                  <option value="name">
                    {lang === 'ru' ? 'По названию (A–Z)' : 'Name (A–Z)'}
                  </option>
                </select>
              </>
            )}

            <button
              type="button"
              className={`pill-toggle-btn ${hideCollected ? 'active' : ''}`}
              onClick={() => setHideCollected((v) => !v)}
            >
              <EyeOff size={15} />
              <span>{lang === 'ru' ? 'Скрыть собранные' : 'Hide Collected'}</span>
            </button>
          </div>
        </div>

        {filter === 'codes' ? (
          <div className="vehicles-cards-grid wide">
            {filteredCodes.map((entry) => {
              const isDone = collected.has(entry.pointUid);
              return (
                <article
                  key={entry.pointUid}
                  className={`veh-card code-card ${isDone ? 'is-done' : ''}`}
                >
                  <div className="veh-card-thumb">
                    {entry.imgUrl ? (
                      <img src={entry.imgUrl} alt={entry.raw.titleRu} loading="lazy" />
                    ) : (
                      <div className="veh-thumb-placeholder">
                        <KeyRound size={28} color="#a855f7" />
                      </div>
                    )}
                    <span className="veh-pin-badge code">#{entry.raw.pin}</span>
                  </div>

                  <div className="veh-card-body">
                    <h3 className="veh-card-title">
                      {lang === 'ru' ? entry.raw.titleRu : entry.raw.titleEn}
                    </h3>
                    <p className="veh-card-proto">
                      {lang === 'ru' ? entry.raw.whereRu : entry.raw.whereEn}
                    </p>

                    <button
                      type="button"
                      className="garage-code-banner compact"
                      onClick={() => copyCode(entry.raw.code)}
                    >
                      <KeyRound size={14} />
                      <strong>{entry.raw.code}</strong>
                      {copiedCode === entry.raw.code ? (
                        <Check size={14} color="#10b981" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>

                    <div className="veh-card-actions">
                      <button
                        type="button"
                        className={`btn-veh-garage ${isDone ? 'done' : ''}`}
                        onClick={() => onToggleCollected(entry.pointUid)}
                      >
                        <Check size={15} />
                        <span>
                          {isDone
                            ? lang === 'ru'
                              ? 'Собрано'
                              : 'Collected'
                            : lang === 'ru'
                              ? 'В гараже'
                              : 'In Garage'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="btn-veh-map"
                        onClick={() => onShowOnMap(entry.pointUid)}
                      >
                        <MapPin size={15} />
                        <span>{lang === 'ru' ? 'На карте' : 'Map'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <>
            <div className="vehicles-cards-grid wide">
              {shownVehicles.map((entry) => {
                const v = entry.vehicle;
                const isDone = collected.has(entry.pointUid);
                const title = lang === 'ru' ? v.nameRu || v.name : v.name || v.nameRu;
                const tracker = v.tracker || 'none';
                const cleanClass = sanitizeClass(v.vclass);
                const protoText = lang === 'ru' ? v.protoRu || v.proto : v.proto;
                return (
                  <article
                    key={entry.pointUid}
                    className={`veh-card ${isDone ? 'is-done' : ''}`}
                  >
                    <div className="veh-card-thumb">
                      {entry.imgUrl ? (
                        <img src={entry.imgUrl} alt={title} loading="lazy" />
                      ) : (
                        <div className="veh-thumb-placeholder">
                          <Car size={30} color="#64748b" />
                        </div>
                      )}
                      {entry.isCurated && v.pin && (
                        <span className="veh-pin-badge">#{v.pin}</span>
                      )}
                      <span className={`veh-tracker-dot tracker-${tracker}`}>
                        {tracker === 'none'
                          ? lang === 'ru'
                            ? 'Без трекера'
                            : 'No Tracker'
                          : tracker === 'yellow'
                            ? lang === 'ru'
                              ? 'Жёлтый'
                              : 'Yellow'
                            : lang === 'ru'
                              ? 'Красный'
                              : 'Red'}
                      </span>
                    </div>

                    <div className="veh-card-body">
                      <h3 className="veh-card-title">{title}</h3>
                      <p className="veh-card-proto">
                        {protoText}
                        {protoText && cleanClass ? ' · ' : ''}
                        {cleanClass}
                      </p>

                      {v.code && (
                        <button
                          type="button"
                          className="veh-code-chip"
                          onClick={() => copyCode(v.code!)}
                        >
                          <KeyRound size={12} />
                          <span>{v.code}</span>
                          {copiedCode === v.code ? (
                            <Check size={12} color="#10b981" />
                          ) : (
                            <Copy size={11} />
                          )}
                        </button>
                      )}

                      {typeof v.speed === 'number' && (
                        <div className="veh-mini-stats">
                          <div className="mini-stat-bar">
                            <span>SPD</span>
                            <div className="track">
                              <div style={{ width: `${Math.min(100, v.speed * 10)}%` }} />
                            </div>
                            <strong>{v.speed.toFixed(1)}</strong>
                          </div>
                          <div className="mini-stat-bar">
                            <span>ACC</span>
                            <div className="track">
                              <div
                                style={{
                                  width: `${Math.min(100, (v.accel ?? 0) * 10)}%`,
                                  backgroundColor: '#38bdf8',
                                }}
                              />
                            </div>
                            <strong>{(v.accel ?? 0).toFixed(1)}</strong>
                          </div>
                          <div className="mini-stat-bar">
                            <span>HND</span>
                            <div className="track">
                              <div
                                style={{
                                  width: `${Math.min(100, (v.hand ?? 0) * 10)}%`,
                                  backgroundColor: '#a855f7',
                                }}
                              />
                            </div>
                            <strong>{(v.hand ?? 0).toFixed(1)}</strong>
                          </div>
                        </div>
                      )}

                      <div className="veh-card-actions">
                        <button
                          type="button"
                          className={`btn-veh-garage ${isDone ? 'done' : ''}`}
                          onClick={() => onToggleCollected(entry.pointUid)}
                        >
                          <Check size={15} />
                          <span>
                            {isDone
                              ? lang === 'ru'
                                ? 'В гараже'
                                : 'Owned'
                              : lang === 'ru'
                                ? 'Отметить'
                                : 'Collect'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn-veh-map"
                          onClick={() => onShowOnMap(entry.pointUid)}
                        >
                          <MapPin size={15} />
                          <span>{lang === 'ru' ? 'На карте' : 'Map'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasMore && (
              <div className="veh-load-more-wrap">
                <button
                  type="button"
                  className="btn-load-more"
                  onClick={() => setLimit((prev) => prev + 60)}
                >
                  {lang === 'ru'
                    ? `Показать ещё (${filteredVehicles.length - shownVehicles.length})`
                    : `Show more (${filteredVehicles.length - shownVehicles.length})`}
                </button>
              </div>
            )}

            {shownVehicles.length === 0 && (
              <div className="search-empty-state">
                {lang === 'ru'
                  ? 'Транспорт не найден. Попробуйте сбросить фильтры.'
                  : 'No vehicles found. Try clearing filters.'}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
