export type MissableChapter = 'ch1' | 'ch3' | 'night';
export type MissableSeverity = 'critical' | 'warning' | 'time';
export type MilestoneSection = 'collectibles' | 'activities' | 'world';
export type TrophyTier = 'platinum' | 'gold' | 'silver' | 'bronze';

export interface ChapterAdvisory {
  id: string;
  chapter: 'ch3' | 'ch5';
  badgeRu: string;
  badgeEn: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  linkTab?: 'endings';
}

export interface MissableItem {
  id: string;
  storeId: string;
  chapter: MissableChapter;
  severity: MissableSeverity;
  pointUid?: string;
  questId?: string;
  code?: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
}

export interface CompletionMilestone {
  id: string;
  section: MilestoneSection;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  color: string;
  catIds: number[];
  kind?: 'markers' | 'codes' | 'curated';
}

export interface TrophyItem {
  id: string;
  storeId: string;
  tier: TrophyTier;
  missable?: boolean;
  pointUid?: string;
  questId?: string;
  catIds?: number[];
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
}

export const CHAPTER_LABELS: Record<MissableChapter, { code: string; ru: string; en: string; color: string }> = {
  ch1: { code: 'CH.01', ru: 'Глава 1', en: 'Chapter 1', color: '#f59e0b' },
  ch3: { code: 'CH.03', ru: 'Глава 3 · КРИТИЧНО', en: 'Chapter 3 · CRITICAL', color: '#ef4444' },
  night: { code: 'TIME', ru: 'Ночные и строгие условия', en: 'Night & Strict Conditions', color: '#818cf8' },
};

export const CHAPTER_ADVISORIES: ChapterAdvisory[] = [
  {
    id: 'adv_ch3',
    chapter: 'ch3',
    badgeRu: 'ПАМЯТКА · ГЛАВА 3',
    badgeEn: 'ADVISORY · CHAPTER 3',
    titleRu: 'Держи отдельный ручной сейв в начале Главы 3',
    titleEn: 'Keep a separate manual backup save in early Chapter 3',
    descRu:
      'Часть уникального транспорта и оружия запирается после середины сюжета: Pfister Vanessa’s Growler (код 92665), Grotti Cheetah 1010 (@1010 до ~50% сюжета), пистолет Монти 1922 и Kalinga .50 Гила.',
    descEn:
      'Several unique items lock permanently after mid-story: Pfister Vanessa’s Growler (code 92665), Grotti Cheetah 1010 (@1010 before ~50% story), Monty’s 1922 pistol, and Gil’s Kalinga .50.',
  },
  {
    id: 'adv_ch5',
    chapter: 'ch5',
    badgeRu: 'ТОЧКА НЕВОЗВРАТА · ГЛАВА 5',
    badgeEn: 'POINT OF NO RETURN · CHAPTER 5',
    titleRu: 'Перед миссией «Protective Custody» (Глава 5) сделай отдельный сейв',
    titleEn: 'Make a manual save before Chapter 5 "Protective Custody"',
    descRu:
      'С этой миссии начинается ветвление на 7 финалов и 14 вариаций в зависимости от отношений, криминального профиля, накоплений BuckMe и двух ключевых выборов.',
    descEn:
      'This mission locks into the 7-branch / 14-variation finale driven by relationship tier, criminal profile, BuckMe savings, and two final decisions.',
    linkTab: 'endings',
  },
];

export const MISSABLE_ITEMS: MissableItem[] = [
  {
    id: 'miss_vanessa_growler',
    storeId: 'c_92665',
    chapter: 'ch3',
    severity: 'critical',
    pointUid: 'c_92665',
    code: '92665',
    titleRu: "Pfister Vanessa's Growler (Код 92665)",
    titleEn: "Pfister Vanessa's Growler (Code 92665)",
    descRu: 'Секретный гараж доступен ТОЛЬКО в Главе 3. Обязательно заберите до перехода дальше.',
    descEn: 'Secret garage accessible in Chapter 3 ONLY. Collect before advancing past Chapter 3.',
  },
  {
    id: 'miss_cheetah_1010',
    storeId: 'v_cheetah_1010',
    chapter: 'ch3',
    severity: 'critical',
    pointUid: 'v_cheetah_1010',
    questId: 'cheetah_1010',
    code: '1010',
    titleRu: 'Секретный квест «1010» → Grotti Cheetah 1010',
    titleEn: 'Secret "1010" Quest → Grotti Cheetah 1010',
    descRu: 'Пост @1010 в Snapmatic исчезает примерно на 50% сюжетной кампании.',
    descEn: 'The @1010 Snapmatic post disappears around ~50% story progression.',
  },
  {
    id: 'miss_donnie_revolver',
    storeId: 'miss_wpn_donnie_38',
    chapter: 'ch1',
    severity: 'critical',
    titleRu: 'Уникальное оружие: Револьвер Донни H&L .38',
    titleEn: "Unique Weapon: Donnie's H&L .38 Revolver",
    descRu: 'Миссия «Don Gone»: откройте багажник красной машины Донни ДО того, как взорвать её.',
    descEn: 'Mission "Don Gone": open the trunk of Donnie’s red car BEFORE blowing it up.',
  },
  {
    id: 'miss_kyle_red_hulk',
    storeId: 'm_918038',
    chapter: 'ch1',
    severity: 'critical',
    pointUid: 'm_918038',
    questId: 'red_hulk',
    titleRu: 'Чудаки: Кайл / Красный Халк (+Макс. выносливость)',
    titleEn: 'Strangers: Kyle / Red Hulk (+Max Stamina)',
    descRu: 'Во второй миссии съешьте мутировавшую клубнику, пощадите корову и самого Кайла.',
    descEn: 'Eat the mutated strawberry in mission 2, then spare both the cow and Kyle.',
  },
  {
    id: 'miss_ch1_meditation',
    storeId: 'm_1097659',
    chapter: 'ch1',
    severity: 'warning',
    pointUid: 'm_1097659',
    titleRu: 'Вводная точка медитации (Глава 1)',
    titleEn: 'Chapter 1 Intro Meditation Spot',
    descRu: 'Точка совместной медитации из вступительной части Главы 1.',
    descEn: 'Introductory partner meditation spot unlocked during Chapter 1.',
  },
  {
    id: 'miss_spiderweb_coquette',
    storeId: 'c_092319',
    chapter: 'ch1',
    severity: 'warning',
    pointUid: 'c_092319',
    code: '092319',
    titleRu: 'Invetero Spiderweb Coquette (Код 092319)',
    titleEn: 'Invetero Spiderweb Coquette (Code 092319)',
    descRu: 'Гараж в конце Dolphin Drive (Ки-Ленто), доступна с Главы 1 (жёлтый трекер).',
    descEn: 'Dolphin Drive garage in Key Lento, accessible from Chapter 1 (yellow tracker).',
  },
  {
    id: 'miss_monty_1922',
    storeId: 'miss_wpn_monty_1922',
    chapter: 'ch3',
    severity: 'critical',
    titleRu: 'Уникальное оружие: Пистолет Монти 1922',
    titleEn: "Unique Weapon: Monty's 1922 Pistol",
    descRu: 'Заберите со стола в кабинете во время проникновения в дом Монти.',
    descEn: 'Loot from the office desk during the Monty house-infiltration mission.',
  },
  {
    id: 'miss_gil_kalinga',
    storeId: 'miss_wpn_gil_kalinga',
    chapter: 'ch3',
    severity: 'critical',
    titleRu: 'Уникальное оружие: Kalinga .50 Гила',
    titleEn: "Unique Weapon: Gil's Kalinga .50",
    descRu: 'Миссия «Safe Word»: блокируется после старта The Cartel Heist.',
    descEn: 'Mission "Safe Word": permanently locked once The Cartel Heist begins.',
  },
  {
    id: 'miss_aliens_02am',
    storeId: 'm_917832',
    chapter: 'night',
    severity: 'time',
    pointUid: 'm_917832',
    questId: 'aliens_max_stats',
    titleRu: 'Заговор и база пришельцев (+МАКС. ВСЕХ СТАТОВ)',
    titleEn: 'Alien Conspiracy & Base (+ALL MAX STATS)',
    descRu: 'Активация происходит строго около 02:00 игрового времени.',
    descEn: 'Triggers strictly around ~02:00 AM in-game time.',
  },
  {
    id: 'miss_vice_return_night',
    storeId: 'm_918615',
    chapter: 'night',
    severity: 'time',
    pointUid: 'm_918615',
    questId: 'vice_city_return',
    titleRu: 'LIFEISPASSINGMEBY — Портал Реактора 2 (19:00–06:00)',
    titleEn: 'LIFEISPASSINGMEBY — Reactor 2 Portal (19:00–06:00)',
    descRu: '15 шагов за один заход без смертей, переключения персонажа и поездок на такси.',
    descEn: '15 steps in a single run with no dying, character switching, or taking a taxi.',
  },
  {
    id: 'miss_ghost_ship_midnight',
    storeId: 'm_918566',
    chapter: 'night',
    severity: 'time',
    pointUid: 'm_918566',
    questId: 'ghost_ship',
    titleRu: 'Маяк и Корабль-призрак',
    titleEn: 'Lighthouse & Ghost Ship',
    descRu: 'Событие появляется строго после полуночи (00:00).',
    descEn: 'Appears strictly after midnight (00:00).',
  },
];

export const COMPLETION_MILESTONES: CompletionMilestone[] = [
  // collectibles (8)
  {
    id: 'ms_flamingos',
    section: 'collectibles',
    titleRu: 'Кокаиновые фламинго',
    titleEn: 'Cocaine Flamingos',
    descRu: 'Секретные розовые статуэтки по всей Леониде',
    descEn: 'Hidden pink statues scattered across Leonida',
    color: '#ff2a6d',
    catIds: [29182],
    kind: 'markers',
  },
  {
    id: 'ms_cards',
    section: 'collectibles',
    titleRu: 'Коллекционные карточки (18 наборов)',
    titleEn: 'Collectible Cards (18 Sets)',
    descRu: 'Jack of Hearts, Nine1Nine, Vice City Flamingos и др.',
    descEn: 'Jack of Hearts, Nine1Nine, Vice City Flamingos & more',
    color: '#a855f7',
    catIds: [
      29167, 29168, 29169, 29170, 29171, 29172, 29173, 29174, 29175, 29176, 29177, 29178,
      29112, 29113, 29114, 29179, 29180, 29181,
    ],
    kind: 'markers',
  },
  {
    id: 'ms_kenton',
    section: 'collectibles',
    titleRu: 'Сокровища Кентона, дублоны и корабли',
    titleEn: "Kenton's Treasures, Doubloons & Shipwrecks",
    descRu: 'Золотые монеты, затонувшие обломки и клады',
    descEn: 'Gold doubloons, shipwrecks & buried treasures',
    color: '#ffb703',
    catIds: [29146, 29149, 29148],
    kind: 'markers',
  },
  {
    id: 'ms_waink',
    section: 'collectibles',
    titleRu: 'Места WAiNK и теги NoFlusher',
    titleEn: 'WAiNK Landmarks & NoFlusher Tags',
    descRu: 'Локации для сканера WAiNK и граффити',
    descEn: 'WAiNK scanner landmarks and hidden tags',
    color: '#00f0ff',
    catIds: [29065, 29066, 29067, 29152, 29153],
    kind: 'markers',
  },
  {
    id: 'ms_ahol',
    section: 'collectibles',
    titleRu: 'Стрит-арт AHOL — География мусора',
    titleEn: 'AHOL Street Art — Geographies of Trash',
    descRu: 'Все 11 категорий уличного искусства',
    descEn: 'All 11 street-art collectible categories',
    color: '#10b981',
    catIds: [29159, 29163, 29165, 29162, 29161, 29158, 29154, 29164, 29156, 29160, 29157],
    kind: 'markers',
  },
  {
    id: 'ms_weapons',
    section: 'collectibles',
    titleRu: 'Уникальные варианты оружия',
    titleEn: 'Unique Weapon Variants',
    descRu: 'Редкие именные стволы на карте',
    descEn: 'Rare named weapon pickups across the map',
    color: '#f97316',
    catIds: [29166],
    kind: 'markers',
  },
  {
    id: 'ms_meteorites',
    section: 'collectibles',
    titleRu: 'Метеориты и подводные находки',
    titleEn: 'Meteorites & Underwater Discoveries',
    descRu: 'Космические обломки и тайники на дне',
    descEn: 'Space debris and deep-water secrets',
    color: '#38bdf8',
    catIds: [29155, 29150],
    kind: 'markers',
  },
  {
    id: 'ms_codes',
    section: 'collectibles',
    titleRu: 'Секретные коды гаражей (10)',
    titleEn: 'Secret Garage Keypads (10)',
    descRu: 'Кодовые замки с эксклюзивным транспортом',
    descEn: 'Keypad garages hiding exclusive vehicles',
    color: '#a855f7',
    catIds: [],
    kind: 'codes',
  },
  // activities (5)
  {
    id: 'ms_stunt_jumps',
    section: 'activities',
    titleRu: 'Каскадёрские прыжки',
    titleEn: 'Stunt Jumps',
    descRu: 'Уникальные трамплины по всему штату',
    descEn: 'Unique stunt ramps across Leonida',
    color: '#ff2a6d',
    catIds: [29019],
    kind: 'markers',
  },
  {
    id: 'ms_bridges_knives',
    section: 'activities',
    titleRu: 'Под мостом, на ноже и бейсджампы',
    titleEn: 'Under the Bridge, Knife Flights & Base Jumps',
    descRu: 'Авиационные и парашютные испытания',
    descEn: 'Aerial flight & parachute challenges',
    color: '#00f0ff',
    catIds: [29060, 29059, 29057],
    kind: 'markers',
  },
  {
    id: 'ms_hoops',
    section: 'activities',
    titleRu: 'Баскетбольные кольца',
    titleEn: 'Basketball Hoops',
    descRu: 'Площадки и уличные кольца Леониды',
    descEn: 'Street courts and hoops across the map',
    color: '#f97316',
    catIds: [29011],
    kind: 'markers',
  },
  {
    id: 'ms_racing_drones',
    section: 'activities',
    titleRu: 'Гонки и дроны Top Fun',
    titleEn: 'Races & Top Fun Drones',
    descRu: 'Уличные заезды, грязевой клуб и дрон-трассы',
    descEn: 'Street races, mud club & RC drone challenges',
    color: '#ffb703',
    catIds: [29084, 29085, 29086, 29087, 29088, 29089, 29090, 29091, 29142],
    kind: 'markers',
  },
  {
    id: 'ms_sports_fun',
    section: 'activities',
    titleRu: 'Стрельбища, аркады, рыбалка и медитации',
    titleEn: 'Ranges, Arcades, Fishing, Pool & Meditation',
    descRu: 'Мини-игры, гольф и места для отдыха',
    descEn: 'Side activities, golf courses & chill spots',
    color: '#22c55e',
    catIds: [29017, 29028, 29099, 29061, 29196, 29013, 29015],
    kind: 'markers',
  },
  // world (5)
  {
    id: 'ms_events',
    section: 'world',
    titleRu: 'Случайные события',
    titleEn: 'Random Events',
    descRu: 'Динамические встречи и квесты на карте',
    descEn: 'Dynamic encounters across the state',
    color: '#ef4444',
    catIds: [10279],
    kind: 'markers',
  },
  {
    id: 'ms_eggs',
    section: 'world',
    titleRu: 'Пасхалки и секреты',
    titleEn: 'Easter Eggs & Secrets',
    descRu: 'Скрытые отсылки, пришельцы и тайные события',
    descEn: 'Hidden references, UFOs & secret quests',
    color: '#f8fafc',
    catIds: [10362],
    kind: 'markers',
  },
  {
    id: 'ms_illegal',
    section: 'world',
    titleRu: 'Нелегальные операции и логова банд',
    titleEn: 'Illegal Operations & Gang Hideouts',
    descRu: 'Базы всех 9 криминальных группировок',
    descEn: 'All 9 criminal faction hideouts',
    color: '#ff2a6d',
    catIds: [29133, 29134, 29135, 29136, 29137, 29138, 29139, 29140, 29141],
    kind: 'markers',
  },
  {
    id: 'ms_animals',
    section: 'world',
    titleRu: 'Уникальные животные (охота)',
    titleEn: 'Unique Animals (Legendary Hunts)',
    descRu: 'Легендарные звери по всей Леониде',
    descEn: 'Legendary wildlife encounters',
    color: '#fb923c',
    catIds: [10374],
    kind: 'markers',
  },
  {
    id: 'ms_curated_rides',
    section: 'world',
    titleRu: 'Топ-45 эксклюзивных авто и мото',
    titleEn: 'Top 45 Exclusive Cars & Bikes',
    descRu: 'Самый редкий и быстрый транспорт штата',
    descEn: 'The rarest and fastest vehicles in Leonida',
    color: '#00f0ff',
    catIds: [],
    kind: 'curated',
  },
];

export const TROPHY_ITEMS: TrophyItem[] = [
  {
    id: 'tr_plat',
    storeId: 'tr_platinum_leonida',
    tier: 'platinum',
    titleRu: 'Король и Королева Леониды (Платина)',
    titleEn: 'King & Queen of Leonida (Platinum)',
    descRu: 'Открыть все остальные трофеи GTA 6.',
    descEn: 'Unlock all other GTA 6 trophies.',
  },
  {
    id: 'tr_100',
    storeId: 'tr_100_percent',
    tier: 'gold',
    titleRu: 'Полный контроль (100% прохождение)',
    titleEn: 'Total Control (100% Completion)',
    descRu: 'Закрыть все обязательные активности, коллекции и сюжет.',
    descEn: 'Complete every required activity, collectible, and mission.',
  },
  {
    id: 'tr_vice_return',
    storeId: 'tr_vice_return',
    tier: 'gold',
    pointUid: 'm_918615',
    questId: 'vice_city_return',
    titleRu: 'LIFEISPASSINGMEBY (Назад в Вайс-Сити)',
    titleEn: 'LIFEISPASSINGMEBY (Back to Vice City)',
    descRu: 'Пройти цепочку портала Реактора 2 за один ночной заход.',
    descEn: 'Finish the Reactor 2 portal chain in one night run.',
  },
  {
    id: 'tr_thrax',
    storeId: 'tr_no_flusher',
    tier: 'silver',
    pointUid: 'v_thrax',
    questId: 'no_flusher_thrax',
    titleRu: 'Охотник на No Flusher (#1 гиперкар)',
    titleEn: 'No Flusher Hunter (#1 Hypercar)',
    descRu: 'Найти и забрать Truffade Andrew Node’s Thrax (код 8554013).',
    descEn: 'Acquire Truffade Andrew Node’s Thrax (code 8554013).',
  },
  {
    id: 'tr_max_stats',
    storeId: 'tr_aliens_max',
    tier: 'silver',
    pointUid: 'm_917832',
    questId: 'aliens_max_stats',
    titleRu: 'Неземной предел (+Макс. статы)',
    titleEn: 'Beyond Human (+All Max Stats)',
    descRu: 'Пройти секретную цепочку пришельцев (старт ~02:00).',
    descEn: 'Complete the secret alien conspiracy chain (~02:00 AM).',
  },
  {
    id: 'tr_cheetah_1010',
    storeId: 'tr_cheetah_1010',
    tier: 'silver',
    missable: true,
    pointUid: 'v_cheetah_1010',
    questId: 'cheetah_1010',
    titleRu: 'Заговор «1010» (ПРОПУСКАЕМЫЙ)',
    titleEn: '1010 Conspiracy (MISSABLE)',
    descRu: 'Успеть забрать Grotti Cheetah 1010 до середины сюжета.',
    descEn: 'Complete the @1010 quest before ~50% story progression.',
  },
  {
    id: 'tr_flamingos',
    storeId: 'tr_flamingos',
    tier: 'silver',
    catIds: [29182],
    titleRu: 'Розовый снег (фламинго)',
    titleEn: 'Pink Snow (Flamingos)',
    descRu: 'Собрать все кокаиновые фламинго на карте.',
    descEn: 'Destroy or collect all cocaine flamingos.',
  },
  {
    id: 'tr_kenton',
    storeId: 'tr_kenton',
    tier: 'silver',
    catIds: [29146, 29149, 29148],
    titleRu: 'Золото Кентона',
    titleEn: "Kenton's Gold",
    descRu: 'Собрать дублоны, затонувшие корабли и сокровища Кентона.',
    descEn: 'Collect all doubloons, shipwrecks, and Kenton treasures.',
  },
  {
    id: 'tr_stunts',
    storeId: 'tr_stunts',
    tier: 'bronze',
    catIds: [29019, 29060, 29059, 29057],
    titleRu: 'Каскадёр Леониды',
    titleEn: 'Leonida Daredevil',
    descRu: 'Выполнить каскадёрские прыжки, полёты под мостом и на ноже.',
    descEn: 'Complete stunt jumps, under-the-bridge & knife flights.',
  },
  {
    id: 'tr_animals',
    storeId: 'tr_animals',
    tier: 'bronze',
    catIds: [10374],
    titleRu: 'Легендарный следопыт',
    titleEn: 'Legendary Tracker',
    descRu: 'Отыскать всех уникальных животных Леониды.',
    descEn: 'Track down every unique legendary beast in Leonida.',
  },
];
