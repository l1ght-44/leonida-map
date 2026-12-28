import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  KeyRound,
  Maximize2,
  X,
} from 'lucide-react';
import { QuestDef, ResolvedQuestStep } from '../data/questsData';
import { Lang } from '../types/map';

interface QuestOverlayBarProps {
  quest: QuestDef;
  steps: ResolvedQuestStep[];
  activeStepIndex: number;
  collected: Set<string>;
  lang: Lang;
  onSelectStep: (idx: number) => void;
  onToggleStepCollected: (storeId: string) => void;
  onCompleteAndNext: () => void;
  onFitRoute: () => void;
  onClose: () => void;
}

export const QuestOverlayBar: React.FC<QuestOverlayBarProps> = ({
  quest,
  steps,
  activeStepIndex,
  collected,
  lang,
  onSelectStep,
  onToggleStepCollected,
  onCompleteAndNext,
  onFitRoute,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const cur = steps[activeStepIndex] ?? steps[0];
  if (!cur) return null;

  const doneCount = steps.filter((s) => collected.has(s.storeId)).length;
  const curDone = collected.has(cur.storeId);

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="quest-overlay-bar ui-overlay"
      style={{ borderColor: `${quest.color}80` }}
      role="region"
      aria-label="Active quest navigator"
    >
      <div className="quest-overlay-top">
        <div className="quest-overlay-brand">
          <Compass size={16} color={quest.color} />
          <span className="quest-overlay-title">
            {lang === 'ru' ? quest.titleRu : quest.titleEn}
          </span>
          <span
            className="quest-overlay-count"
            style={{ color: quest.color, backgroundColor: `${quest.color}20` }}
          >
            {doneCount}/{steps.length}
          </span>
        </div>

        <div className="quest-overlay-top-btns">
          <button
            type="button"
            className="btn-icon-subtle sm"
            onClick={onFitRoute}
            title={lang === 'ru' ? 'Показать весь маршрут' : 'Fit entire route'}
            aria-label="Fit entire route"
          >
            <Maximize2 size={14} />
          </button>
          <button
            type="button"
            className="btn-close-circle sm"
            onClick={onClose}
            aria-label="Close quest route"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="quest-overlay-step-box">
        <div className="quest-overlay-step-head">
          <span className="quest-step-label" style={{ color: quest.color }}>
            {lang === 'ru'
              ? `ШАГ ${activeStepIndex + 1} ИЗ ${steps.length}`
              : `STEP ${activeStepIndex + 1} OF ${steps.length}`}
          </span>
          {cur.code && (
            <button
              type="button"
              className="veh-code-chip"
              onClick={() => copyCode(cur.code!)}
            >
              <KeyRound size={11} />
              <span>{cur.code}</span>
              {copied ? <Check size={11} color="#10b981" /> : <Copy size={11} />}
            </button>
          )}
        </div>
        <div className="quest-overlay-step-title">
          {lang === 'ru' ? cur.titleRu : cur.titleEn}
        </div>
        <div className="quest-overlay-step-hint">
          {lang === 'ru' ? cur.hintRu : cur.hintEn}
        </div>
      </div>

      <div className="route-Controls-row">
        <button
          type="button"
          className="btn-route-step"
          disabled={activeStepIndex <= 0}
          onClick={() => onSelectStep(activeStepIndex - 1)}
          aria-label="Previous step"
        >
          <ChevronLeft size={19} />
        </button>

        <button
          type="button"
          className={`btn-quest-step-done ${curDone ? 'done' : ''}`}
          onClick={() => onToggleStepCollected(cur.storeId)}
        >
          <Check size={16} />
          <span>
            {curDone
              ? lang === 'ru'
                ? 'Выполнено'
                : 'Done'
              : lang === 'ru'
                ? 'Отметить'
                : 'Mark'}
          </span>
        </button>

        {activeStepIndex < steps.length - 1 && (
          <button
            type="button"
            className="btn-route-collect-next"
            onClick={onCompleteAndNext}
          >
            <Check size={15} />
            <span>{lang === 'ru' ? 'Далее' : 'Next'}</span>
          </button>
        )}

        <button
          type="button"
          className="btn-route-step"
          disabled={activeStepIndex >= steps.length - 1}
          onClick={() => onSelectStep(activeStepIndex + 1)}
          aria-label="Next step"
        >
          <ChevronRight size={19} />
        </button>
      </div>
    </div>
  );
};
