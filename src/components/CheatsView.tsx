import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Gamepad2,
  Play,
  Search,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHEAT_CATEGORIES,
  CheatArrow,
  CheatCategory,
  CheatItem,
  CheatPlatform,
  CHEATS_LIST,
  PLATFORM_INFO,
} from '../data/cheatsData';
import { Lang } from '../types/map';
import { HorizontalScroller } from './HorizontalScroller';

type CheatFilter = 'all' | 'featured' | 'unlocked' | CheatCategory;
type TempoId = 'slow' | 'normal' | 'fast';

const TEMPO_MS: Record<TempoId, number> = {
  slow: 680,
  normal: 440,
  fast: 270,
};

const ARROW_GLYPH: Record<CheatArrow, string> = {
  U: '↑',
  D: '↓',
  L: '←',
  R: '→',
};

const ARROW_FREQ: Record<CheatArrow, number> = {
  U: 660,
  R: 554,
  L: 440,
  D: 370,
};

const PLATFORM_KEY = 'leonida_cheat_platform_v1';

interface CheatsViewProps {
  lang: Lang;
  collected: Set<string>;
  onToggleCollected: (storeId: string) => void;
}

export const CheatsView: React.FC<CheatsViewProps> = ({
  lang,
  collected,
  onToggleCollected,
}) => {
  const [platform, setPlatform] = useState<CheatPlatform>(() => {
    try {
      const saved = localStorage.getItem(PLATFORM_KEY);
      if (saved === 'ps5' || saved === 'xbox' || saved === 'pc') return saved;
    } catch {
      // ignore
    }
    return 'ps5';
  });

  const [filter, setFilter] = useState<CheatFilter>('all');
  const [query, setQuery] = useState('');
  const [tempo, setTempo] = useState<TempoId>('normal');
  const [muted, setMuted] = useState(false);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState<number>(-2); // -1 = prep hold, 0..n-1 = arrow, n = complete

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(PLATFORM_KEY, platform);
    } catch {
      // ignore
    }
  }, [platform]);

  const stopRhythm = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    setActiveId(null);
    setStepIdx(-2);
  };

  useEffect(() => {
    return () => {
      stopRhythm();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const playTone = (
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
  ) => {
    if (muted) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtor =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationSec + 0.02);
    } catch {
      // Safe fallback when WebAudio is blocked
    }
  };

  const startRhythm = (cheat: CheatItem) => {
    if (activeId === cheat.id) {
      stopRhythm();
      return;
    }
    stopRhythm();
    setActiveId(cheat.id);
    setStepIdx(-1);

    const stepMs = TEMPO_MS[tempo];
    const prepMs = Math.max(520, Math.round(stepMs * 1.35));
    playTone(260, 0.09, 'sine', 0.09);

    cheat.arrows.forEach((arrow, idx) => {
      const tid = window.setTimeout(() => {
        setStepIdx(idx);
        playTone(ARROW_FREQ[arrow], 0.085, 'triangle', 0.12);
      }, prepMs + idx * stepMs);
      timersRef.current.push(tid);
    });

    const doneTime = prepMs + cheat.arrows.length * stepMs;
    const doneTid = window.setTimeout(() => {
      setStepIdx(cheat.arrows.length);
      playTone(523.25, 0.12, 'sine', 0.1);
      const chime2 = window.setTimeout(() => {
        playTone(783.99, 0.18, 'sine', 0.1);
      }, 85);
      timersRef.current.push(chime2);
      const resetTid = window.setTimeout(() => {
        stopRhythm();
      }, 1350);
      timersRef.current.push(resetTid);
    }, doneTime);
    timersRef.current.push(doneTid);
  };

  const activeCheat = useMemo(
    () => CHEATS_LIST.find((c) => c.id === activeId) ?? null,
    [activeId],
  );

  const qNorm = query.trim().toLowerCase();

  const unlockedCount = useMemo(
    () => CHEATS_LIST.filter((c) => collected.has(c.storeId)).length,
    [collected],
  );

  const filteredCheats = useMemo(() => {
    return CHEATS_LIST.filter((c) => {
      if (filter === 'featured' && !c.featured) return false;
      if (filter === 'unlocked' && !collected.has(c.storeId)) return false;
      if (
        filter !== 'all' &&
        filter !== 'featured' &&
        filter !== 'unlocked' &&
        c.category !== filter
      ) {
        return false;
      }
      if (qNorm) {
        const hay =
          `${c.titleRu} ${c.titleEn} ${c.combo} ${c.unlockRu} ${c.unlockEn}`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [filter, collected, qNorm]);

  const catColorMap = useMemo(() => {
    const map = new Map<CheatCategory, string>();
    CHEAT_CATEGORIES.forEach((c) => map.set(c.id, c.color));
    return map;
  }, []);

  const platInfo = PLATFORM_INFO[platform];

  return (
    <div className="subpage-workspace">
      <div className="subpage-inner cheats-inner">
        <div className="subpage-hero-row wrap">
          <div>
            <h1 className="subpage-title">
              <Gamepad2 size={24} color="#a855f7" />
              <span>{lang === 'ru' ? 'Чит-коды GTA 6 (62)' : 'GTA 6 Cheat Codes (62)'}</span>
            </h1>
            <p className="subpage-subtitle">
              {lang === 'ru'
                ? `Открыто ${unlockedCount} из ${CHEATS_LIST.length} · Встроенный ритм-помощник со звуком для точного ввода стрелок.`
                : `Unlocked ${unlockedCount} / ${CHEATS_LIST.length} · Interactive WebAudio rhythm helper for exact arrow entry.`}
            </p>
          </div>

          <div className="cheats-plat-switch">
            {(['ps5', 'xbox', 'pc'] as CheatPlatform[]).map((p) => (
              <button
                key={p}
                type="button"
                className={`theme-seg-btn ${platform === p ? 'active' : ''}`}
                onClick={() => setPlatform(p)}
              >
                {PLATFORM_INFO[p].label}
              </button>
            ))}
          </div>
        </div>

        {/* Activation & Rhythm Controls */}
        <div className="cheats-toolbar-card">
          <div className="activation-hint-row">
            <span className="hint-pill">
              {lang === 'ru' ? platInfo.hintRu : platInfo.hintEn}
            </span>
            <div className="tempo-controls">
              {(
                [
                  { id: 'slow', ru: 'Медленно', en: 'Slow' },
                  { id: 'normal', ru: 'Норма', en: 'Normal' },
                  { id: 'fast', ru: 'Быстро', en: 'Fast' },
                ] as { id: TempoId; ru: string; en: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`veh-sort-pill ${tempo === t.id ? 'active' : ''}`}
                  onClick={() => setTempo(t.id)}
                >
                  {lang === 'ru' ? t.ru : t.en}
                </button>
              ))}
              <button
                type="button"
                className="btn-mute-toggle"
                onClick={() => setMuted((v) => !v)}
                aria-label="Toggle sound"
              >
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>
          </div>

          <div className="vehicles-search-box">
            <Search size={17} className="search-lead-icon" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'ru'
                  ? 'Поиск чита, эффекта, машины или условия...'
                  : 'Search cheat, effect, vehicle, or unlock...'
              }
            />
            {query && (
              <button type="button" className="btn-clear-input" onClick={() => setQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <HorizontalScroller className="mobile-bleed-scroller" ariaLabel="Cheat categories">
            <button
              type="button"
              className={`search-tab-chip ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              {lang === 'ru' ? `Все (${CHEATS_LIST.length})` : `All (${CHEATS_LIST.length})`}
            </button>
            <button
              type="button"
              className={`search-tab-chip ${filter === 'featured' ? 'active' : ''}`}
              onClick={() => setFilter('featured')}
            >
              {lang === 'ru' ? '★ Топ' : '★ Top'}
            </button>
            <button
              type="button"
              className={`search-tab-chip ${filter === 'unlocked' ? 'active' : ''}`}
              onClick={() => setFilter('unlocked')}
            >
              {lang === 'ru' ? `Открытые (${unlockedCount})` : `Unlocked (${unlockedCount})`}
            </button>
            {CHEAT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`search-tab-chip ${filter === cat.id ? 'active' : ''}`}
                onClick={() => setFilter(cat.id)}
              >
                <span className="chip-dot" style={{ backgroundColor: cat.color }} />
                {lang === 'ru' ? cat.ru : cat.en}
              </button>
            ))}
          </HorizontalScroller>
        </div>

        <div className="cheats-cards-grid">
          {filteredCheats.map((cheat) => {
            const isUnlocked = collected.has(cheat.storeId);
            const isPlaying = activeId === cheat.id;
            const catColor = catColorMap.get(cheat.category) || '#38bdf8';

            return (
              <article
                key={cheat.id}
                className={`cheat-card ${isUnlocked ? 'is-done' : ''} ${
                  isPlaying ? 'is-playing' : ''
                }`}
              >
                <div className="cheat-card-head">
                  <span
                    className="cheat-diff-tag"
                    style={{ borderColor: `${catColor}66`, color: catColor }}
                  >
                    {cheat.difficulty === 'easy'
                      ? lang === 'ru'
                        ? 'ЛЕГКО'
                        : 'EASY'
                      : cheat.difficulty === 'medium'
                        ? lang === 'ru'
                          ? 'СРЕДНЕ'
                          : 'MEDIUM'
                        : lang === 'ru'
                          ? 'ГРИНД'
                          : 'GRIND'}
                  </span>
                  {cheat.featured && <span className="cheat-star-badge">★</span>}
                </div>

                {cheat.img && (
                  <div className="cheat-thumb-strip">
                    <img src={cheat.img} alt={cheat.titleRu} loading="lazy" />
                  </div>
                )}

                <h3>{lang === 'ru' ? cheat.titleRu : cheat.titleEn}</h3>
                <p className="cheat-unlock-text">
                  {lang === 'ru' ? cheat.unlockRu : cheat.unlockEn}
                </p>

                <div className={`cheat-arrows-row plat-${platform}`}>
                  {cheat.arrows.map((arrow, idx) => {
                    const isNow = isPlaying && stepIdx === idx;
                    const isPast = isPlaying && stepIdx > idx;
                    return (
                      <span
                        key={idx}
                        className={`arrow-keycap ${isNow ? 'is-now' : ''} ${
                          isPast ? 'is-past' : ''
                        }`}
                      >
                        {ARROW_GLYPH[arrow]}
                      </span>
                    );
                  })}
                </div>

                <div className="cheat-actions-row">
                  <button
                    type="button"
                    className={`btn-rhythm-play ${isPlaying ? 'playing' : ''}`}
                    onClick={() => startRhythm(cheat)}
                  >
                    {isPlaying ? <Square size={14} /> : <Play size={14} />}
                    <span>
                      {isPlaying
                        ? lang === 'ru'
                          ? 'Стоп'
                          : 'Stop'
                        : lang === 'ru'
                          ? 'Ритм'
                          : 'Rhythm'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`btn-veh-garage ${isUnlocked ? 'done' : ''}`}
                    onClick={() => onToggleCollected(cheat.storeId)}
                  >
                    <Check size={15} />
                    <span>
                      {isUnlocked
                        ? lang === 'ru'
                          ? 'Открыт'
                          : 'Unlocked'
                        : lang === 'ru'
                          ? 'Отметить'
                          : 'Mark'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Sticky Bottom Rhythm Helper HUD */}
      {activeCheat && (
        <div className="rhythm-sticky-hud" role="status">
          <div className="rhythm-hud-left">
            <span className="rhythm-big-cue">
              {stepIdx < 0
                ? '⏱'
                : stepIdx >= activeCheat.arrows.length
                  ? '✓'
                  : ARROW_GLYPH[activeCheat.arrows[stepIdx]]}
            </span>
            <div className="rhythm-hud-meta">
              <strong>
                {stepIdx < 0
                  ? lang === 'ru'
                    ? platInfo.prepRu
                    : platInfo.prepEn
                  : stepIdx >= activeCheat.arrows.length
                    ? lang === 'ru'
                      ? 'ГОТОВО!'
                      : 'COMPLETE!'
                    : lang === 'ru'
                      ? activeCheat.titleRu
                      : activeCheat.titleEn}
              </strong>
              <div className="rhythm-dots-row">
                {activeCheat.arrows.map((a, i) => (
                  <span
                    key={i}
                    className={`rhythm-dot ${stepIdx === i ? 'now' : ''} ${
                      stepIdx > i ? 'past' : ''
                    }`}
                  >
                    {ARROW_GLYPH[a]}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button type="button" className="btn-rhythm-stop" onClick={stopRhythm}>
            <Square size={15} />
          </button>
        </div>
      )}
    </div>
  );
};
