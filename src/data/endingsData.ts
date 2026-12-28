export type MendezChoice = 'shoot' | 'deal';
export type BridgeChoice = 'swim' | 'no_surrender';
export type TowerChoice = 'stay_down' | 'defend';

export interface EndingsSimState {
  relationship: 1 | 2 | 3 | 4;
  brokeUpEarly: boolean;
  profile: 1 | 2 | 3 | 4 | 5;
  savingsUsd: number;
  mendezChoice: MendezChoice;
  bridgeChoice: BridgeChoice;
  towerChoice: TowerChoice;
}

export const SAVINGS_GOAL = 2_000_000;
export const SAVINGS_PRESETS = [0, 5_000, 15_000, 100_000, 2_000_000];

export const DEFAULT_ENDINGS_STATE: EndingsSimState = {
  relationship: 3,
  brokeUpEarly: false,
  profile: 2,
  savingsUsd: 100_000,
  mendezChoice: 'shoot',
  bridgeChoice: 'swim',
  towerChoice: 'stay_down',
};

export const BEST_ENDINGS_STATE: EndingsSimState = {
  relationship: 4,
  brokeUpEarly: false,
  profile: 1,
  savingsUsd: 2_000_000,
  mendezChoice: 'shoot',
  bridgeChoice: 'swim',
  towerChoice: 'stay_down',
};

export interface TierMeta {
  value: number;
  badge: string;
  ru: string;
  en: string;
  subRu: string;
  subEn: string;
  color: string;
  safeForEscape?: boolean;
  irreversible?: boolean;
}

export const RELATIONSHIP_TIERS: TierMeta[] = [
  {
    value: 1,
    badge: 'LVL 1',
    ru: 'На нуле',
    en: 'Running on Empty',
    subRu: 'Ветка Башни',
    subEn: 'Tower Path',
    color: '#ef4444',
  },
  {
    value: 2,
    badge: 'LVL 2',
    ru: 'Напарники',
    en: 'Partners in Crime',
    subRu: 'Ветка Моста',
    subEn: 'Bridge Path',
    color: '#f59e0b',
  },
  {
    value: 3,
    badge: 'LVL 3',
    ru: 'Без ума',
    en: 'Crazy in Love',
    subRu: 'Ветка Моста',
    subEn: 'Bridge Path',
    color: '#ec4899',
  },
  {
    value: 4,
    badge: 'LVL 4',
    ru: 'Максимум',
    en: 'Hot Together',
    subRu: 'Готово к лучшему финалу',
    subEn: 'Best Ending Ready',
    color: '#10b981',
  },
];

export const PROFILE_TIERS: TierMeta[] = [
  {
    value: 1,
    badge: 'TIER 1',
    ru: 'Профессионал',
    en: 'Professional',
    subRu: 'Безопасно для побега',
    subEn: 'Safe for escape',
    color: '#10b981',
    safeForEscape: true,
  },
  {
    value: 2,
    badge: 'TIER 2',
    ru: 'Закалённый',
    en: 'Hardened',
    subRu: 'Безопасно для побега',
    subEn: 'Safe for escape',
    color: '#38bdf8',
    safeForEscape: true,
  },
  {
    value: 3,
    badge: 'TIER 3',
    ru: 'Жестокий',
    en: 'Violent',
    subRu: 'Риск срыва на мосту!',
    subEn: 'Ambush risk on bridge!',
    color: '#f59e0b',
    safeForEscape: false,
  },
  {
    value: 4,
    badge: 'TIER 4',
    ru: 'Психопат',
    en: 'Psycho',
    subRu: 'Ловушка агрессивного профиля',
    subEn: 'Triggers psycho ambush',
    color: '#f97316',
    safeForEscape: false,
  },
  {
    value: 5,
    badge: 'LOCKED',
    ru: 'Неисправимый',
    en: 'Irredeemable',
    subRu: 'Необратимо · макс. 40%',
    subEn: 'Irreversible · cap 40%',
    color: '#ef4444',
    safeForEscape: false,
    irreversible: true,
  },
];

export interface EndingBranch {
  id:
    | 'bridge_escape_best'
    | 'bridge_psycho_fail'
    | 'bridge_bonnie_clyde'
    | 'tower_stay_down'
    | 'tower_defend'
    | 'tower_split'
    | 'mendez_swamp_deal';
  number: number;
  path: 'bridge' | 'tower' | 'deal';
  accent: string;
  safeCodeRu: string;
  safeCodeEn: string;
  safeTagRu: string;
  safeTagEn: string;
  tagRu: string;
  tagEn: string;
  titleRu: string;
  titleEn: string;
  reqRu: string;
  reqEn: string;
  outcomeRu: string;
  outcomeEn: string;
  epilogueRichRu: string;
  epilogueRichEn: string;
  epilogueStandardRu: string;
  epilogueStandardEn: string;
}

export const ENDING_BRANCHES: EndingBranch[] = [
  {
    id: 'bridge_escape_best',
    number: 1,
    path: 'bridge',
    accent: '#10b981',
    safeCodeRu: 'Ветка A · Сценарий #1',
    safeCodeEn: 'Branch A · Scenario #1',
    safeTagRu: '★ ОПТИМАЛЬНЫЙ ИСХОД',
    safeTagEn: '★ OPTIMAL OUTCOME',
    tagRu: '★ ЛУЧШАЯ ВЕТКА',
    tagEn: '★ BEST BRANCH',
    titleRu: '«Побег в воду» — Воссоединение семьи',
    titleEn: '"Swim For It" — Clean Escape & Family Reunion',
    reqRu: 'Стрелять в Protective Custody · Отношения ≥ 2 (4 для истинного) · Профиль 1–2 · «В воду»',
    reqEn: 'Shoot in Protective Custody · Rel ≥ 2 (4 for True Best) · Prof 1–2 · Swim For It',
    outcomeRu:
      'На блокпосте у моста Ки-Ленто Джейсон сдаётся, отвлекая огонь на себя, пока Люсия прыгает в воду и уходит. Оба остаются в живых.',
    outcomeEn:
      'At the Key Lento bridge roadblock, Jason surrenders to draw fire while Lucia dives into the water and escapes. Both survive.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): накопления BuckMe закрывают долги и оплачивают лучшую защиту — тёплое воссоединение семьи.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): BuckMe savings clear debts and secure legal defense — hopeful family reunion.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): Люсия на свободе, титры закрываются тихим свиданием в тюрьме через стекло.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): Lucia is free, credits close on a quiet prison visit behind glass.',
  },
  {
    id: 'bridge_psycho_fail',
    number: 2,
    path: 'bridge',
    accent: '#f97316',
    safeCodeRu: 'Ветка A · Сценарий #2',
    safeCodeEn: 'Branch A · Scenario #2',
    safeTagRu: '⚠ СКРЫТОЕ УСЛОВИЕ ПРОФИЛЯ',
    safeTagEn: '⚠ HIDDEN PROFILE CHECK',
    tagRu: '☠ СКРЫТЫЙ СРЫВ',
    tagEn: '☠ HIDDEN FAIL-STATE',
    titleRu: '«Срыв побега» — Ловушка агрессивного профиля',
    titleEn: '"Swim For It" — Violent / Psycho Ambush',
    reqRu: 'Стрелять · Отношения ≥ 2 · Профиль 3–5 (Жестокий/Психопат/Неисправимый) · «В воду»',
    reqEn: 'Shoot · Rel ≥ 2 · Prof 3–5 (Violent/Psycho/Irredeemable) · Swim For It',
    outcomeRu:
      'Из-за агрессивного профиля Джейсон по привычке выходит с пистолетом в руке — полиция открывает огонь на поражение по обоим.',
    outcomeEn:
      'Driven by his aggressive profile, Jason exits holding his pistol — police gun down both on the spot.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): фонд в $2M полностью обеспечивает маленького Томаса и семью Люсии.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): the $2M fund secures baby Tomás and Lucia’s family post-credits.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): мрачные похороны и выпуск новостей без финансовой подушки.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): bleak funeral and news wrap-up without any financial cushion.',
  },
  {
    id: 'bridge_bonnie_clyde',
    number: 3,
    path: 'bridge',
    accent: '#ef4444',
    safeCodeRu: 'Ветка A · Сценарий #3',
    safeCodeEn: 'Branch A · Scenario #3',
    safeTagRu: '🔥 ВЫСОКИЙ РИСК',
    safeTagEn: '🔥 HIGH RISK',
    tagRu: '🔥 ДО ПОСЛЕДНЕГО',
    tagEn: '🔥 LAST STAND',
    titleRu: '«Не сдаваться» — Бонни и Клайд на мосту',
    titleEn: '"No Surrender" — The Bonnie & Clyde Stand',
    reqRu: 'Стрелять · Отношения ≥ 2 · Любой профиль · «Не сдаваться»',
    reqEn: 'Shoot · Rel ≥ 2 · Any Profile · No Surrender',
    outcomeRu:
      'Джейсон вдавливает педаль в пол прямо на блокпост — оба погибают в перестрелке, держась за руки.',
    outcomeEn:
      'Jason floors it into the roadblock — both die hand-in-hand in the final firefight.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): семья Люсии воспитывает Томаса в достатке благодаря оставленным $2M.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): credits confirm baby Tomás is financially set for life.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): семья растит Томаса без накоплений BuckMe.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): family raises Tomás without the $2M cushion.',
  },
  {
    id: 'tower_stay_down',
    number: 4,
    path: 'tower',
    accent: '#f59e0b',
    safeCodeRu: 'Ветка B · Сценарий #4',
    safeCodeEn: 'Branch B · Scenario #4',
    safeTagRu: '⚖ СМЕШАННЫЙ ИСХОД',
    safeTagEn: '⚖ MIXED OUTCOME',
    tagRu: '⚖ СДЕЛКА И УТРАТА',
    tagEn: '⚖ SURVIVOR DEAL',
    titleRu: 'Башня Джорджио: «Остаться в укрытии»',
    titleEn: 'Giorgio’s Tower: "Stay Down"',
    reqRu: 'Стрелять · Отношения = 1 (без разрыва) · «Остаться в укрытии»',
    reqEn: 'Shoot · Rel = 1 (not split) · Stay Down',
    outcomeRu:
      'Кульминация переносится в башню Джорджио Галло: Джейсон закрывает Люсию от пули и погибает, Люсия выживает и идёт на сделку со следствием.',
    outcomeEn:
      'Climax shifts to Giorgio Gallo’s tower: Jason takes a fatal bullet shielding Lucia; Lucia survives arrest and takes a plea deal.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): накопления BuckMe поддерживают семью после суда.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): family financial cushion holds after the trial.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): суровое одиночное послесловие без финансовой защиты.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): stark solitary aftermath without any safety net.',
  },
  {
    id: 'tower_defend',
    number: 5,
    path: 'tower',
    accent: '#dc2626',
    safeCodeRu: 'Ветка B · Сценарий #5',
    safeCodeEn: 'Branch B · Scenario #5',
    safeTagRu: '☠ ТРАГИЧЕСКИЙ ИСХОД',
    safeTagEn: '☠ TRAGIC OUTCOME',
    tagRu: '☠ ФИНАЛ У БАШНИ',
    tagEn: '☠ TOWER STANDOFF',
    titleRu: 'Башня Джорджио: «Защитить Джейсона»',
    titleEn: 'Giorgio’s Tower: "Defend Jason"',
    reqRu: 'Стрелять · Отношения = 1 (без разрыва) · «Защитить Джейсона»',
    reqEn: 'Shoot · Rel = 1 (not split) · Defend Jason',
    outcomeRu:
      'Люсия выходит из укрытия, чтобы прикрыть раненого Джейсона — оба падают рядом под шквальным огнём.',
    outcomeEn:
      'Lucia leaves cover to stand over wounded Jason — both are gunned down side by side.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): деньги уходят родственникам в финальных титрах.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): the $2M passes to relatives in the credits.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): полностью трагический финал без подушки безопасности.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): fully tragic ending with no financial cushion.',
  },
  {
    id: 'tower_split',
    number: 6,
    path: 'tower',
    accent: '#ec4899',
    safeCodeRu: 'Ветка B · Сценарий #6',
    safeCodeEn: 'Branch B · Scenario #6',
    safeTagRu: '💔 РАЗДЕЛЬНЫЙ ИСХОД',
    safeTagEn: '💔 SPLIT OUTCOME',
    tagRu: '💔 РАЗРЫВ ПУТЕЙ',
    tagEn: '💔 SEPARATE WAYS',
    titleRu: 'Полный разрыв — Джейсон уходит один',
    titleEn: 'Early Breakup — Jason Walks Away',
    reqRu: 'Стрелять · Отношения = 1 + Официальный разрыв до финала',
    reqEn: 'Shoot · Rel = 1 + Broke up before finale',
    outcomeRu:
      'Расставшись ещё до развязки, Джейсон ускользает в одиночку и оставляет Люсию разбираться с последствиями одной.',
    outcomeEn:
      'Having split before the finale, Jason escapes solo and leaves Lucia to face the fallout alone.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): накопления семьи сохраняются, но герои живут раздельно.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): family savings remain secured, though they live apart.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): холодная развязка порознь без финансовой опоры.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): cold separate-paths wrap-up without savings.',
  },
  {
    id: 'mendez_swamp_deal',
    number: 7,
    path: 'deal',
    accent: '#a855f7',
    safeCodeRu: 'Ветка C · Сценарий #7',
    safeCodeEn: 'Branch C · Scenario #7',
    safeTagRu: '⚠ СЕКРЕТНОЕ ОТВЕТВЛЕНИЕ',
    safeTagEn: '⚠ ALTERNATE BRANCH',
    tagRu: '🐊 ПРЕДАТЕЛЬСТВО',
    tagEn: '🐊 BETRAYAL',
    titleRu: '«Сделка Мендеса» — Болота Грэсс-Ривер',
    titleEn: '"Take the Deal" — Grass River Swamp Betrayal',
    reqRu: 'Принять сделку (X / A) в Protective Custody · Любые отношения и профиль',
    reqEn: 'Take Deal (X / A) in Protective Custody · Any Relationship & Profile',
    outcomeRu:
      'Обходит финал на мосту: Мендес заманивает обоих в болота Грэсс-Ривер и ликвидирует пару.',
    outcomeEn:
      'Bypasses the bridge finale: Méndez lures both into Grass River swamps and executes both.',
    epilogueRichRu:
      'Расширенный эпилог ($2M+): Кэл наблюдает за политической карьерой Мендеса; $2M меняют судьбу семьи.',
    epilogueRichEn:
      'Expanded epilogue ($2M+): Cal watches Méndez launch his political career; $2M aids the family.',
    epilogueStandardRu:
      'Стандартный эпилог (<$2M): Мендес выходит победителем, а у семьи ничего не остаётся.',
    epilogueStandardEn:
      'Standard epilogue (<$2M): Méndez rises in Vice City politics, leaving nothing behind.',
  },
];

export interface EndingEvaluation {
  branch: EndingBranch;
  variationIndex: number;
  savingsMet: boolean;
  isCleanSurvival: boolean;
  isTrueBest: boolean;
  isIrredeemableLocked: boolean;
  bestReadinessPct: number;
}

export function evaluateEnding(state: EndingsSimState): EndingEvaluation {
  const savingsMet = state.savingsUsd >= SAVINGS_GOAL;
  const profileSafe = state.profile <= 2;
  const isIrredeemableLocked = state.profile === 5;

  let branchId: EndingBranch['id'];
  if (state.mendezChoice === 'deal') {
    branchId = 'mendez_swamp_deal';
  } else if (state.relationship === 1) {
    branchId = state.brokeUpEarly
      ? 'tower_split'
      : state.towerChoice === 'defend'
        ? 'tower_defend'
        : 'tower_stay_down';
  } else {
    branchId =
      state.bridgeChoice === 'no_surrender'
        ? 'bridge_bonnie_clyde'
        : profileSafe
          ? 'bridge_escape_best'
          : 'bridge_psycho_fail';
  }

  const branch = ENDING_BRANCHES.find((b) => b.id === branchId) || ENDING_BRANCHES[0];
  const isCleanSurvival = branchId === 'bridge_escape_best';
  const isTrueBest =
    isCleanSurvival && state.relationship === 4 && state.profile === 1 && savingsMet;
  const variationIndex = (branch.number - 1) * 2 + (savingsMet ? 1 : 2);

  let score = 0;
  if (state.relationship === 4) score += 25;
  else if (state.relationship === 3) score += 16;
  else if (state.relationship === 2) score += 8;

  if (state.profile === 1) score += 25;
  else if (state.profile === 2) score += 18;
  else if (state.profile === 3) score += 6;

  score += savingsMet ? 20 : Math.min(18, Math.round((state.savingsUsd / SAVINGS_GOAL) * 18));
  if (state.mendezChoice === 'shoot') score += 15;
  if (state.mendezChoice === 'shoot' && state.relationship >= 2 && state.bridgeChoice === 'swim') {
    score += 15;
  }

  const bestReadinessPct = isIrredeemableLocked ? Math.min(score, 40) : Math.min(100, score);

  return {
    branch,
    variationIndex,
    savingsMet,
    isCleanSurvival,
    isTrueBest,
    isIrredeemableLocked,
    bestReadinessPct,
  };
}
