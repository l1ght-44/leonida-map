import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  GitBranch,
  RotateCcw,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  BEST_ENDINGS_STATE,
  DEFAULT_ENDINGS_STATE,
  ENDING_BRANCHES,
  EndingsSimState,
  evaluateEnding,
  PROFILE_TIERS,
  RELATIONSHIP_TIERS,
  SAVINGS_GOAL,
  SAVINGS_PRESETS,
} from '../data/endingsData';
import { Lang } from '../types/map';

const STORAGE_KEY = 'leonida_endings_sim_v1';

function loadSimState(): EndingsSimState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_ENDINGS_STATE, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_ENDINGS_STATE;
}

function formatUsd(val: number): string {
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 2)}M`;
  if (val >= 1_000) return `$${Math.round(val / 1_000)}K`;
  return `$${val}`;
}

interface EndingsViewProps {
  lang: Lang;
}

export const EndingsView: React.FC<EndingsViewProps> = ({ lang }) => {
  const [state, setState] = useState<EndingsSimState>(() => loadSimState());
  const [spoilerShield, setSpoilerShield] = useState(true);
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const evalRes = useMemo(() => evaluateEnding(state), [state]);

  const toggleBranchReveal = (id: string) => {
    setRevealedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeRevealed = !spoilerShield || Boolean(revealedMap[evalRes.branch.id]);

  return (
    <div className="subpage-workspace">
      <div className="subpage-inner">
        <div className="subpage-hero-row wrap">
          <div>
            <h1 className="subpage-title">
              <GitBranch size={24} color="#ec4899" />
              <span>
                {lang === 'ru'
                  ? 'Калькулятор финалов (7 веток / 14 вариаций)'
                  : 'Endings Calculator (7 Branches / 14 Variations)'}
              </span>
            </h1>
            <p className="subpage-subtitle">
              {lang === 'ru'
                ? 'Щит спойлеров включён по умолчанию — проверяйте требования без раскрытия сюжета.'
                : 'Spoiler shield is ON by default so you can plan your playthrough safely.'}
            </p>
          </div>

          <div className="endings-header-actions">
            <button
              type="button"
              className={`pill-toggle-btn ${spoilerShield ? 'shield-on' : ''}`}
              onClick={() => setSpoilerShield((v) => !v)}
            >
              <Shield size={15} />
              <span>
                {spoilerShield
                  ? lang === 'ru'
                    ? 'Спойлеры скрыты'
                    : 'Spoilers Hidden'
                  : lang === 'ru'
                    ? 'Спойлеры открыты'
                    : 'Spoilers Shown'}
              </span>
            </button>

            <button
              type="button"
              className="btn-best-recipe"
              onClick={() => setState(BEST_ENDINGS_STATE)}
            >
              <Sparkles size={15} />
              <span>{lang === 'ru' ? 'Лучший финал' : 'Best Recipe'}</span>
            </button>

            <button
              type="button"
              className="btn-icon-reset"
              onClick={() => setState(DEFAULT_ENDINGS_STATE)}
              title={lang === 'ru' ? 'Сбросить' : 'Reset'}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>

        <div className="endings-layout-grid">
          {/* Left Column: 4 Interactive Inputs */}
          <div className="endings-inputs-col">
            {/* 01 Relationship */}
            <div className="sim-card">
              <div className="sim-card-label">
                <span>01</span>
                <strong>{lang === 'ru' ? 'Отношения Джейсона и Люсии' : 'Jason & Lucia Relationship'}</strong>
              </div>
              <div className="sim-tier-grid cols-4">
                {RELATIONSHIP_TIERS.map((tier) => {
                  const active = state.relationship === tier.value;
                  return (
                    <button
                      key={tier.value}
                      type="button"
                      className={`sim-tier-btn ${active ? 'active' : ''}`}
                      style={active ? { borderColor: tier.color } : undefined}
                      onClick={() =>
                        setState((s) => ({
                          ...s,
                          relationship: tier.value as 1 | 2 | 3 | 4,
                          brokeUpEarly: tier.value === 1 ? s.brokeUpEarly : false,
                        }))
                      }
                    >
                      <span className="tier-badge" style={{ color: tier.color }}>
                        {tier.badge}
                      </span>
                      <span className="tier-name">{lang === 'ru' ? tier.ru : tier.en}</span>
                      <span className="tier-sub">{lang === 'ru' ? tier.subRu : tier.subEn}</span>
                    </button>
                  );
                })}
              </div>

              {state.relationship === 1 && (
                <label className="sim-checkbox-row">
                  <input
                    type="checkbox"
                    checked={state.brokeUpEarly}
                    onChange={(e) =>
                      setState((s) => ({ ...s, brokeUpEarly: e.target.checked }))
                    }
                  />
                  <span>
                    {lang === 'ru'
                      ? 'Пара официально разошлась до финала'
                      : 'Formally broke up before the finale'}
                  </span>
                </label>
              )}
            </div>

            {/* 02 Criminal Profile */}
            <div className="sim-card">
              <div className="sim-card-label">
                <span>02</span>
                <strong>{lang === 'ru' ? 'Криминальный профиль' : 'Criminal Profile'}</strong>
              </div>
              <div className="sim-tier-grid cols-5">
                {PROFILE_TIERS.map((tier) => {
                  const active = state.profile === tier.value;
                  return (
                    <button
                      key={tier.value}
                      type="button"
                      className={`sim-tier-btn ${active ? 'active' : ''}`}
                      style={active ? { borderColor: tier.color } : undefined}
                      onClick={() =>
                        setState((s) => ({
                          ...s,
                          profile: tier.value as 1 | 2 | 3 | 4 | 5,
                        }))
                      }
                    >
                      <span className="tier-badge" style={{ color: tier.color }}>
                        {tier.badge}
                      </span>
                      <span className="tier-name">{lang === 'ru' ? tier.ru : tier.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 03 BuckMe Family Savings */}
            <div className="sim-card">
              <div className="sim-card-label spread">
                <div>
                  <span>03</span>
                  <strong>{lang === 'ru' ? 'Накопления BuckMe' : 'BuckMe Family Savings'}</strong>
                </div>
                <code className={`savings-readout ${evalRes.savingsMet ? 'met' : ''}`}>
                  {formatUsd(state.savingsUsd)} / $2M
                </code>
              </div>

              <input
                type="range"
                className="sim-range-slider"
                min={0}
                max={2_500_000}
                step={25_000}
                value={state.savingsUsd}
                onChange={(e) =>
                  setState((s) => ({ ...s, savingsUsd: Number(e.target.value) }))
                }
              />

              <div className="savings-presets-row">
                {SAVINGS_PRESETS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`savings-preset-pill ${state.savingsUsd === val ? 'active' : ''} ${
                      val >= SAVINGS_GOAL ? 'goal' : ''
                    }`}
                    onClick={() => setState((s) => ({ ...s, savingsUsd: val }))}
                  >
                    {formatUsd(val)}
                  </button>
                ))}
              </div>
            </div>

            {/* 04 Chapter 5 Choices */}
            <div className="sim-card">
              <div className="sim-card-label">
                <span>04</span>
                <strong>
                  {lang === 'ru'
                    ? 'Выборы Главы 5 (Protective Custody)'
                    : 'Chapter 5 Choices (Protective Custody)'}
                </strong>
              </div>

              <div className="choice-split-block">
                <span className="choice-sub-label">
                  {lang === 'ru' ? 'Развилка 1 · Встреча с Мендесом' : 'Split 1 · Méndez Encounter'}
                </span>
                <div className="choice-two-col">
                  <button
                    type="button"
                    className={`choice-btn ${state.mendezChoice === 'shoot' ? 'active' : ''}`}
                    onClick={() => setState((s) => ({ ...s, mendezChoice: 'shoot' }))}
                  >
                    {lang === 'ru' ? 'Стрелять (R2 / RT)' : 'Shoot (R2 / RT)'}
                  </button>
                  <button
                    type="button"
                    className={`choice-btn danger ${state.mendezChoice === 'deal' ? 'active' : ''}`}
                    onClick={() => setState((s) => ({ ...s, mendezChoice: 'deal' }))}
                  >
                    {lang === 'ru' ? 'Принять сделку (X / A)' : 'Take Deal (X / A)'}
                  </button>
                </div>
              </div>

              {state.mendezChoice === 'shoot' && !(state.relationship === 1 && state.brokeUpEarly) && (
                <div className="choice-split-block">
                  <span className="choice-sub-label">
                    {state.relationship >= 2
                      ? lang === 'ru'
                        ? 'Развилка 2 · Мост Ки-Ленто'
                        : 'Split 2 · Key Lento Bridge'
                      : lang === 'ru'
                        ? 'Развилка 2 · Башня Джорджио'
                        : 'Split 2 · Giorgio’s Tower'}
                  </span>
                  {state.relationship >= 2 ? (
                    <div className="choice-two-col">
                      <button
                        type="button"
                        className={`choice-btn ${state.bridgeChoice === 'swim' ? 'active' : ''}`}
                        onClick={() => setState((s) => ({ ...s, bridgeChoice: 'swim' }))}
                      >
                        {lang === 'ru' ? 'В воду (Swim For It)' : 'Swim For It'}
                      </button>
                      <button
                        type="button"
                        className={`choice-btn danger ${state.bridgeChoice === 'no_surrender' ? 'active' : ''}`}
                        onClick={() =>
                          setState((s) => ({ ...s, bridgeChoice: 'no_surrender' }))
                        }
                      >
                        {lang === 'ru' ? 'Не сдаваться' : 'No Surrender'}
                      </button>
                    </div>
                  ) : (
                    <div className="choice-two-col">
                      <button
                        type="button"
                        className={`choice-btn ${state.towerChoice === 'stay_down' ? 'active' : ''}`}
                        onClick={() => setState((s) => ({ ...s, towerChoice: 'stay_down' }))}
                      >
                        {lang === 'ru' ? 'Остаться в укрытии' : 'Stay Down'}
                      </button>
                      <button
                        type="button"
                        className={`choice-btn danger ${state.towerChoice === 'defend' ? 'active' : ''}`}
                        onClick={() => setState((s) => ({ ...s, towerChoice: 'defend' }))}
                      >
                        {lang === 'ru' ? 'Защитить Джейсона' : 'Defend Jason'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Readiness + Active Outcome */}
          <div className="endings-result-col">
            <div className="readiness-card">
              <div className="readiness-head">
                <span>
                  {lang === 'ru'
                    ? 'Готовность к истинно лучшему финалу'
                    : 'True Best Ending Readiness'}
                </span>
                <strong
                  style={{
                    color: evalRes.isTrueBest
                      ? '#10b981'
                      : evalRes.bestReadinessPct >= 70
                        ? '#38bdf8'
                        : '#f59e0b',
                  }}
                >
                  {evalRes.bestReadinessPct}%
                </strong>
              </div>
              <div className="kpi-bar lg">
                <div
                  style={{
                    width: `${evalRes.bestReadinessPct}%`,
                    background: evalRes.isTrueBest
                      ? 'linear-gradient(90deg,#10b981,#22d3ee)'
                      : evalRes.isIrredeemableLocked
                        ? '#ef4444'
                        : '#38bdf8',
                  }}
                />
              </div>
              {evalRes.isIrredeemableLocked && (
                <p className="readiness-warn">
                  {lang === 'ru'
                    ? 'Профиль «Неисправимый» необратимо блокирует чистый побег (потолок готовности 40%).'
                    : 'Irredeemable profile irreversibly locks out the clean escape (capped at 40%).'}
                </p>
              )}
            </div>

            <div
              className="active-ending-hero"
              style={{ borderColor: evalRes.branch.accent }}
            >
              <div className="ending-hero-top">
                <span
                  className="ending-branch-tag"
                  style={{
                    backgroundColor: `${evalRes.branch.accent}24`,
                    color: evalRes.branch.accent,
                  }}
                >
                  {activeRevealed
                    ? lang === 'ru'
                      ? evalRes.branch.tagRu
                      : evalRes.branch.tagEn
                    : lang === 'ru'
                      ? evalRes.branch.safeTagRu
                      : evalRes.branch.safeTagEn}
                </span>
                <span className="ending-variation-pill">
                  {lang === 'ru'
                    ? `Вариация #${evalRes.variationIndex} из 14`
                    : `Variation #${evalRes.variationIndex} / 14`}
                </span>
              </div>

              <h2>
                {activeRevealed
                  ? lang === 'ru'
                    ? evalRes.branch.titleRu
                    : evalRes.branch.titleEn
                  : lang === 'ru'
                    ? evalRes.branch.safeCodeRu
                    : evalRes.branch.safeCodeEn}
              </h2>

              <p className="ending-req">
                {lang === 'ru' ? evalRes.branch.reqRu : evalRes.branch.reqEn}
              </p>

              {activeRevealed ? (
                <>
                  <div className="ending-spoiler-box">
                    <p>
                      {lang === 'ru'
                        ? evalRes.branch.outcomeRu
                        : evalRes.branch.outcomeEn}
                    </p>
                  </div>
                  <div className="ending-epilogue-box">
                    <strong>
                      {evalRes.savingsMet
                        ? lang === 'ru'
                          ? 'Эпилог: цель $2M выполнена'
                          : 'Epilogue: $2M goal met'
                        : lang === 'ru'
                          ? 'Эпилог: без $2M'
                          : 'Epilogue: under $2M'}
                    </strong>
                    <p>
                      {evalRes.savingsMet
                        ? lang === 'ru'
                          ? evalRes.branch.epilogueRichRu
                          : evalRes.branch.epilogueRichEn
                        : lang === 'ru'
                          ? evalRes.branch.epilogueStandardRu
                          : evalRes.branch.epilogueStandardEn}
                    </p>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-reveal-spoiler"
                  onClick={() => toggleBranchReveal(evalRes.branch.id)}
                >
                  <Eye size={16} />
                  <span>
                    {lang === 'ru'
                      ? 'Показать описание этой концовки (спойлер)'
                      : 'Reveal ending description (spoiler)'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* All 7 Branches Reference */}
        <section className="checklist-section">
          <h2 className="checklist-section-heading">
            <GitBranch size={18} color="#ec4899" />
            <span>{lang === 'ru' ? 'Все 7 веток финала' : 'All 7 Ending Branches'}</span>
          </h2>
          <div className="branches-ref-grid">
            {ENDING_BRANCHES.map((br) => {
              const isCurrent = br.id === evalRes.branch.id;
              const isRev = !spoilerShield || Boolean(revealedMap[br.id]);
              return (
                <article
                  key={br.id}
                  className={`branch-ref-card ${isCurrent ? 'current' : ''}`}
                  style={isCurrent ? { borderColor: br.accent } : undefined}
                >
                  <div className="branch-ref-head">
                    <span style={{ color: br.accent, fontWeight: 700, fontSize: 12 }}>
                      #{br.number} · {isRev ? (lang === 'ru' ? br.tagRu : br.tagEn) : lang === 'ru' ? br.safeTagRu : br.safeTagEn}
                    </span>
                    {spoilerShield && (
                      <button
                        type="button"
                        className="btn-tiny-reveal"
                        onClick={() => toggleBranchReveal(br.id)}
                      >
                        {isRev ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    )}
                  </div>
                  <h3>
                    {isRev
                      ? lang === 'ru'
                        ? br.titleRu
                        : br.titleEn
                      : lang === 'ru'
                        ? br.safeCodeRu
                        : br.safeCodeEn}
                  </h3>
                  <p className="branch-ref-req">{lang === 'ru' ? br.reqRu : br.reqEn}</p>
                  {isRev && (
                    <p className="branch-ref-desc">
                      {lang === 'ru' ? br.outcomeRu : br.outcomeEn}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
