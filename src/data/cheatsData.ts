import { resolveAssetPath } from '../config/assets';

export type CheatCategory =
  | 'money_police'
  | 'player'
  | 'weapons'
  | 'chaos'
  | 'world'
  | 'vehicles'
  | 'filters';

export type CheatDifficulty = 'easy' | 'medium' | 'grind';
export type CheatPlatform = 'ps5' | 'xbox' | 'pc';
export type CheatArrow = 'U' | 'D' | 'L' | 'R';

export interface CheatCategoryMeta {
  id: CheatCategory;
  ru: string;
  en: string;
  color: string;
}

export interface CheatItem {
  id: string;
  storeId: string;
  combo: string;
  arrows: CheatArrow[];
  category: CheatCategory;
  difficulty: CheatDifficulty;
  featured?: boolean;
  titleRu: string;
  titleEn: string;
  unlockRu: string;
  unlockEn: string;
  img?: string;
}

export const CHEAT_CATEGORIES: CheatCategoryMeta[] = [
  { id: 'money_police', ru: 'Деньги и полиция', en: 'Money & Police', color: '#10b981' },
  { id: 'player', ru: 'Персонаж', en: 'Player', color: '#00f0ff' },
  { id: 'weapons', ru: 'Оружие', en: 'Weapons', color: '#ff2a6d' },
  { id: 'chaos', ru: 'Хаос и фан', en: 'Chaos', color: '#f97316' },
  { id: 'world', ru: 'Мир и время', en: 'World & Time', color: '#38bdf8' },
  { id: 'vehicles', ru: 'Транспорт', en: 'Vehicles', color: '#ffb703' },
  { id: 'filters', ru: 'Видеофильтры', en: 'Filters', color: '#a855f7' },
];

export const PLATFORM_INFO: Record<
  CheatPlatform,
  { label: string; hintRu: string; hintEn: string; prepRu: string; prepEn: string }
> = {
  ps5: {
    label: 'PS5',
    hintRu: '↑ (Телефон) → Удерживайте L1 + R1 и вводите стрелки крестовины (D-Pad)',
    hintEn: '↑ (Phone) → Hold L1 + R1 and press D-Pad arrows',
    prepRu: 'ЗАЖМИТЕ L1 + R1...',
    prepEn: 'HOLD L1 + R1...',
  },
  xbox: {
    label: 'Xbox',
    hintRu: '↑ (Телефон) → Удерживайте LB + RB и вводите стрелки крестовины (D-Pad)',
    hintEn: '↑ (Phone) → Hold LB + RB and press D-Pad arrows',
    prepRu: 'ЗАЖМИТЕ LB + RB...',
    prepEn: 'HOLD LB + RB...',
  },
  pc: {
    label: 'PC',
    hintRu: '↑ (Телефон) → Удерживайте Tab + Q и нажимайте стрелки на клавиатуре',
    hintEn: '↑ (Phone) → Hold Tab + Q and press arrow keys',
    prepRu: 'ЗАЖМИТЕ Tab + Q...',
    prepEn: 'HOLD Tab + Q...',
  },
};

type RawCheat = [
  string, // combo
  CheatCategory,
  CheatDifficulty,
  boolean, // featured
  string, // titleRu
  string, // titleEn
  string, // unlockRu
  string, // unlockEn
  string?, // optional vehicle slug img
];

const RAW_CHEATS: RawCheat[] = [
  // money_police (3)
  ['URDLULDR', 'money_police', 'medium', true, 'Мгновенные $250 000', 'Instant $250,000', 'Заработайте $250 000 на сбыте краденого', 'Make $250,000 from fenced goods'],
  ['LDRDURU', 'money_police', 'grind', false, 'Повысить уровень розыска', 'Raise Wanted Level', '50 раз сбросьте 3-звёздочный розыск', 'Lose a 3-star wanted level 50 times'],
  ['LDRDUDU', 'money_police', 'medium', false, 'Повысить уровень интереса (Heat)', 'Raise Heat Level', '25 раз сбросьте 3-звёздочный розыск', 'Lose a 3-star wanted level 25 times'],

  // player (4)
  ['DUUDUDUDUU', 'player', 'grind', true, 'Суперпрыжок 10× (без урона)', '10x Super Jump (No Fall DMG)', '50 прыжков ≥15 м через разводной мост в авто', 'Jump a vehicle 15m+ over a drawbridge 50 times'],
  ['DUUDUDUDUR', 'player', 'medium', true, 'Бесконечная концентрация', 'Infinite Focus', '100 убийств выстрелом в голову', 'Get 100 headshot kills on enemies'],
  ['DUUUUUUUD', 'player', 'easy', false, 'Иммунитет к падению', 'No Fall Damage', 'Выживите 20 раз после падения с 12 м', 'Survive a freefall from 12m 20 times'],
  ['ULRUULRULR', 'player', 'easy', false, 'Мгновенное опьянение пары', 'Instant Drunk (Jason & Lucia)', 'Потратьте $2 500 на алкоголь', 'Spend $2,500 on alcohol'],

  // weapons (9)
  ['DURDLLUDDU', 'weapons', 'grind', true, 'Бесконечные патроны (без перезарядки)', 'Infinite Ammo (No Reload)', '25 золотых медалей на стрельбищах', 'Win 25 gold medals at shooting ranges'],
  ['DURDLLUDDD', 'weapons', 'medium', false, 'Бесконечный боезапас', 'Infinite Ammo', '25 медалей ≥ серебра на стрельбищах', 'Win 25 silver+ medals at shooting ranges'],
  ['DURDLLUUDL', 'weapons', 'easy', false, 'Максимум всех патронов', 'Refill Max Ammo', '25 медалей ≥ бронзы на стрельбищах', 'Win 25 bronze+ medals at shooting ranges'],
  ['RULURULUL', 'weapons', 'grind', true, 'Всё взрывное оружие', 'All Explosive Weapons', 'Бросьте 100 гранат', 'Throw 100 grenades'],
  ['DURDLDURDL', 'weapons', 'grind', true, 'Взрывной дробовик Shortstraw', 'Explosive Shortstraw Shotgun', 'Поразите 100 врагов взрывами', 'Hit 100 enemies with explosive damage'],
  ['DURDLDURDD', 'weapons', 'medium', true, 'Зажигательные боеприпасы', 'Incendiary Ammo', 'Нанесите урон 100 врагам огнём', 'Burn 100 enemies with fire damage'],
  ['RULURULUU', 'weapons', 'grind', false, 'Ракетница Hauners H-AT', 'Hauners H-AT Launcher', 'Взорвите 100 единиц транспорта', 'Blow up 100 vehicles'],
  ['DULUUUUUDD', 'weapons', 'grind', false, 'Бронежилет в снаряжении', 'Body Armor', 'Завершите 100 тренировок', 'Complete 100 workouts'],
  ['RULURULUR', 'weapons', 'medium', false, 'Парашют', 'Parachute', '50 бейсджампов с высоты ≥91,5 м', 'Complete 50 skydives/base jumps from 91.5m+'],

  // chaos (4)
  ['DULLRDDUD', 'chaos', 'medium', true, 'Супер-удар и отбрасывающие пули', 'Super Punch & Launch Bullets', '100 врагов в ближнем бою', 'KO or kill 100 enemies in melee'],
  ['DULLRDLUD', 'chaos', 'easy', true, 'Таран с подбросом машин', 'Vehicle Ram Launch', 'Сбейте 25 врагов транспортом', 'Kill 25 enemies with a vehicle'],
  ['DULLRDDUL', 'chaos', 'grind', false, 'Взрывающиеся бутылки', 'Exploding Bottles', 'Бросьте 100 коктейлей Молотова', 'Throw 100 molotovs'],
  ['DULLRDDUR', 'chaos', 'easy', false, 'Взрывающиеся спортивные мячи', 'Exploding Sports Balls', 'Поразите 20 врагов взрывчаткой', 'Hit 20 enemies with explosive damage'],

  // world (3)
  ['DRUDRUR', 'world', 'medium', true, 'Сменить погоду', 'Change Weather', 'Откройте всю карту Леониды', 'Reveal the entire map'],
  ['DRUDRUU', 'world', 'easy', false, 'Перемотать время вперёд', 'Advance Time of Day', 'Найдите 10 коллекционных часов', 'Find 10 collectible watches'],
  ['DRUDRUL', 'world', 'medium', false, 'Остановить время суток', 'Pause Time of Day', 'Найдите 20 коллекционных часов', 'Find 20 collectible watches'],

  // vehicles (23)
  ['RDDRDRRL', 'vehicles', 'grind', true, 'Бесконечное нитро и топливо', 'Infinite Nitrous & Fuel', 'Выполните 50 каскадёрских прыжков', 'Complete 50 stunt jumps'],
  ['RDDRDRRD', 'vehicles', 'medium', true, 'Полный ремонт транспорта', 'Full Vehicle Repair', '10 побед в гонках (Gellhorn, Mud Club, Boone)', '1st place in 10 races across Leonida'],
  ['LURDLRLU', 'vehicles', 'grind', true, 'Танк Hauners Rhino', 'Hauners Rhino Tank', 'Все испытания на выживание', 'Complete all survival challenges'],
  ['LURDLUUD', 'vehicles', 'grind', true, 'Истребитель Hauners P-996 LAZER', 'Hauners P-996 LAZER', 'Выполните все испытания игры', 'Complete all challenges'],
  ['LURDLRUR', 'vehicles', 'grind', true, 'Суперкар Progen Emerus', 'Progen Emerus', 'Все транспортные испытания', 'Complete all vehicle challenges', 'black-widow-emerus'],
  ['LURDLRUU', 'vehicles', 'grind', false, 'Гиперкар Truffade Thrax', 'Truffade Thrax', 'Все шопинг-испытания', 'Complete all shopping challenges', 'andrew-nodes-thrax'],
  ['LURDLRUL', 'vehicles', 'grind', false, 'Спорткар Bravado Banshee', 'Bravado Banshee', 'Все боевые испытания', 'Complete all combat challenges', 'banshee'],
  ['LURDLRLR', 'vehicles', 'grind', false, "Маслкар '65 Vapid Dominator", "'65 Vapid Dominator", 'Все фитнес-испытания', 'Complete all fitness challenges', 'anarchist-dominator'],
  ['LURDLUUR', 'vehicles', 'easy', false, 'Вертолёт Nagasaki Sea Sparrow', 'Nagasaki Sea Sparrow', '5 испытаний исследования мира', 'Complete 5 exploration challenges', 'sea-sparrow'],
  ['LURDLUUU', 'vehicles', 'easy', false, 'Самолёт Lapwing Mallard', 'Lapwing Mallard', '5 транспортных испытаний', 'Complete 5 vehicle challenges', 'blazing-mallard'],
  ['LURDLLUU', 'vehicles', 'grind', false, 'Спортбайк Nagasaki Carbon RS', 'Nagasaki Carbon RS', 'Все испытания исследования мира', 'Complete all exploration challenges', 'hung-carbon-rs'],
  ['LURDLLUD', 'vehicles', 'grind', false, 'Чоппер Western Zombie Bobber', 'Western Zombie Bobber', 'Все преступные испытания', 'Complete all criminal challenges', 'malibu-zombie-bobber'],
  ['LURDLLRU', 'vehicles', 'easy', false, 'Кроссовый Maibatsu Sanchez', 'Maibatsu Sanchez', '5 преступных испытаний', 'Complete 5 criminal challenges', 'royal-sanchez'],
  ['LURDLLUL', 'vehicles', 'easy', false, 'Скутер Maibatsu Boomazoom', 'Maibatsu Boomazoom', '5 шопинг-испытаний', 'Complete 5 shopping challenges', 'independence-boomazoom'],
  ['LURDLLUR', 'vehicles', 'easy', false, 'Велосипед Tuff BMX', 'Tuff BMX', '5 фитнес-испытаний', 'Complete 5 fitness challenges', 'immortal-bmx'],
  ['LURDLDUU', 'vehicles', 'easy', false, 'Катер Speeder 700 GT', 'Speeder 700 GT', '5 боевых испытаний', 'Complete 5 combat challenges'],
  ['LURDLDUR', 'vehicles', 'easy', false, 'Аэролодка Airboat 09', 'Airboat 09', '5 испытаний на выживание', 'Complete 5 survival challenges', 'big-game-airboat'],
  ['LURDLDUD', 'vehicles', 'medium', false, 'Надувной фламинго', 'Inflatable Flamingo', 'Уничтожьте 50 кокаиновых фламинго', 'Destroy 50 cocaine flamingos'],
  ['LURDLRUD', 'vehicles', 'grind', false, 'Гольф-кар Brimstone Golfer', 'Brimstone Golfer', 'Все спортивные испытания', 'Complete all sports challenges', 'brimstone-golfer'],
  ['LURDLRRD', 'vehicles', 'easy', false, 'Бульдозер HVY Bulldozer', 'HVY Bulldozer', 'Найдите бульдозер в меню «Прогресс»', 'Discover HVY Bulldozer in Progress'],
  ['LURDLRRL', 'vehicles', 'easy', false, 'Такси Vapid Stanier G2', 'Vapid Stanier G2 Taxi', '5 спортивных испытаний', 'Complete 5 sports challenges', 'stanier'],
  ['LURDLRRR', 'vehicles', 'easy', false, 'Скорая Interstate Ambulance', 'Interstate Ambulance', 'Найдите скорую в меню «Прогресс»', 'Discover Interstate Ambulance in Progress'],
  ['LURDLRRU', 'vehicles', 'easy', false, 'Пожарная MTL Pumper', 'MTL Pumper Fire Truck', 'Найдите пожарную в меню «Прогресс»', 'Discover MTL Pumper in Progress'],

  // filters (16)
  ['DDURRULLUL', 'filters', 'medium', false, 'Неоновые искры', 'Neon Highlights', 'Все 16 авто Girlypop', 'Discover all 16 Girlypop Vehicles'],
  ['DDURRULLUU', 'filters', 'medium', false, 'Золотой широкоформат', 'Golden Widescreen', '4 часа, держась за руки', 'Spend 4 hours holding hands'],
  ['DDURRULLLR', 'filters', 'grind', false, 'Цветной ЭЛТ-телевизор', 'Color CRT TV', 'Ограбьте 50 магазинов с партнёром', 'Rob 50 stores with your partner'],
  ['DDURRULLRU', 'filters', 'easy', false, 'Чёрно-белый ЭЛТ-телевизор', 'B&W CRT TV', 'Найдите Ridgway', 'Discover the Ridgway', 'ridgway'],
  ['DDURRULLRD', 'filters', 'grind', false, 'VHS / Видеокассета', 'Videotape Filter', '50 активностей с партнёром', 'Complete 50 activities with your partner'],
  ['DDURRULLLD', 'filters', 'medium', false, 'Пиксельный мир', 'Pixelated Filter', 'Заработайте $250 000 на коллекционках', 'Make $250,000 selling collectibles'],
  ['DDURRULLLU', 'filters', 'grind', false, 'Рыбий глаз (Fisheye)', 'Fisheye Lens', 'Поймайте 100 рыб', 'Catch 100 fish'],
  ['DDURRULLUD', 'filters', 'medium', false, 'Стеноп (Pinhole Camera)', 'Pinhole Camera', '25 операций банд с партнёром', 'Clear 25 gang operations with partner'],
  ['DDURRULLLL', 'filters', 'grind', false, 'Красно-оранжевое марево', 'Red/Orange Heat Haze', 'Угоните 100 полицейских авто', 'Steal 100 cop vehicles'],
  ['DDURRULLDD', 'filters', 'medium', false, 'Фиолетово-жёлтые искры', 'Purple & Yellow Sparkles', '24 карточки Vice City Flamingos', 'Find all 24 Vice City Flamingos cards'],
  ['DDURRULLUR', 'filters', 'medium', false, 'Белый мир с искрами', 'White Sparkles', 'Отсканируйте обломки через WAiNK', 'Scan all space debris with WAiNK'],
  ['DDURRULLRR', 'filters', 'easy', false, 'Тёмный дым по всему миру', 'Murky Smoke World', 'Найдите Vamos Марты в «Прогресс»', "Discover Martha's Vamos in Progress", 'vamos'],
  ['DDURRULLDL', 'filters', 'grind', false, 'Размытие и быстрые облака', 'Motion Blur & Fast Clouds', 'Завершите 50 медитаций', 'Complete 50 meditations'],
  ['DDURRULLDR', 'filters', 'medium', false, 'Яркий суженный кадр', 'Vivid Narrow Frame', '8 часов рядом с партнёром', 'Spend 8 hours with your partner'],
  ['DDURRULLDU', 'filters', 'medium', false, 'Размытие и искажение', 'Blurred Distorted', '6 минут с 6-звёздочным розыском', 'Survive 6 minutes at 6-star wanted'],
  ['DDURRULLRL', 'filters', 'grind', false, 'Перевёрнутый чёрный мир', 'Upside-Down Black World', 'Заработайте $500 000 на продаже авто', 'Make $500,000 selling vehicles'],
];

export const CHEATS_LIST: CheatItem[] = RAW_CHEATS.map(
  ([combo, category, difficulty, featured, titleRu, titleEn, unlockRu, unlockEn, slug]) => ({
    id: combo.toLowerCase(),
    storeId: `ch_${combo}`,
    combo,
    arrows: combo.split('') as CheatArrow[],
    category,
    difficulty,
    featured,
    titleRu,
    titleEn,
    unlockRu,
    unlockEn,
    img: slug ? resolveAssetPath(`/gta6/vehicles/${slug}.webp`) : undefined,
  }),
);
