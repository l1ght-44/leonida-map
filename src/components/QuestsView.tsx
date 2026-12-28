import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  KeyRound,
  MapPin,
  Route,
  Trophy,
} from 'lucide-react';
import { QUEST_CHAINS, resolveQuestSteps } from '../data/questsData';
import { Lang, NormalizedDataset } from '../types/map';
import { HorizontalScroller } from './HorizontalScroller';

type QuestFilter = 'all' | 'timed' | 'vehicle' | 'stats' | 'mystery' | 'incomplete';

interface QuestsViewProps {
  lang: Lang;
  dataset: NormalizedDataset;
  collected: Set<string>;
  onToggleCollected: (storeId: string) => void;
  onStartQuestOnMap: (questId: string, stepIndex?: number) => void;
}

export const QuestsView: React.FC<QuestsViewProps> = ({
  lang,
  dataset,
  collected,
  onToggleCollected,
  onStartQuestOnMap,
}) => {
  const [filter, setFilter] = useState<QuestFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['vice_city_return']),
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const resolvedQuests = useMemo(() => {
    return QUEST_CHAINS.map((q) => {
      const steps = resolveQuestSteps(q, dataset);
      const doneCount = steps.filter((s) => collected.has(s.storeId)).length;
      const isComplete = steps.length > 0 && doneCount === steps.length;
      return { quest: q, steps, doneCount, isComplete };
    });
  }, [dataset, collected]);

  const stats = useMemo(() => {
    let completedQuests = 0;
    let totalSteps = 0;
    let doneSteps = 0;
    for (const item of resolvedQuests) {
      if (item.isComplete) completedQuests++;
      totalSteps += item.steps.length;
      doneSteps += item.doneCount;
    }
    return {
      completedQuests,
      totalQuests: resolvedQuests.length,
      doneSteps,
      totalSteps,
      pct: totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0,
    };
  }, [resolvedQuests]);

  const visibleQuests = useMemo(() => {
    return resolvedQuests.filter(({ quest, isComplete }) => {
      if (filter === 'timed') return Boolean(quest.isTimedOrMissable);
      if (filter === 'vehicle') return quest.tag === 'vehicle' || quest.tag === 'mega';
      if (filter === 'stats') return quest.tag === 'stats';
      if (filter === 'mystery') return quest.tag === 'mystery';
      if (filter === 'incomplete') return !isComplete;
      return true;
    });
  }, [resolvedQuests, filter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const filterChips: { id: QuestFilter; ru: string; en: string }[] = [
    { id: 'all', ru: `Все (${QUEST_CHAINS.length})`, en: `All (${QUEST_CHAINS.length})` },
    { id: 'timed', ru: 'Ночные / Missable', en: 'Timed / Missable' },
    { id: 'vehicle', ru: 'На транспорт', en: 'Vehicle Rewards' },
    { id: 'stats', ru: 'Статы и боссы', en: 'Stats & Bosses' },
    { id: 'mystery', ru: 'Тайны и пасхалки', en: 'Mysteries' },
    { id: 'incomplete', ru: 'Незавершённые', en: 'In Progress' },
  ];

  return (
    <div className="subpage-workspace">
      <div className="subpage-inner">
        <div className="subpage-hero-row wrap">
          <div>
            <h1 className="subpage-title">
              <Compass size={24} color="#ff2a6d" />
              <span>
                {lang === 'ru'
                  ? 'Секретные квесты и цепочки (12)'
                  : 'Secret Quest Chains (12)'}
              </span>
            </h1>
            <p className="subpage-subtitle">
              {lang === 'ru'
                ? `Пройдено цепочек: ${stats.completedQuests} / ${stats.totalQuests} · Выполнено шагов: ${stats.doneSteps} / ${stats.totalSteps} (${stats.pct}%)`
                : `Completed: ${stats.completedQuests} / ${stats.totalQuests} · Steps: ${stats.doneSteps} / ${stats.totalSteps} (${stats.pct}%)`}
            </p>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="quests-toolbar-card">
          <div className="kpi-bar lg">
            <div
              style={{
                width: `${stats.pct}%`,
                background: 'linear-gradient(90deg, #ff2a6d, #a855f7, #22d3ee)',
              }}
            />
          </div>

          <HorizontalScroller className="mobile-bleed-scroller" ariaLabel="Quest filters">
            {filterChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`search-tab-chip ${filter === chip.id ? 'active' : ''}`}
                onClick={() => setFilter(chip.id)}
              >
                {lang === 'ru' ? chip.ru : chip.en}
              </button>
            ))}
          </HorizontalScroller>
        </div>

        {/* Quest Cards List */}
        <div className="quests-list-grid">
          {visibleQuests.map(({ quest, steps, doneCount, isComplete }) => {
            const isExpanded = expandedIds.has(quest.id);
            const pct = steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0;

            return (
              <article
                key={quest.id}
                className={`quest-chain-card ${isComplete ? 'is-complete' : ''}`}
                style={{ '--qcol': quest.color } as React.CSSProperties}
              >
                <div className="quest-card-accent" style={{ backgroundColor: quest.color }} />

                <div className="quest-card-content">
                  <div className="quest-card-top">
                    <span
                      className="quest-badge-pill"
                      style={{
                        borderColor: `${quest.color}66`,
                        color: quest.color,
                        backgroundColor: `${quest.color}18`,
                      }}
                    >
                      {quest.isTimedOrMissable && <Clock size={12} />}
                      <span>{lang === 'ru' ? quest.badgeRu : quest.badgeEn}</span>
                    </span>
                    <span className="quest-progress-counter">
                      {doneCount} / {steps.length} ({pct}%)
                    </span>
                  </div>

                  <h2 className="quest-card-title">
                    {lang === 'ru' ? quest.titleRu : quest.titleEn}
                  </h2>

                  <div className="milestone-bar">
                    <div style={{ width: `${pct}%`, backgroundColor: quest.color }} />
                  </div>

                  <div className="quest-reward-box">
                    <Trophy size={15} color="#ffd43b" />
                    <span>{lang === 'ru' ? quest.rewardRu : quest.rewardEn}</span>
                  </div>

                  {quest.rulesRu && (
                    <div className="quest-rules-box">
                      <AlertTriangle size={15} color="#fb923c" />
                      <span>{lang === 'ru' ? quest.rulesRu : quest.rulesEn}</span>
                    </div>
                  )}

                  <div className="quest-card-actions">
                    <button
                      type="button"
                      className="btn-quest-map-route"
                      style={{
                        backgroundColor: `${quest.color}24`,
                        borderColor: `${quest.color}88`,
                      }}
                      onClick={() => onStartQuestOnMap(quest.id, 0)}
                    >
                      <Route size={16} />
                      <span>
                        {lang === 'ru' ? 'Показать маршрут на карте' : 'Show Route on Map'}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="btn-quest-expand"
                      onClick={() => toggleExpand(quest.id)}
                    >
                      <span>
                        {isExpanded
                          ? lang === 'ru'
                            ? 'Скрыть шаги'
                            : 'Hide Steps'
                          : lang === 'ru'
                            ? `Шаги (${steps.length})`
                            : `Steps (${steps.length})`}
                      </span>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="quest-steps-list">
                      {steps.map((st) => {
                        const stepDone = collected.has(st.storeId);
                        return (
                          <div
                            key={`${quest.id}_${st.stepIndex}`}
                            className={`quest-step-row ${stepDone ? 'done' : ''}`}
                          >
                            <button
                              type="button"
                              className={`quest-step-circle ${stepDone ? 'done' : ''}`}
                              style={
                                stepDone
                                  ? undefined
                                  : { borderColor: quest.color, color: quest.color }
                              }
                              onClick={() => onToggleCollected(st.storeId)}
                              aria-label="Toggle step completed"
                            >
                              {stepDone ? <Check size={14} /> : st.stepIndex + 1}
                            </button>

                            <div className="quest-step-body">
                              <div className="quest-step-title">
                                {lang === 'ru' ? st.titleRu : st.titleEn}
                              </div>
                              <div className="quest-step-hint">
                                {lang === 'ru' ? st.hintRu : st.hintEn}
                              </div>
                              {st.code && (
                                <button
                                  type="button"
                                  className="veh-code-chip"
                                  onClick={() => copyCode(st.code!)}
                                >
                                  <KeyRound size={11} />
                                  <span>{st.code}</span>
                                  {copiedCode === st.code ? (
                                    <Check size={11} color="#10b981" />
                                  ) : (
                                    <Copy size={11} />
                                  )}
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              className="btn-quest-step-fly"
                              onClick={() => onStartQuestOnMap(quest.id, st.stepIndex)}
                              title={lang === 'ru' ? 'Перелететь к шагу на карте' : 'Fly to step'}
                            >
                              <MapPin size={15} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
