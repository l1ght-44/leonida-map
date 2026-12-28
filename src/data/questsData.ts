import { resolveAssetPath } from '../config/assets';
import { NormalizedDataset } from '../types/map';

export interface QuestStepDef {
  markerId?: number;
  curatedId?: string;
  code?: string;
  storeId: string;
  lat: number;
  lng: number;
  labelRu?: string;
  labelEn?: string;
  hintRu: string;
  hintEn: string;
  img?: string;
}

export interface QuestDef {
  id: string;
  color: string;
  badgeRu: string;
  badgeEn: string;
  titleRu: string;
  titleEn: string;
  rewardRu: string;
  rewardEn: string;
  rulesRu?: string;
  rulesEn?: string;
  tag: 'mega' | 'vehicle' | 'stats' | 'mystery';
  isTimedOrMissable?: boolean;
  steps: QuestStepDef[];
}

export interface ResolvedQuestStep extends QuestStepDef {
  stepIndex: number;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  imgUrl?: string;
}

export const QUEST_CHAINS: QuestDef[] = [
  {
    id: 'vice_city_return',
    color: '#ff2a6d',
    badgeRu: 'МЕГА-ПАСХАЛКА · 15 ШАГОВ',
    badgeEn: 'MEGA EASTER EGG · 15 STEPS',
    titleRu: 'Возвращение в Вайс-Сити (LIFEISPASSINGMEBY)',
    titleEn: 'Back to Vice City (LIFEISPASSINGMEBY)',
    rewardRu: 'Гавайская рубашка Томми Версетти + эксклюзивный байк Malibu Zombie Bobber',
    rewardEn: "Tommy Vercetti's Hawaiian shirt + exclusive Malibu Zombie Bobber chopper",
    rulesRu:
      'После запуска на башне Ланто-Ки НЕЛЬЗЯ погибать, переключать персонажа и вызывать такси! Портал в Реакторе №2 открыт с 19:00 до 06:00.',
    rulesEn:
      'After flipping the Key Lento tower switch: DO NOT die, switch characters, or take a taxi! Reactor 2 portal is open 19:00–06:00.',
    tag: 'mega',
    isTimedOrMissable: true,
    steps: [
      {
        markerId: 918615,
        storeId: 'm_918615',
        lat: -201.5388,
        lng: 137.7049,
        labelRu: 'Старт: Башня Ланто-Ки',
        labelEn: 'Start: Key Lento Tower',
        hintRu: 'Залезь на башню и дёрни главный рубильник запуска пасхалки.',
        hintEn: 'Climb Key Lento tower and flip the trigger switch.',
      },
      {
        markerId: 918569,
        storeId: 'm_918569',
        lat: -145.4099,
        lng: 155.5031,
        labelRu: 'Подстанция 1 (PRESS D)',
        labelEn: 'Substation 1 (PRESS D)',
        hintRu: 'Введи на панели: PRESS D',
        hintEn: 'Panel input: PRESS D',
      },
      {
        markerId: 918577,
        storeId: 'm_918577',
        lat: -128.4818,
        lng: 137.0814,
        labelRu: 'Подстанция 2 (PRESS D)',
        labelEn: 'Substation 2 (PRESS D)',
        hintRu: 'Введи на панели: PRESS D',
        hintEn: 'Panel input: PRESS D',
      },
      {
        markerId: 918570,
        storeId: 'm_918570',
        lat: -197.296,
        lng: 143.9013,
        labelRu: 'Подстанция 3 (PRESS ·)',
        labelEn: 'Substation 3 (PRESS ·)',
        hintRu: 'Введи на панели: PRESS ·',
        hintEn: 'Panel input: PRESS ·',
      },
      {
        markerId: 918571,
        storeId: 'm_918571',
        lat: -115.0836,
        lng: 176.2104,
        labelRu: 'Подстанция 4 (PRESS A)',
        labelEn: 'Substation 4 (PRESS A)',
        hintRu: 'Введи на панели: PRESS A',
        hintEn: 'Panel input: PRESS A',
      },
      {
        markerId: 918572,
        storeId: 'm_918572',
        lat: -122.5438,
        lng: 159.1268,
        labelRu: 'Подстанция 5 (PRESS ·)',
        labelEn: 'Substation 5 (PRESS ·)',
        hintRu: 'Введи на панели: PRESS ·',
        hintEn: 'Panel input: PRESS ·',
      },
      {
        markerId: 918573,
        storeId: 'm_918573',
        lat: -102.4811,
        lng: 97.7417,
        labelRu: 'Подстанция 6 (PRESS A)',
        labelEn: 'Substation 6 (PRESS A)',
        hintRu: 'Введи на панели: PRESS A',
        hintEn: 'Panel input: PRESS A',
      },
      {
        markerId: 918574,
        storeId: 'm_918574',
        lat: -174.0344,
        lng: 142.4834,
        labelRu: 'Подстанция 7 (PRESS A)',
        labelEn: 'Substation 7 (PRESS A)',
        hintRu: 'Введи на панели: PRESS A',
        hintEn: 'Panel input: PRESS A',
      },
      {
        markerId: 918582,
        storeId: 'm_918582',
        lat: -152.8251,
        lng: 172.9301,
        labelRu: 'Подстанция 8 (PRESS A)',
        labelEn: 'Substation 8 (PRESS A)',
        hintRu: 'Введи на панели: PRESS A',
        hintEn: 'Panel input: PRESS A',
      },
      {
        markerId: 918583,
        storeId: 'm_918583',
        lat: -171.7035,
        lng: 134.119,
        labelRu: 'Подстанция 9 (PRESS ·)',
        labelEn: 'Substation 9 (PRESS ·)',
        hintRu: 'Введи на панели: PRESS ·',
        hintEn: 'Panel input: PRESS ·',
      },
      {
        markerId: 918585,
        storeId: 'm_918585',
        lat: -110.2666,
        lng: 97.7861,
        labelRu: 'Подстанция 10 (PRESS W)',
        labelEn: 'Substation 10 (PRESS W)',
        hintRu: 'Введи на панели: PRESS W',
        hintEn: 'Panel input: PRESS W',
      },
      {
        markerId: 918587,
        storeId: 'm_918587',
        lat: -176.0841,
        lng: 135.8747,
        labelRu: 'Подстанция 11 (PRESS D)',
        labelEn: 'Substation 11 (PRESS D)',
        hintRu: 'Введи на панели: PRESS D',
        hintEn: 'Panel input: PRESS D',
      },
      {
        markerId: 918588,
        storeId: 'm_918588',
        lat: -156.4391,
        lng: 126.1533,
        labelRu: 'Подстанция 12 (PRESS W)',
        labelEn: 'Substation 12 (PRESS W)',
        hintRu: 'Введи на панели: PRESS W',
        hintEn: 'Panel input: PRESS W',
      },
      {
        markerId: 918611,
        storeId: 'm_918611',
        lat: -176.3219,
        lng: 148.8157,
        labelRu: 'Финал: Портал (Реактор №2)',
        labelEn: 'Finale: Reactor 2 Portal',
        hintRu: 'Приезжай с 19:00 до 06:00 к 2-му реактору электростанции TH и войди в портал.',
        hintEn: 'Arrive between 19:00–06:00 at TH Power Plant Reactor 2 and enter the portal.',
      },
      {
        curatedId: 'malibu_zombie_bobber',
        storeId: 'v_malibu_zombie_bobber',
        lat: -122.3062,
        lng: 184.4979,
        img: '/gta6/vehicles/malibu-zombie-bobber.webp',
        labelRu: 'Награда: Malibu Zombie Bobber',
        labelEn: 'Reward: Malibu Zombie Bobber',
        hintRu: 'Забери классический чоппер у Malibu Club и гавайскую рубашку.',
        hintEn: "Claim the classic chopper at Malibu Club + Tommy's shirt.",
      },
    ],
  },
  {
    id: 'no_flusher_thrax',
    color: '#00f0ff',
    badgeRu: 'КВЕСТ НА #1 ГИПЕРКАР · 17 ТОЧЕК',
    badgeEn: '#1 HYPERCAR QUEST · 17 POINTS',
    titleRu: 'Квест «No Flusher» → Andrew Node’s Thrax',
    titleEn: "No Flusher Quest → Andrew Node's Thrax",
    rewardRu: 'Truffade Andrew Node’s Thrax (Bugatti Divo — #1 по скорости, без трекера!)',
    rewardEn: "Truffade Andrew Node's Thrax (Bugatti Divo — #1 top speed, no tracker!)",
    rulesRu:
      'Отсканируй через WAiNK минимум 10 из 15 синих тегов NoFlusher в Вайс-Бич → ответь «Да» на SMS → зайди в гараж (код 8554013) → забери Thrax в особняке Старфиш.',
    rulesEn:
      'Scan at least 10 of 15 blue NoFlusher tags in Vice Beach via WAiNK → reply "Yes" to SMS → open Washington Beach garage (code 8554013) → claim Thrax on Starfish Island.',
    tag: 'vehicle',
    steps: [
      { markerId: 1098882, storeId: 'm_1098882', lat: -119.3678, lng: 186.3856, labelRu: 'Тег NoFlusher 1', labelEn: 'NoFlusher Tag 1', hintRu: 'Скан синего тега NoFlusher через WAiNK (1/15 — нужно 10).', hintEn: 'WAiNK scan blue NoFlusher tag (1/15 — need 10).' },
      { markerId: 1098883, storeId: 'm_1098883', lat: -125.3723, lng: 179.2839, labelRu: 'Тег NoFlusher 2', labelEn: 'NoFlusher Tag 2', hintRu: 'Скан тега NoFlusher через WAiNK (2/15).', hintEn: 'WAiNK scan NoFlusher tag (2/15).' },
      { markerId: 1098884, storeId: 'm_1098884', lat: -131.9214, lng: 178.837, labelRu: 'Тег NoFlusher 3', labelEn: 'NoFlusher Tag 3', hintRu: 'Скан тега NoFlusher через WAiNK (3/15).', hintEn: 'WAiNK scan NoFlusher tag (3/15).' },
      { markerId: 1098885, storeId: 'm_1098885', lat: -133.6457, lng: 185.6176, labelRu: 'Тег NoFlusher 4', labelEn: 'NoFlusher Tag 4', hintRu: 'Скан тега NoFlusher через WAiNK (4/15).', hintEn: 'WAiNK scan NoFlusher tag (4/15).' },
      { markerId: 1098886, storeId: 'm_1098886', lat: -126.877, lng: 184.5294, labelRu: 'Тег NoFlusher 5', labelEn: 'NoFlusher Tag 5', hintRu: 'Скан тега NoFlusher через WAiNK (5/15).', hintEn: 'WAiNK scan NoFlusher tag (5/15).' },
      { markerId: 1098887, storeId: 'm_1098887', lat: -111.9282, lng: 179.1037, labelRu: 'Тег NoFlusher 6', labelEn: 'NoFlusher Tag 6', hintRu: 'Скан тега NoFlusher через WAiNK (6/15).', hintEn: 'WAiNK scan NoFlusher tag (6/15).' },
      { markerId: 1098888, storeId: 'm_1098888', lat: -141.4582, lng: 185.134, labelRu: 'Тег NoFlusher 7', labelEn: 'NoFlusher Tag 7', hintRu: 'Скан тега NoFlusher через WAiNK (7/15).', hintEn: 'WAiNK scan NoFlusher tag (7/15).' },
      { markerId: 1098889, storeId: 'm_1098889', lat: -119.9858, lng: 182.2447, labelRu: 'Тег NoFlusher 8', labelEn: 'NoFlusher Tag 8', hintRu: 'Скан тега NoFlusher через WAiNK (8/15).', hintEn: 'WAiNK scan NoFlusher tag (8/15).' },
      { markerId: 1098890, storeId: 'm_1098890', lat: -137.1707, lng: 181.1398, labelRu: 'Тег NoFlusher 9', labelEn: 'NoFlusher Tag 9', hintRu: 'Скан тега NoFlusher через WAiNK (9/15).', hintEn: 'WAiNK scan NoFlusher tag (9/15).' },
      { markerId: 1098891, storeId: 'm_1098891', lat: -137.2931, lng: 185.2509, labelRu: 'Тег NoFlusher 10', labelEn: 'NoFlusher Tag 10', hintRu: 'Скан тега NoFlusher (10/15 — после 10-го придёт SMS, ответь «Да»!).', hintEn: 'WAiNK scan (10/15 — triggers SMS, reply "Yes"!).' },
      { markerId: 1098892, storeId: 'm_1098892', lat: -131.8606, lng: 183.5994, labelRu: 'Тег NoFlusher 11', labelEn: 'NoFlusher Tag 11', hintRu: 'Запасной тег NoFlusher (11/15).', hintEn: 'Extra NoFlusher tag (11/15).' },
      { markerId: 1098893, storeId: 'm_1098893', lat: -125.9399, lng: 182.0332, labelRu: 'Тег NoFlusher 12', labelEn: 'NoFlusher Tag 12', hintRu: 'Запасной тег NoFlusher (12/15).', hintEn: 'Extra NoFlusher tag (12/15).' },
      { markerId: 1098894, storeId: 'm_1098894', lat: -123.6672, lng: 186.4248, labelRu: 'Тег NoFlusher 13', labelEn: 'NoFlusher Tag 13', hintRu: 'Запасной тег NoFlusher (13/15).', hintEn: 'Extra NoFlusher tag (13/15).' },
      { markerId: 1098895, storeId: 'm_1098895', lat: -114.9426, lng: 182.7552, labelRu: 'Тег NoFlusher 14', labelEn: 'NoFlusher Tag 14', hintRu: 'Запасной тег NoFlusher (14/15).', hintEn: 'Extra NoFlusher tag (14/15).' },
      { markerId: 1098896, storeId: 'm_1098896', lat: -133.4728, lng: 182.54, labelRu: 'Тег NoFlusher 15', labelEn: 'NoFlusher Tag 15', hintRu: 'Запасной тег NoFlusher (15/15).', hintEn: 'Extra NoFlusher tag (15/15).' },
      {
        code: '8554013',
        storeId: 'c_8554013',
        lat: -113.5667,
        lng: 178.6219,
        img: '/gta6/vehicles/andrew-nodes-thrax.webp',
        labelRu: 'Гараж Вашингтон-Бич (код 8554013)',
        labelEn: 'Washington Beach Garage (8554013)',
        hintRu: 'Введи код 8554013 в гараже на Mariposa Ave, чтобы завершить этап квеста.',
        hintEn: 'Enter code 8554013 at Mariposa Ave garage to advance the quest.',
      },
      {
        curatedId: 'thrax',
        storeId: 'v_thrax',
        code: '8554013',
        lat: -134.2021,
        lng: 173.874,
        img: '/gta6/vehicles/andrew-nodes-thrax.webp',
        labelRu: 'Награда: Andrew Node’s Thrax',
        labelEn: "Reward: Andrew Node's Thrax",
        hintRu: 'Забирай гиперкар без трекера из гаража южного особняка на Острове Старфиш!',
        hintEn: 'Claim the no-tracker hypercar from the south Starfish Island mansion garage!',
      },
    ],
  },
  {
    id: 'cheetah_1010',
    color: '#ffb703',
    badgeRu: 'ТАЙНЫЙ КВЕСТ · 6 ШАГОВ · MISSABLE',
    badgeEn: 'SECRET QUEST · 6 STEPS · MISSABLE',
    titleRu: 'Тайный квест «1010» → Grotti Cheetah 1010',
    titleEn: 'Secret "1010" Quest → Grotti Cheetah 1010',
    rewardRu: 'Бесплатный спорткар Grotti Cheetah 1010 (без трекера) + бесплатный гараж Southside Storage',
    rewardEn: 'Free Grotti Cheetah 1010 (no tracker) + free Southside Storage garage',
    rulesRu:
      'Доступно с 3-й главы (пропадает около ~50% сюжета)! Сначала открой Snapmatic → Рекомендованное → пост аккаунта 1010 и прочитай комменты, затем сфотографируй все 5 муралов.',
    rulesEn:
      'Ch. 3+ (disappears around ~50% story)! First open Snapmatic → Recommended → user 1010 post & comments, then photograph all 5 murals.',
    tag: 'vehicle',
    isTimedOrMissable: true,
    steps: [
      { markerId: 1091857, storeId: 'm_1091857', lat: -130.9499, lng: 151.481, labelRu: 'Мурал 1: Лазейка в архитектуре', labelEn: 'Mural 1: Loophole Architecture', hintRu: 'Сфотографируй мурал 1010 №1 («Лазейка в архитектуре»).', hintEn: 'Photograph 1010 mural #1 (Loophole Architecture).' },
      { markerId: 1091858, storeId: 'm_1091858', lat: -139.9647, lng: 160.3195, labelRu: 'Мурал 2: Служба экстракции', labelEn: 'Mural 2: Extraction Service', hintRu: 'Сфотографируй мурал 1010 №2 («Служба экстракции»).', hintEn: 'Photograph 1010 mural #2 (Extraction Service).' },
      { markerId: 1091859, storeId: 'm_1091859', lat: -143.6542, lng: 160.1677, labelRu: 'Мурал 3: Театр соответствия', labelEn: 'Mural 3: Compliance Theater', hintRu: 'Сфотографируй мурал 1010 №3 («Театр соответствия»).', hintEn: 'Photograph 1010 mural #3 (Compliance Theater).' },
      { markerId: 1091860, storeId: 'm_1091860', lat: -124.4171, lng: 179.7988, labelRu: 'Мурал 4: Приватизированные боли', labelEn: 'Mural 4: Privatized Pains', hintRu: 'Сфотографируй мурал 1010 №4 («Приватизированные боли»).', hintEn: 'Photograph 1010 mural #4 (Privatized Pains).' },
      { markerId: 1091861, storeId: 'm_1091861', lat: -128.5673, lng: 158.4385, labelRu: 'Мурал 5: Условия использования', labelEn: 'Mural 5: Terms & Conditions', hintRu: 'Сфотографируй мурал 1010 №5 («Условия использования»).', hintEn: 'Photograph 1010 mural #5 (Terms & Conditions).' },
      {
        curatedId: 'cheetah_1010',
        storeId: 'v_cheetah_1010',
        code: '1010',
        lat: -152.0365,
        lng: 150.6469,
        img: '/gta6/vehicles/1010-cheetah.webp',
        labelRu: 'Финал: Southside Storage (код 1010)',
        labelEn: 'Finale: Southside Storage (code 1010)',
        hintRu: 'Введи код 1010 на кейпаде Southside Storage и забери Cheetah 1010 + гараж.',
        hintEn: 'Enter keypad code 1010 at Southside Storage to claim Cheetah 1010 + garage.',
      },
    ],
  },
  {
    id: 'ghost_ship',
    color: '#38bdf8',
    badgeRu: 'МИСТИЧЕСКИЙ КВЕСТ · 4 ШАГА',
    badgeEn: 'MYSTERY CHAIN · 4 STEPS',
    titleRu: 'Маяк и Корабль-призрак (Литл-Хардинг)',
    titleEn: 'Lighthouse & Ghost Ship Mystery',
    rewardRu: 'Завершение морской мистической пасхалки + секретная подводная находка',
    rewardEn: 'Full coastal ghost mystery encounter + deep underwater discovery',
    rulesRu:
      'Начинать строго после полуночи (00:00+) на острове Литл-Хардинг. Для финала понадобится акваланг.',
    rulesEn:
      'Start strictly after midnight (00:00+) on Little Harding Island. Scuba gear is required for the finale.',
    tag: 'mystery',
    isTimedOrMissable: true,
    steps: [
      { markerId: 918566, storeId: 'm_918566', lat: -72.6634, lng: 172.1632, labelRu: 'Вершина маяка (после 00:00)', labelEn: 'Top of Lighthouse (after 00:00)', hintRu: 'Поднимись на маяк после полуночи и посмотри сцену с двумя призрачными смотрителями.', hintEn: 'Climb the lighthouse after midnight to witness the two ghostly keepers.' },
      { markerId: 918567, storeId: 'm_918567', lat: -71.7556, lng: 170.7272, labelRu: 'Заброшенный дом на островке', labelEn: 'Abandoned Island House', hintRu: 'Плыви на запад к заброшенному дому на островке и осмотри дымоход.', hintEn: 'Swim west to the abandoned house on the islet and inspect the chimney.' },
      { markerId: 919604, storeId: 'm_919604', lat: -70.857, lng: 171.4919, labelRu: 'Акваланг (жёлтая лодка)', labelEn: 'Scuba Gear (Yellow Boat)', hintRu: 'Забери снаряжение для дайвинга с жёлтой лодки под флагом США.', hintEn: 'Pick up scuba diving gear from the yellow boat flying a US flag.' },
      { markerId: 918568, storeId: 'm_918568', lat: -73.0598, lng: 174.2841, labelRu: 'Корабль-призрак (под водой)', labelEn: 'Ghost Ship Finale', hintRu: 'Надень акваланг и плыви к восточной точке от маяка — финал загадки.', hintEn: 'Equip scuba gear and head east of the lighthouse for the finale.' },
    ],
  },
  {
    id: 'aliens_max_stats',
    color: '#22c55e',
    badgeRu: 'БОНУС К СТАТАМ · 2 ШАГА',
    badgeEn: 'MAX ALL STATS · 2 STEPS',
    titleRu: 'Пасхалка с пришельцами (+Макс. всех статов)',
    titleEn: 'Alien Conspiracy Easter Egg (+All Max Stats)',
    rewardRu: 'Перманентный буст максимума ВСЕХ характеристик персонажа!',
    rewardEn: 'Permanent boost to ALL character max stats!',
    rulesRu:
      'Первая точка активируется только ночью около 02:00. Без активации 1-й точки подземная база на шаге 2 не откроется.',
    rulesEn:
      'Step 1 triggers around 02:00 AM. You must trigger Step 1 before the underground base at Step 2 opens.',
    tag: 'stats',
    isTimedOrMissable: true,
    steps: [
      { markerId: 917832, storeId: 'm_917832', lat: -101.148, lng: 106.7211, labelRu: 'Брошенная машина и НЛО (02:00)', labelEn: 'Abandoned Car & UFO (02:00)', hintRu: 'Около 02:00 ночи найди брошенную машину, иди по дороге к НЛО и поговори с женщиной.', hintEn: 'Around 02:00 AM find the abandoned car, walk down the road to the UFO, and talk to the woman.' },
      { markerId: 917793, storeId: 'm_917793', lat: -182.2094, lng: 137.8417, labelRu: 'Секретная подземная база', labelEn: 'Secret Underground Base', hintRu: 'Проникни на подземную базу и пройди по тоннелю за останками пришельца.', hintEn: 'Infiltrate the secret underground base and follow the tunnel to the alien remains.' },
    ],
  },
  {
    id: 'pet_sematary',
    color: '#a855f7',
    badgeRu: 'СЕКРЕТНОЕ ТАТУ · 3 ШАГА',
    badgeEn: 'SECRET TATTOO · 3 STEPS',
    titleRu: 'Кладбище домашних животных → Тату «Зомби-олень»',
    titleEn: 'Pet Sematary → Zombie Deer Tattoo',
    rewardRu: 'Секретная татуировка «Зомби-олень» + закрытие скрытой точки интереса',
    rewardEn: 'Secret "Zombie Deer" tattoo + hidden POI completion',
    rulesRu:
      'Нужно найти чёрную призрачную кошку в ОБЕИХ точках, только после этого откроется дверь запертого здания.',
    rulesEn:
      'Find the ghostly black cat at BOTH locations first to unlock the sealed building door.',
    tag: 'mystery',
    steps: [
      { markerId: 918745, storeId: 'm_918745', lat: -68.8286, lng: 105.2883, labelRu: 'Призрачная кошка (точка 1)', labelEn: 'Ghost Cat (Spot 1)', hintRu: 'Найди чёрную призрачную кошку — она исчезнет, оставив след.', hintEn: 'Find the ghostly black cat at spot 1.' },
      { markerId: 918746, storeId: 'm_918746', lat: -66.0616, lng: 108.1543, labelRu: 'Призрачная кошка (точка 2)', labelEn: 'Ghost Cat (Spot 2)', hintRu: 'Посети вторую точку появления призрачной кошки.', hintEn: 'Visit the second ghost cat apparition spot.' },
      { markerId: 918747, storeId: 'm_918747', lat: -67.8974, lng: 105.8269, labelRu: 'Секретное здание (Тату)', labelEn: 'Unlocked Building (Tattoo)', hintRu: 'Отправляйся к ранее запертому зданию к северо-востоку от лавки наживок и забери тату.', hintEn: 'Enter the newly unlocked building NE of the bait shop to claim the Zombie Deer tattoo.' },
    ],
  },
  {
    id: 'glider_mystery',
    color: '#f97316',
    badgeRu: 'РАССЛЕДОВАНИЕ · 4 ВЫШКИ',
    badgeEn: 'INVESTIGATION · 4 TOWERS',
    titleRu: 'Тайна планера и 4 пожарных вышек',
    titleEn: 'Glider Mystery & 4 Lookout Towers',
    rewardRu: 'Полная история паранормального инцидента в округе Ломоско + журналы смотрителей',
    rewardEn: 'Full paranormal lookout mystery lore + ranger logs',
    tag: 'mystery',
    steps: [
      { markerId: 920317, storeId: 'm_920317', lat: -70.4244, lng: 120.9316, labelRu: 'Вышка Стоун-Маунтин', labelEn: 'Stone Mountain Lookout', hintRu: 'Изучи журналы смотрителей о паранормальном инциденте.', hintEn: 'Inspect ranger journals mentioning paranormal activity.' },
      { markerId: 920318, storeId: 'm_920318', lat: -57.5149, lng: 125.7789, labelRu: 'Вышка Лумо', labelEn: 'Lumo Lookout Tower', hintRu: 'Осмотри сгоревшую вышку Лумо.', hintEn: 'Inspect the burned Lumo lookout tower.' },
      { markerId: 920436, storeId: 'm_920436', lat: -73.1322, lng: 138.7084, labelRu: 'Вышка на развороте', labelEn: 'Turnaround Lookout Tower', hintRu: 'Проверь третью пожарную сторожевую вышку.', hintEn: 'Check the third fire lookout tower.' },
      { markerId: 920437, storeId: 'm_920437', lat: -59.107, lng: 129.0579, labelRu: 'Башня заброшенного завода', labelEn: 'Abandoned Factory Tower', hintRu: 'Поднимись к стулу-наблюдателю — отсюда просматриваются все 4 вышки.', hintEn: 'Climb to the observation chair overlooking all four lookout towers.' },
    ],
  },
  {
    id: 'dexter_series',
    color: '#ef4444',
    badgeRu: 'СЕРИЯ ОТСЫЛОК · 3 ТОЧКИ',
    badgeEn: 'EASTER EGG SERIES · 3 SPOTS',
    titleRu: 'Пасхалка «Декстер» (квартира, комната убийств, катер)',
    titleEn: 'Dexter Easter Egg Trilogy',
    rewardRu: 'Все 3 культовые локации из сериала «Декстер» в Вайс-Сити и Кей-Ланто',
    rewardEn: 'All 3 iconic Dexter locations across Vice City & Key Lento',
    tag: 'mystery',
    steps: [
      { markerId: 917889, storeId: 'm_917889', lat: -115.7448, lng: 180.2429, labelRu: 'Квартира Декстера', labelEn: "Dexter's Apartment", hintRu: 'Север острова Вашингтон — знаменитый дом у воды.', hintEn: 'North Washington Island — iconic waterfront apartment.' },
      { markerId: 918229, storeId: 'm_918229', lat: -206.3782, lng: 136.3961, labelRu: 'Комната убийств (Кей-Ланто)', labelEn: 'Kill Room (Key Lento)', hintRu: 'Вломись в прибрежный гараж на юге Кей-Ланто, обтянутый плёнкой.', hintEn: 'Break into the plastic-wrapped coastal kill room garage in South Key Lento.' },
      { markerId: 918653, storeId: 'm_918653', lat: -115.4102, lng: 179.1958, labelRu: 'Катер «Кусочек жизни»', labelEn: '"Slice of Life" Boat', hintRu: 'Осмотри катер в канале к западу от апартаментов «Тринити».', hintEn: 'Spot the "Slice of Life" boat moored west of Trinity Apartments.' },
    ],
  },
  {
    id: 'scarface_manana',
    color: '#ec4899',
    badgeRu: 'РЕДКОЕ АВТО · 2 ШАГА',
    badgeEn: 'RARE CAR · 2 STEPS',
    titleRu: 'Пасхалка «Лицо со шрамом» → Cherry Mañana',
    titleEn: 'Scarface Easter Egg → Cherry Mañana',
    rewardRu: 'Эксклюзивная красная Cherry Mañana + уникальный лут в багажнике',
    rewardEn: 'Exclusive red Cherry Mañana + special trunk loot',
    tag: 'vehicle',
    steps: [
      { markerId: 918906, storeId: 'm_918906', lat: -134.5029, lng: 185.4525, labelRu: 'Мотель за отелем Atlantic', labelEn: 'Motel behind Atlantic Hotel', hintRu: 'Поднимись на 2 пролёта за уличным кафе справа от Atlantic и постучи в первую дверь справа.', hintEn: 'Climb 2 flights behind the cafe right of Atlantic Hotel and interact with the first door on the right.' },
      { markerId: 920235, storeId: 'm_920235', lat: -137.0827, lng: 170.507, labelRu: 'Cherry Mañana у причала', labelEn: 'Cherry Mañana at Pier', hintRu: 'После сцены в мотеле поезжай к причалу, найди красную Cherry Mañana и взломай багажник.', hintEn: 'Head to the pier after triggering the motel scene, find the red Cherry Mañana and crack its trunk.' },
    ],
  },
  {
    id: 'mutant_crab',
    color: '#fb923c',
    badgeRu: 'СЕКРЕТНЫЙ БОСС + ПУШКА · 2 ШАГА',
    badgeEn: 'SECRET BOSS + WEAPON · 2 STEPS',
    titleRu: 'Эксперимент с крабами → Босс Краб Каркинос',
    titleEn: 'Mutant Crab Lab → Karkinos Crab Boss',
    rewardRu: 'Уникальное оружие, наличные + охота на легендарного краба Каркиноса',
    rewardEn: 'Unique weapon, cash safe + legendary Karkinos Crab hunt',
    tag: 'stats',
    steps: [
      { markerId: 917867, storeId: 'm_917867', lat: -181.3898, lng: 124.098, labelRu: 'Лаборатория в Пеликан-Вэлли', labelEn: 'Pelican Valley Crab Lab', hintRu: 'Включи рубильник снаружи дома, изучи ПК и 4 подсказки в спальне, чтобы открыть сейф.', hintEn: 'Flip the outside breaker, check the PC & 4 bedroom clues to crack the safe & grab the unique weapon.' },
      { markerId: 920298, storeId: 'm_920298', lat: -186.0515, lng: 119.1907, labelRu: 'Охота на Краба Каркиноса', labelEn: 'Hunt Karkinos Crab', hintRu: 'После лаборатории отправляйся на побережье на охоту за мутировавшим боссом-крабом.', hintEn: 'After completing the lab puzzle, hunt the mutated Karkinos Crab on the coast.' },
    ],
  },
  {
    id: 'red_hulk',
    color: '#dc2626',
    badgeRu: '+МАКС. ВЫНОСЛИВОСТЬ · 2 ШАГА',
    badgeEn: '+MAX STAMINA · 2 STEPS',
    titleRu: 'Чудаки и прочие: Красный Халк (Кайл)',
    titleEn: 'Strangers & Freaks: Red Hulk (Kyle)',
    rewardRu: 'Перманентный буст максимума выносливости (+Max Stamina) + секретный финал',
    rewardEn: 'Permanent Max Stamina upgrade + secret finale encounter',
    rulesRu:
      'Во 2-м задании съешь мутировавшую клубнику Кайла (+выносливость). Чтобы открыть 2-й шаг — пощади корову и оставь Кайла в живых!',
    rulesEn:
      "Eat Kyle's mutated strawberry in mission 2 for +Max Stamina. Spare the cow & keep Kyle alive to unlock step 2!",
    tag: 'stats',
    isTimedOrMissable: true,
    steps: [
      { markerId: 918038, storeId: 'm_918038', lat: -96.3276, lng: 123.3753, labelRu: 'Старт цепочки Кайла', labelEn: 'Start Kyle Questline', hintRu: 'Найди объявление в 1-й главе и пройди задания с мутировавшей клубникой.', hintEn: "Find the flyer in Ch. 1 and complete Kyle's mutated strawberry missions." },
      { markerId: 919532, storeId: 'm_919532', lat: -116.9062, lng: 118.8782, labelRu: 'Финал Красного Халка (Миссия 3)', labelEn: 'Red Hulk Finale (Mission 3)', hintRu: 'Если оставил Кайла и корову в живых — заезжай посмотреть продолжение истории.', hintEn: 'If you spared Kyle and the cow, visit here for the hilarious follow-up.' },
    ],
  },
  {
    id: 'fireworks_eagle',
    color: '#3b82f6',
    badgeRu: 'СЕКРЕТНАЯ КАТ-СЦЕНА · 2 ШАГА',
    badgeEn: 'SECRET CUTSCENE · 2 STEPS',
    titleRu: 'Пасхалка с флагом, орланом и фейерверком',
    titleEn: 'Flag, Bald Eagle & Fireworks Easter Egg',
    rewardRu: 'Секретная патриотическая кат-сцена с фейерверком над горой',
    rewardEn: 'Secret mountaintop fireworks cutscene',
    tag: 'mystery',
    steps: [
      { markerId: 920247, storeId: 'm_920247', lat: -70.463, lng: 130.4746, labelRu: 'Забрать флаг у прохожего', labelEn: 'Take Flag from NPC', hintRu: 'Найди поблизости прохожего с флагом и забери флаг у него.', hintEn: 'Find the nearby pedestrian carrying a flag and take it.' },
      { markerId: 920248, storeId: 'm_920248', lat: -71.4409, lng: 129.7303, labelRu: 'Гнездо орлана на вершине', labelEn: 'Eagle Nest at Summit', hintRu: 'Отнеси флаг на вершину горы и положи в гнездо белоголового орлана.', hintEn: 'Bring the flag to the bald eagle nest at the mountain summit.' },
    ],
  },
];

export const QUEST_BY_ID = new Map<string, QuestDef>(
  QUEST_CHAINS.map((q) => [q.id, q]),
);

const STORE_TO_QUEST = new Map<string, { quest: QuestDef; stepIndex: number }>();
for (const q of QUEST_CHAINS) {
  q.steps.forEach((step, idx) => {
    if (!STORE_TO_QUEST.has(step.storeId)) {
      STORE_TO_QUEST.set(step.storeId, { quest: q, stepIndex: idx });
    }
  });
}

export function findQuestForStoreId(
  storeId: string,
): { quest: QuestDef; stepIndex: number } | null {
  return STORE_TO_QUEST.get(storeId) ?? null;
}

export function resolveQuestSteps(
  quest: QuestDef,
  dataset: NormalizedDataset,
): ResolvedQuestStep[] {
  return quest.steps.map((st, idx) => {
    const pt = dataset.pointByUid.get(st.storeId);
    return {
      ...st,
      stepIndex: idx,
      lat: pt?.lat ?? st.lat,
      lng: pt?.lng ?? st.lng,
      titleRu: st.labelRu || pt?.titleRu || `Шаг ${idx + 1}`,
      titleEn: st.labelEn || pt?.titleEn || `Step ${idx + 1}`,
      descRu: pt?.descRu || st.hintRu,
      descEn: pt?.descEn || st.hintEn,
      code: st.code || pt?.code,
      imgUrl: pt?.img || resolveAssetPath(st.img),
    };
  });
}
