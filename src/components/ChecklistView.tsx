import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckSquare,
  Compass,
  Copy,
  Filter,
  KeyRound,
  MapPin,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import {
  CHAPTER_ADVISORIES,
  CHAPTER_LABELS,
  COMPLETION_MILESTONES,
  CompletionMilestone,
  MilestoneSection,
  MISSABLE_ITEMS,
  TROPHY_ITEMS,
} from '../data/checklistData';
import { Lang, NormalizedDataset } from '../types/map';

type ChecklistSubTab = 'all' | 'missables' | 'milestones' | 'trophies';

interface ChecklistViewProps {
  lang: Lang;
  dataset: NormalizedDataset;
  collected: Set<string>;
  onToggleCollected: (storeId: string) => void;
  onShowOnMap: (pointUid: string) => void;
  onFilterCategoriesOnMap: (ms: CompletionMilestone) => void;
  onOpenQuest: (questId: string) => void;
  onOpenEndings: () => void;
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  lang,
  dataset,
  collected,
  onToggleCollected,
  onShowOnMap,
  onFilterCategoriesOnMap,
  onOpenQuest,
  onOpenEndings,
}) => {
  const [subTab, setSubTab] = useState<ChecklistSubTab>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const milestoneProgress = useMemo(() => {
    const out = new Map<string, { done: number; total: number }>();

    for (const ms of COMPLETION_MILESTONES) {
      let total = 0;
      let done = 0;

      if (ms.kind === 'codes') {
        total = dataset.codesCount;
        for (const c of dataset.garageCodes) {
          if (collected.has(c.pointUid)) done++;
        }
      } else if (ms.kind === 'curated') {
        total = dataset.curatedCount;
        for (const pt of dataset.points) {
          if (pt.kind === 'curated' && collected.has(pt.uid)) done++;
        }
      } else {
        const catSet = new Set(ms.catIds);
        for (const pt of dataset.points) {
          if (pt.kind === 'marker' && catSet.has(pt.catId)) {
            total++;
            if (collected.has(pt.uid)) done++;
          }
        }
      }

      out.set(ms.id, { done, total });
    }

    return out;
  }, [dataset, collected]);

  const summary = useMemo(() => {
    const missDone = MISSABLE_ITEMS.filter((m) => collected.has(m.storeId)).length;
    const trophyDone = TROPHY_ITEMS.filter((t) => collected.has(t.storeId)).length;

    let totalUnits = 0;
    let doneUnits = 0;
    for (const st of milestoneProgress.values()) {
      totalUnits += st.total;
      doneUnits += st.done;
    }

    const pct = totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 1000) / 10 : 0;
    return {
      missDone,
      missTotal: MISSABLE_ITEMS.length,
      trophyDone,
      trophyTotal: TROPHY_ITEMS.length,
      doneUnits,
      totalUnits,
      pct,
    };
  }, [collected, milestoneProgress]);

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const sectionMeta: { id: MilestoneSection; ru: string; en: string }[] = [
    { id: 'collectibles', ru: 'Коллекции (8)', en: 'Collectibles (8)' },
    { id: 'activities', ru: 'Активности и трюки (5)', en: 'Activities & Stunts (5)' },
    { id: 'world', ru: 'Мир и секреты (5)', en: 'World & Secrets (5)' },
  ];

  const tierLabel = (tier: string) => {
    if (tier === 'platinum') return lang === 'ru' ? 'Платина' : 'Platinum';
    if (tier === 'gold') return lang === 'ru' ? 'Золото' : 'Gold';
    if (tier === 'silver') return lang === 'ru' ? 'Серебро' : 'Silver';
    return lang === 'ru' ? 'Бронза' : 'Bronze';
  };

  return (
    <div className="subpage-workspace">
      <div className="subpage-inner">
        <div className="subpage-hero-row">
          <div>
            <h1 className="subpage-title">
              <CheckSquare size={24} color="#10b981" />
              <span>{lang === 'ru' ? 'Чеклист 100% и Трофеи' : '100% Checklist & Trophies'}</span>
            </h1>
            <p className="subpage-subtitle">
              {lang === 'ru'
                ? 'Защита от пропускаемых предметов, живой счётчик категорий с карты и синхронизация ПК ↔ Телефон.'
                : 'Missable protection, live category counters synced with the map, and PC ↔ Phone progress.'}
            </p>
          </div>
        </div>

        {/* Overall KPI Banner */}
        <div className="checklist-kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">{lang === 'ru' ? 'Общий прогресс 100%' : '100% Progress'}</span>
            <div className="kpi-val-row">
              <strong>{summary.pct}%</strong>
              <small>
                {summary.doneUnits} / {summary.totalUnits}
              </small>
            </div>
            <div className="kpi-bar">
              <div style={{ width: `${Math.min(100, summary.pct)}%` }} />
            </div>
          </div>

          <div className="kpi-card warn">
            <span className="kpi-label">{lang === 'ru' ? 'Пропускаемое' : 'Missables'}</span>
            <div className="kpi-val-row">
              <strong>
                {summary.missDone} / {summary.missTotal}
              </strong>
              <small>{lang === 'ru' ? 'защищено' : 'secured'}</small>
            </div>
            <div className="kpi-bar warn">
              <div
                style={{
                  width: `${(summary.missDone / Math.max(1, summary.missTotal)) * 100}%`,
                }}
              />
            </div>
          </div>

          <div className="kpi-card gold">
            <span className="kpi-label">{lang === 'ru' ? 'Трофеи' : 'Trophies'}</span>
            <div className="kpi-val-row">
              <strong>
                {summary.trophyDone} / {summary.trophyTotal}
              </strong>
              <small>{lang === 'ru' ? 'открыто' : 'unlocked'}</small>
            </div>
            <div className="kpi-bar gold">
              <div
                style={{
                  width: `${(summary.trophyDone / Math.max(1, summary.trophyTotal)) * 100}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Sub-section Tabs */}
        <div className="subtabs-pills-row">
          {(
            [
              { id: 'all', ru: 'Все разделы', en: 'All Sections' },
              { id: 'missables', ru: 'Пропускаемое (11)', en: 'Missables (11)' },
              { id: 'milestones', ru: '100% Прогресс (18)', en: '100% Milestones (18)' },
              { id: 'trophies', ru: 'Трофеи (10)', en: 'Trophies (10)' },
            ] as { id: ChecklistSubTab; ru: string; en: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`search-tab-chip ${subTab === t.id ? 'active' : ''}`}
              onClick={() => setSubTab(t.id)}
            >
              {lang === 'ru' ? t.ru : t.en}
            </button>
          ))}
        </div>

        {/* Chapter Advisory Warnings */}
        {(subTab === 'all' || subTab === 'missables') && (
          <div className="advisory-cards-grid">
            {CHAPTER_ADVISORIES.map((adv) => (
              <div key={adv.id} className={`advisory-card chap-${adv.chapter}`}>
                <div className="advisory-badge">
                  <ShieldAlert size={14} />
                  <span>{lang === 'ru' ? adv.badgeRu : adv.badgeEn}</span>
                </div>
                <h3>{lang === 'ru' ? adv.titleRu : adv.titleEn}</h3>
                <p>{lang === 'ru' ? adv.descRu : adv.descEn}</p>
                {adv.linkTab === 'endings' && (
                  <button type="button" className="btn-advisory-link" onClick={onOpenEndings}>
                    <span>{lang === 'ru' ? 'Открыть калькулятор финалов' : 'Open Endings Calculator'}</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Missables Section (11) */}
        {(subTab === 'all' || subTab === 'missables') && (
          <section className="checklist-section">
            <h2 className="checklist-section-heading">
              <AlertTriangle size={18} color="#f59e0b" />
              <span>
                {lang === 'ru'
                  ? 'Пропускаемые предметы и строгие условия (11)'
                  : 'Missables & Strict Conditions (11)'}
              </span>
            </h2>
            <div className="missables-grid">
              {MISSABLE_ITEMS.map((item) => {
                const isDone = collected.has(item.storeId);
                const ch = CHAPTER_LABELS[item.chapter];
                return (
                  <article
                    key={item.id}
                    className={`missable-card sev-${item.severity} ${isDone ? 'is-done' : ''}`}
                  >
                    <div className="missable-top">
                      <span className="chapter-tag" style={{ borderColor: ch.color, color: ch.color }}>
                        {ch.code} · {lang === 'ru' ? ch.ru : ch.en}
                      </span>
                      {item.code && (
                        <button
                          type="button"
                          className="veh-code-chip"
                          onClick={() => copyCode(item.code!)}
                        >
                          <KeyRound size={11} />
                          <span>{item.code}</span>
                          {copiedCode === item.code ? (
                            <Check size={11} color="#10b981" />
                          ) : (
                            <Copy size={11} />
                          )}
                        </button>
                      )}
                    </div>

                    <h3>{lang === 'ru' ? item.titleRu : item.titleEn}</h3>
                    <p>{lang === 'ru' ? item.descRu : item.descEn}</p>

                    <div className="missable-actions">
                      <button
                        type="button"
                        className={`btn-veh-garage ${isDone ? 'done' : ''}`}
                        onClick={() => onToggleCollected(item.storeId)}
                      >
                        <Check size={15} />
                        <span>
                          {isDone
                            ? lang === 'ru'
                              ? 'Защищено'
                              : 'Secured'
                            : lang === 'ru'
                              ? 'Отметить'
                              : 'Mark Done'}
                        </span>
                      </button>

                      {item.questId ? (
                        <button
                          type="button"
                          className="btn-veh-map"
                          onClick={() => onOpenQuest(item.questId!)}
                        >
                          <Compass size={15} />
                          <span>{lang === 'ru' ? 'Квест' : 'Quest'}</span>
                        </button>
                      ) : (
                        item.pointUid && (
                          <button
                            type="button"
                            className="btn-veh-map"
                            onClick={() => onShowOnMap(item.pointUid!)}
                          >
                            <MapPin size={15} />
                            <span>{lang === 'ru' ? 'На карте' : 'Map'}</span>
                          </button>
                        )
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 18 Live Milestones */}
        {(subTab === 'all' || subTab === 'milestones') && (
          <section className="checklist-section">
            {sectionMeta.map((sec) => {
              const items = COMPLETION_MILESTONES.filter((m) => m.section === sec.id);
              return (
                <div key={sec.id} className="milestone-group">
                  <h2 className="checklist-section-heading">
                    <Award size={18} color="#22d3ee" />
                    <span>{lang === 'ru' ? sec.ru : sec.en}</span>
                  </h2>
                  <div className="milestones-grid">
                    {items.map((ms) => {
                      const st = milestoneProgress.get(ms.id) ?? { done: 0, total: 0 };
                      const pct = st.total > 0 ? Math.min(100, (st.done / st.total) * 100) : 0;
                      const complete = st.total > 0 && st.done >= st.total;
                      return (
                        <article
                          key={ms.id}
                          className={`milestone-card ${complete ? 'complete' : ''}`}
                        >
                          <div className="milestone-head">
                            <span
                              className="milestone-dot"
                              style={{ backgroundColor: ms.color }}
                            />
                            <div className="milestone-head-text">
                              <h3>{lang === 'ru' ? ms.titleRu : ms.titleEn}</h3>
                              <p>{lang === 'ru' ? ms.descRu : ms.descEn}</p>
                            </div>
                            <span className="milestone-count">
                              {st.done} / {st.total}
                            </span>
                          </div>

                          <div className="milestone-bar">
                            <div
                              style={{
                                width: `${pct}%`,
                                backgroundColor: ms.color,
                              }}
                            />
                          </div>

                          <button
                            type="button"
                            className="btn-milestone-filter"
                            onClick={() => onFilterCategoriesOnMap(ms)}
                          >
                            <Filter size={14} />
                            <span>
                              {lang === 'ru' ? 'Показать на карте' : 'Filter on Map'}
                            </span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* 10 Trophies */}
        {(subTab === 'all' || subTab === 'trophies') && (
          <section className="checklist-section">
            <h2 className="checklist-section-heading">
              <Trophy size={18} color="#ffd43b" />
              <span>{lang === 'ru' ? 'Трофеи и достижения (10)' : 'Trophies & Achievements (10)'}</span>
            </h2>
            <div className="trophies-grid">
              {TROPHY_ITEMS.map((tr) => {
                const isDone = collected.has(tr.storeId);
                return (
                  <article
                    key={tr.id}
                    className={`trophy-card tier-${tr.tier} ${isDone ? 'is-done' : ''}`}
                  >
                    <div className="trophy-head">
                      <span className={`trophy-badge tier-${tr.tier}`}>
                        <Trophy size={12} />
                        {tierLabel(tr.tier)}
                      </span>
                      {tr.missable && (
                        <span className="trophy-missable-tag">
                          {lang === 'ru' ? 'ПРОПУСКАЕМЫЙ' : 'MISSABLE'}
                        </span>
                      )}
                    </div>

                    <h3>{lang === 'ru' ? tr.titleRu : tr.titleEn}</h3>
                    <p>{lang === 'ru' ? tr.descRu : tr.descEn}</p>

                    <div className="missable-actions">
                      <button
                        type="button"
                        className={`btn-veh-garage ${isDone ? 'done' : ''}`}
                        onClick={() => onToggleCollected(tr.storeId)}
                      >
                        <Check size={15} />
                        <span>
                          {isDone
                            ? lang === 'ru'
                              ? 'Получен'
                              : 'Unlocked'
                            : lang === 'ru'
                              ? 'Отметить'
                              : 'Unlock'}
                        </span>
                      </button>

                      {tr.questId ? (
                        <button
                          type="button"
                          className="btn-veh-map"
                          onClick={() => onOpenQuest(tr.questId!)}
                        >
                          <Compass size={15} />
                          <span>{lang === 'ru' ? 'Квест' : 'Quest'}</span>
                        </button>
                      ) : (
                        tr.pointUid && (
                          <button
                            type="button"
                            className="btn-veh-map"
                            onClick={() => onShowOnMap(tr.pointUid!)}
                          >
                            <MapPin size={15} />
                            <span>{lang === 'ru' ? 'На карте' : 'Map'}</span>
                          </button>
                        )
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
