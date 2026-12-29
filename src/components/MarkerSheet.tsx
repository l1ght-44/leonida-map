import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronUp,
  Compass,
  Copy,
  Crosshair,
  KeyRound,
  ListChecks,
  Maximize2,
  Monitor,
  Moon,
  ShieldCheck,
  Smartphone,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { findQuestForStoreId } from '../data/questsData';
import { Lang, MapPoint } from '../types/map';
import { AtlasIcon } from './AtlasIcon';

export type SheetSnap = 'peek' | 'half' | 'full';

interface MarkerSheetProps {
  point: MapPoint | null;
  nearbyPoints: MapPoint[];
  sameEventPoints?: MapPoint[];
  collectedSet?: Set<string>;
  lang: Lang;
  isMobile: boolean;
  isCollected: boolean;
  note: string;
  onSelectNearby: (pt: MapPoint) => void;
  onJumpToPoint?: (pt: MapPoint) => void;
  onToggleCollected: (uid: string) => void;
  onSetCollectedMany?: (uids: string[], value: boolean) => void;
  onOpenRandomEvents?: () => void;
  onSaveNote: (uid: string, text: string) => void;
  onDeleteCustomPin?: (rawId: string) => void;
  onHidePoint?: (pt: MapPoint) => void;
  onZoomMax: (pt: MapPoint) => void;
  onOpenQuest?: (questId: string, stepIndex?: number) => void;
  onSendBeacon?: (pt: MapPoint) => Promise<number>;
  canSendBeacon?: boolean;
  onClose: () => void;
}

export const MarkerSheet: React.FC<MarkerSheetProps> = ({
  point,
  nearbyPoints,
  sameEventPoints,
  collectedSet,
  lang,
  isMobile,
  isCollected,
  note,
  onSelectNearby,
  onJumpToPoint,
  onToggleCollected,
  onSetCollectedMany,
  onOpenRandomEvents,
  onSaveNote,
  onDeleteCustomPin,
  onHidePoint,
  onZoomMax,
  onOpenQuest,
  onSendBeacon,
  canSendBeacon = true,
  onClose,
}) => {
  const [snap, setSnap] = useState<SheetSnap>('peek');
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedField, setCopiedField] = useState<'code' | 'coords' | null>(null);
  const [beaconSent, setBeaconSent] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const dragStartRef = useRef<{ y: number; time: number } | null>(null);
  const lastSnapChangeRef = useRef(0);
  const prevUidRef = useRef<string | null>(null);
  const openedAtRef = useRef(0);

  // Record point switch time synchronously during render so even a same-frame
  // mobile ghost-click cannot accidentally mark the newly opened pin collected.
  if (point?.uid !== prevUidRef.current) {
    prevUidRef.current = point?.uid ?? null;
    openedAtRef.current = performance.now();
  }

  const changeSnap = (next: SheetSnap | ((prev: SheetSnap) => SheetSnap)) => {
    lastSnapChangeRef.current = performance.now();
    setSnap(next);
  };

  useEffect(() => {
    if (point) {
      lastSnapChangeRef.current = performance.now();
      setSnap('peek');
      setDragOffsetY(0);
      setImgError(false);
      setLightboxOpen(false);
      setBeaconSent(false);
    }
  }, [point?.uid]);

  if (!point) return null;

  const isGhostTapBlocked = () =>
    isMobile && performance.now() - openedAtRef.current < 260;

  const title = lang === 'ru' ? point.titleRu : point.titleEn;
  const category = lang === 'ru' ? point.catRu : point.catEn;
  const description = lang === 'ru' ? point.descRu : point.descEn;
  const whereText = lang === 'ru' ? point.whereRu : point.whereEn;
  const veh = point.vehicle;
  const questMatch = findQuestForStoreId(point.uid);

  const copyText = (text: string, field: 'code' | 'coords') => {
    if (isGhostTapBlocked()) return;
    navigator.clipboard?.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleSafeToggleCollected = () => {
    if (isGhostTapBlocked()) return;
    onToggleCollected(point.uid);
  };

  const handleBeaconClick = async () => {
    if (isGhostTapBlocked() || !onSendBeacon || !point) return;
    await onSendBeacon(point);
    setBeaconSent(true);
    setTimeout(() => setBeaconSent(false), 1800);
  };

  const handleDragStart = (e: React.PointerEvent) => {
    if (!isMobile) return;
    // Skip dragging when user taps action buttons inside the peek header
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea')) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = { y: e.clientY, time: performance.now() };
    setIsDragging(true);
  };

  const handleDragMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current || !isMobile) return;
    const dy = e.clientY - dragStartRef.current.y;
    setDragOffsetY(dy);
  };

  const handleDragEnd = (e: React.PointerEvent) => {
    if (!dragStartRef.current || !isMobile) return;
    const dy = e.clientY - dragStartRef.current.y;
    const dt = Math.max(1, performance.now() - dragStartRef.current.time);
    const velocity = dy / dt; // px / ms

    dragStartRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);

    // Tap on grab handle cycles peek -> half -> full -> peek
    if (Math.abs(dy) < 8 && dt < 260) {
      const fromHandle = (e.currentTarget as HTMLElement).classList.contains('sheet-drag-zone');
      if (fromHandle) {
        changeSnap((prev) => (prev === 'peek' ? 'half' : prev === 'half' ? 'full' : 'peek'));
      }
      return;
    }

    if (dy < -45 || velocity < -0.45) {
      // Swiped up
      changeSnap((prev) => (prev === 'peek' ? (dy < -180 ? 'full' : 'half') : 'full'));
    } else if (dy > 55 || velocity > 0.45) {
      // Swiped down
      if (snap === 'full') {
        changeSnap(dy > 220 ? 'peek' : 'half');
      } else if (snap === 'half') {
        changeSnap('peek');
      } else {
        onClose();
      }
    }
  };

  const coordsString = `${Math.round(point.wx)}, ${Math.round(point.wy)}${
    point.wz !== undefined ? `, ${point.wz}m` : ''
  }`;

  const renderDetailsBody = () => (
    <div className="inspector-body-scroll">
      {/* Quest Chain Callout if marker belongs to one of the 12 quests */}
      {questMatch && onOpenQuest && (
        <div
          className="inspector-quest-callout"
          style={{ borderColor: `${questMatch.quest.color}70` }}
        >
          <div className="quest-callout-eyebrow" style={{ color: questMatch.quest.color }}>
            <Compass size={13} />
            <span>
              {lang === 'ru'
                ? `ЧАСТЬ КВЕСТА · ШАГ ${questMatch.stepIndex + 1} ИЗ ${questMatch.quest.steps.length}`
                : `QUEST CHAIN · STEP ${questMatch.stepIndex + 1} OF ${questMatch.quest.steps.length}`}
            </span>
          </div>
          <div className="quest-callout-title">
            {lang === 'ru' ? questMatch.quest.titleRu : questMatch.quest.titleEn}
          </div>
          <div className="quest-callout-reward">
            🏆 {lang === 'ru' ? questMatch.quest.rewardRu : questMatch.quest.rewardEn}
          </div>
          <button
            type="button"
            className="btn-open-quest-chain"
            style={{
              backgroundColor: `${questMatch.quest.color}24`,
              borderColor: `${questMatch.quest.color}80`,
            }}
            onClick={() => onOpenQuest(questMatch.quest.id, questMatch.stepIndex)}
          >
            {lang === 'ru' ? 'Открыть маршрут квеста' : 'Open Quest Walkthrough'}
          </button>
        </div>
      )}

      {/* Image preview */}
      {point.img && !imgError && (
        <div
          className="inspector-photo-wrap"
          onClick={() => {
            if (performance.now() - lastSnapChangeRef.current < 320) return;
            setLightboxOpen(true);
          }}
        >
          <img
            src={point.img}
            alt={title}
            loading="lazy"
            onError={() => setImgError(true)}
          />
          <button type="button" className="photo-hd-badge" aria-label="Full Image">
            <Maximize2 size={13} />
            <span>HD</span>
          </button>
        </div>
      )}

      {/* Special tags (Core Original / Missable / Night / Prototype / Class) */}
      {(point.isCore || point.isMissable || point.isNight || veh?.proto || veh?.trackerRu) && (
        <div className="inspector-tags-row">
          {point.isCore && (
            <span className="meta-chip chip-core">
              <ShieldCheck size={13} />
              {lang === 'ru' ? 'Оригинальная точка' : 'Original Point'}
            </span>
          )}
          {point.isMissable && (
            <span className="meta-chip chip-danger">
              <AlertTriangle size={13} />
              {lang === 'ru' ? 'Можно пропустить!' : 'Missable!'}
            </span>
          )}
          {point.isNight && (
            <span className="meta-chip chip-night">
              <Moon size={13} />
              00:00–06:00
            </span>
          )}
          {veh?.proto && (
            <span className="meta-chip chip-neutral">
              {lang === 'ru' ? `Прототип: ${veh.protoRu || veh.proto}` : `Proto: ${veh.proto}`}
            </span>
          )}
          {veh?.tracker && (
            <span className={`meta-chip chip-tracker-${veh.tracker}`}>
              {lang === 'ru' ? veh.trackerRu || veh.tracker : veh.trackerEn || veh.tracker}
            </span>
          )}
        </div>
      )}

      {/* Vehicle Stat Bars */}
      {veh && typeof veh.speed === 'number' && (
        <div className="vehicle-stats-card">
          {[
            { label: lang === 'ru' ? 'Скорость' : 'Speed', val: veh.speed },
            { label: lang === 'ru' ? 'Разгон' : 'Accel', val: veh.accel ?? 0 },
            { label: lang === 'ru' ? 'Управление' : 'Handling', val: veh.hand ?? 0 },
            { label: lang === 'ru' ? 'Бездорожье' : 'Offroad', val: veh.offroad ?? 0 },
          ].map((st) => (
            <div key={st.label} className="veh-stat-row">
              <span className="veh-stat-label">{st.label}</span>
              <div className="veh-stat-track">
                <div
                  className="veh-stat-fill"
                  style={{
                    width: `${Math.min(100, st.val * 10)}%`,
                    backgroundColor: point.color,
                  }}
                />
              </div>
              <span className="veh-stat-num">{st.val.toFixed(1)}</span>
            </div>
          ))}
          {(veh.reg || veh.sell) && (
            <div className="veh-economy-row">
              {veh.reg && (
                <span>
                  {lang === 'ru' ? 'Оформление:' : 'Reg:'} <strong>{veh.reg}</strong>
                </span>
              )}
              {veh.sell && (
                <span>
                  {lang === 'ru' ? 'Продажа:' : 'Sell:'} <strong>{veh.sell}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Where / Location & Full Description */}
      {whereText && whereText !== description && (
        <div className="inspector-text-box where-box">{whereText}</div>
      )}
      {description && <div className="inspector-text-box">{description}</div>}

      {/* RAGE Coordinates */}
      <div className="inspector-coords-row">
        <div className="coords-info">
          <span className="coords-caption">
            {lang === 'ru' ? 'Координаты RAGE (м)' : 'RAGE Coords (m)'}
          </span>
          <code className="coords-value">{coordsString}</code>
        </div>
        <button
          type="button"
          className="btn-icon-subtle"
          onClick={() => copyText(coordsString, 'coords')}
          title={lang === 'ru' ? 'Копировать координаты' : 'Copy coordinates'}
        >
          {copiedField === 'coords' ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
        </button>
      </div>

      {/* Grouped Random Event Spawn Points (same event, multiple spawn locations) */}
      {sameEventPoints && sameEventPoints.length > 1 && onSetCollectedMany && (
        <div className="re-inline-card">
          {(() => {
            const doneCount = sameEventPoints.reduce(
              (acc, p) => acc + (collectedSet?.has(p.uid) ? 1 : 0),
              0,
            );
            const allDone = doneCount === sameEventPoints.length;
            return (
              <>
                <div className="re-inline-header">
                  <div className="re-inline-title">
                    <ListChecks size={15} color={point.catId === 10362 ? '#c084fc' : '#ef4444'} />
                    <span>
                      {point.catId === 10362
                        ? lang === 'ru'
                          ? `Точки пасхалки (${doneCount}/${sameEventPoints.length})`
                          : `Easter Egg Points (${doneCount}/${sameEventPoints.length})`
                        : lang === 'ru'
                          ? `Точки события (${doneCount}/${sameEventPoints.length})`
                          : `Event Spawns (${doneCount}/${sameEventPoints.length})`}
                    </span>
                  </div>
                  {onOpenRandomEvents && (
                    <button
                      type="button"
                      className="re-inline-all-link"
                      onClick={onOpenRandomEvents}
                    >
                      {lang === 'ru' ? 'Все списки' : 'All Lists'}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className={`re-inline-batch-btn ${allDone ? 'all-done' : ''}`}
                  onClick={() => {
                    if (isGhostTapBlocked()) return;
                    onSetCollectedMany(
                      sameEventPoints.map((p) => p.uid),
                      !allDone,
                    );
                  }}
                >
                  <Check size={15} />
                  <span>
                    {allDone
                      ? lang === 'ru'
                        ? `Снять отметку со всех (${sameEventPoints.length})`
                        : `Unmark All (${sameEventPoints.length})`
                      : point.catId === 10362
                        ? lang === 'ru'
                          ? `Отметить все точки пасхалки (${sameEventPoints.length})`
                          : `Mark All Points (${sameEventPoints.length})`
                        : lang === 'ru'
                          ? `Отметить все точки события (${sameEventPoints.length})`
                          : `Mark All Spawns (${sameEventPoints.length})`}
                  </span>
                </button>

                <div className="re-inline-list">
                  {sameEventPoints.map((sp, idx) => {
                    const spDone = Boolean(collectedSet?.has(sp.uid));
                    const isCurrent = sp.uid === point.uid;
                    return (
                      <div
                        key={sp.uid}
                        className={`re-point-row compact ${isCurrent ? 'current' : ''} ${
                          spDone ? 'done' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className={`re-check-box sm ${spDone ? 'checked' : ''}`}
                          onClick={() => {
                            if (isGhostTapBlocked()) return;
                            onToggleCollected(sp.uid);
                          }}
                          aria-label={spDone ? 'Unmark point' : 'Mark point'}
                        >
                          {spDone && <Check size={12} strokeWidth={3} />}
                        </button>
                        <button
                          type="button"
                          className="re-point-jump"
                          onClick={() => {
                            if (onJumpToPoint) onJumpToPoint(sp);
                            else onSelectNearby(sp);
                          }}
                        >
                          <span className="re-point-idx">#{idx + 1}</span>
                          <span className="re-point-coords">
                            {Math.round(sp.wx)}, {Math.round(sp.wy)}
                          </span>
                          {sp.isCore ? (
                            <span className="source-badge source-core compact">
                              <ShieldCheck size={10} />
                              <span>{lang === 'ru' ? 'Ориг.' : 'Orig.'}</span>
                            </span>
                          ) : (
                            <span className="source-badge source-extra compact">
                              {lang === 'ru' ? 'Доп.' : 'Extra'}
                            </span>
                          )}
                          <Crosshair size={13} className="re-jump-icon" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Personal Note */}
      <div className="inspector-note-box">
        <label className="note-label">
          <StickyNote size={14} />
          <span>{lang === 'ru' ? 'Личная заметка' : 'Personal Note'}</span>
        </label>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => onSaveNote(point.uid, e.target.value)}
          placeholder={
            lang === 'ru'
              ? 'Добавить заметку для себя...'
              : 'Write a personal note...'
          }
        />
      </div>

      {/* Delete custom pin or hide supplementary (non-6i6) duplicate marker */}
      {point.kind === 'custom' && onDeleteCustomPin ? (
        <button
          type="button"
          className="btn-danger-outline"
          onClick={() => {
            if (isGhostTapBlocked()) return;
            onDeleteCustomPin(String(point.rawId));
          }}
        >
          <Trash2 size={16} />
          <span>{lang === 'ru' ? 'Удалить мою метку' : 'Delete My Pin'}</span>
        </button>
      ) : (
        !point.isCore &&
        point.kind === 'marker' &&
        onHidePoint && (
          <button
            type="button"
            className="btn-danger-outline subtle-hide-btn"
            onClick={() => {
              if (isGhostTapBlocked()) return;
              onHidePoint(point);
            }}
          >
            <Trash2 size={15} />
            <span>
              {lang === 'ru'
                ? 'Удалить метку (скрыть дубль)'
                : 'Delete Marker (Hide Duplicate)'}
            </span>
          </button>
        )
      )}
    </div>
  );

  // Desktop Floating Right Inspector
  if (!isMobile) {
    return (
      <>
        <aside className="desktop-inspector ui-overlay" aria-label="Marker details">
          {nearbyPoints.length > 1 && (
            <div className="nearby-switcher">
              <span className="nearby-label">
                {lang === 'ru'
                  ? `Рядом (${nearbyPoints.length}):`
                  : `Nearby (${nearbyPoints.length}):`}
              </span>
              <div className="nearby-chips">
                {nearbyPoints.map((np) => (
                  <button
                    key={np.uid}
                    type="button"
                    className={`nearby-chip ${np.uid === point.uid ? 'active' : ''}`}
                    onClick={() => onSelectNearby(np)}
                  >
                    <AtlasIcon rect={np.rect} color={np.color} size={18} badgeText={np.badgeLabel} />
                    <span>{(lang === 'ru' ? np.titleRu : np.titleEn).slice(0, 18)}</span>
                    {np.isCore ? (
                      <span className="nearby-src-pill core">
                        {lang === 'ru' ? 'Ориг' : 'Orig'}
                      </span>
                    ) : np.kind === 'marker' ? (
                      <span className="nearby-src-pill extra">
                        {lang === 'ru' ? 'Доп' : 'Ext'}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="inspector-header">
            <div className="inspector-cat-line">
              <AtlasIcon
                rect={point.rect}
                color={point.color}
                size={26}
                badgeText={point.badgeLabel}
              />
              <span className="inspector-cat-text" style={{ color: point.color }}>
                {category}
              </span>
              {point.isCore ? (
                <span
                  className="source-badge source-core"
                  title={
                    lang === 'ru'
                      ? 'Оригинальная ключевая точка (нельзя удалить)'
                      : 'Original core point (protected)'
                  }
                >
                  <ShieldCheck size={12} />
                  <span>{lang === 'ru' ? 'Ориг.' : 'Orig.'}</span>
                </span>
              ) : point.kind === 'marker' ? (
                <span
                  className="source-badge source-extra"
                  title={
                    lang === 'ru'
                      ? 'Дополнительная метка из объединённой базы (можно удалить, если дубль)'
                      : 'Supplementary marker (can be deleted if duplicate)'
                  }
                >
                  {lang === 'ru' ? 'Доп.' : 'Extra'}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              className="btn-close-circle"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <h2 className="inspector-title">{title}</h2>

          {point.code && (
            <button
              type="button"
              className="garage-code-banner"
              onClick={() => copyText(point.code!, 'code')}
            >
              <KeyRound size={16} />
              <span>
                {lang === 'ru' ? 'КОД ГАРАЖА:' : 'GARAGE CODE:'}{' '}
                <strong>{point.code}</strong>
              </span>
              {copiedField === 'code' ? <Check size={16} color="#10b981" /> : <Copy size={15} />}
            </button>
          )}

          <div className="inspector-primary-actions">
            <button
              type="button"
              className={`btn-collect-main ${isCollected ? 'collected' : ''}`}
              onClick={handleSafeToggleCollected}
            >
              <Check size={18} />
              <span>
                {isCollected
                  ? lang === 'ru'
                    ? 'Собрано'
                    : 'Collected'
                  : lang === 'ru'
                    ? 'Отметить собранным'
                    : 'Mark Collected'}
              </span>
            </button>
            {canSendBeacon && onSendBeacon && (
              <button
                type="button"
                className={`btn-zoom-target ${beaconSent ? 'beacon-ok' : ''}`}
                onClick={() => void handleBeaconClick()}
                title={lang === 'ru' ? 'Показать на телефоне' : 'Send to Phone'}
                aria-label="Send to Phone"
              >
                {beaconSent ? <Check size={18} color="#10b981" /> : <Smartphone size={18} />}
              </button>
            )}
            <button
              type="button"
              className="btn-zoom-target"
              onClick={() => onZoomMax(point)}
              title={lang === 'ru' ? 'Приблизить максимум (Z16)' : 'Zoom Max (Z16)'}
            >
              <Crosshair size={18} />
            </button>
          </div>

          {renderDetailsBody()}
        </aside>

        {lightboxOpen && point.img && (
          <div className="photo-lightbox ui-overlay" onClick={() => setLightboxOpen(false)}>
            <img src={point.img} alt={title} />
            <button type="button" className="lightbox-close" aria-label="Close image">
              <X size={22} />
            </button>
          </div>
        )}
      </>
    );
  }

  // Mobile 3-Snap Non-Blocking Draggable Bottom Sheet
  return (
    <>
      {snap === 'full' && (
        <div className="mobile-sheet-backdrop" onClick={() => setSnap('peek')} />
      )}

      <section
        className={`mobile-marker-sheet snap-${snap} ${isDragging ? 'dragging' : ''} ui-overlay`}
        style={
          dragOffsetY !== 0
            ? { transform: `translate3d(0, ${Math.max(-90, dragOffsetY)}px, 0)` }
            : undefined
        }
        aria-label="Marker details"
      >
        {/* Touch Drag Handle Area */}
        <div
          className="sheet-drag-zone"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        >
          <div className="sheet-grab-pill" />
        </div>

        {/* Stacked / Nearby Pins Switcher for Dense Areas */}
        {nearbyPoints.length > 1 && (
          <div className="nearby-switcher mobile">
            <div className="nearby-chips">
              {nearbyPoints.map((np) => (
                <button
                  key={np.uid}
                  type="button"
                  className={`nearby-chip ${np.uid === point.uid ? 'active' : ''}`}
                  onClick={() => onSelectNearby(np)}
                >
                  <AtlasIcon rect={np.rect} color={np.color} size={18} badgeText={np.badgeLabel} />
                  <span>{(lang === 'ru' ? np.titleRu : np.titleEn).slice(0, 16)}</span>
                  {np.isCore ? (
                    <span className="nearby-src-pill core">
                      {lang === 'ru' ? 'Ориг' : 'Orig'}
                    </span>
                  ) : np.kind === 'marker' ? (
                    <span className="nearby-src-pill extra">
                      {lang === 'ru' ? 'Доп' : 'Ext'}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Always-visible Compact Peek Header & Actions */}
        <div
          className="mobile-peek-content"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        >
          <div className="inspector-header">
            <div
              className="inspector-title-block"
              onClick={() => changeSnap((s) => (s === 'peek' ? 'half' : 'peek'))}
            >
              <div className="inspector-cat-line">
                <AtlasIcon
                  rect={point.rect}
                  color={point.color}
                  size={22}
                  badgeText={point.badgeLabel}
                />
                <span className="inspector-cat-text" style={{ color: point.color }}>
                  {category}
                </span>
                {point.isCore ? (
                  <span className="source-badge source-core">
                    <ShieldCheck size={11} />
                    <span>{lang === 'ru' ? 'Ориг.' : 'Orig.'}</span>
                  </span>
                ) : point.kind === 'marker' ? (
                  <span className="source-badge source-extra">
                    {lang === 'ru' ? 'Доп.' : 'Extra'}
                  </span>
                ) : null}
              </div>
              <h2 className="inspector-title">{title}</h2>
            </div>

            <div className="mobile-header-btns">
              {snap === 'peek' && (
                <button
                  type="button"
                  className="btn-expand-hint"
                  onClick={() => changeSnap('half')}
                  aria-label="More details"
                >
                  <ChevronUp size={19} />
                </button>
              )}
              <button
                type="button"
                className="btn-close-circle"
                onClick={onClose}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          {point.code && (
            <button
              type="button"
              className="garage-code-banner compact"
              onClick={() => copyText(point.code!, 'code')}
            >
              <KeyRound size={15} />
              <span>
                {lang === 'ru' ? 'КОД:' : 'CODE:'} <strong>{point.code}</strong>
              </span>
              {copiedField === 'code' ? <Check size={15} color="#10b981" /> : <Copy size={14} />}
            </button>
          )}

          <div className="inspector-primary-actions">
            <button
              type="button"
              className={`btn-collect-main ${isCollected ? 'collected' : ''}`}
              onClick={handleSafeToggleCollected}
            >
              <Check size={19} />
              <span>
                {isCollected
                  ? lang === 'ru'
                    ? 'Собрано'
                    : 'Collected'
                  : lang === 'ru'
                    ? 'Отметить собранным'
                    : 'Mark Collected'}
              </span>
            </button>
            {canSendBeacon && onSendBeacon && (
              <button
                type="button"
                className={`btn-zoom-target ${beaconSent ? 'beacon-ok' : ''}`}
                onClick={() => void handleBeaconClick()}
                aria-label="Send to PC"
              >
                {beaconSent ? <Check size={18} color="#10b981" /> : <Monitor size={18} />}
              </button>
            )}
            <button
              type="button"
              className="btn-zoom-target"
              onClick={() => onZoomMax(point)}
              aria-label="Zoom Z16"
            >
              <Crosshair size={19} />
            </button>
          </div>
        </div>

        {/* Expanded Half / Full Body */}
        {snap !== 'peek' && renderDetailsBody()}
      </section>

      {lightboxOpen && point.img && (
        <div className="photo-lightbox ui-overlay" onClick={() => setLightboxOpen(false)}>
          <img src={point.img} alt={title} />
          <button type="button" className="lightbox-close" aria-label="Close image">
            <X size={22} />
          </button>
        </div>
      )}
    </>
  );
};
