/**
 * Organizer supplements, season 2026/27. See docs/season-eligibility-sources.md.
 * Keyed by application id / exact profile name, NEVER by an interest tag,
 * organizer name alone, a competition's level or an admission benefit.
 * No range here means “not checked”, not “open to all”.
 */
export type Band = { min: number; max: number; label: string }
export function band(min: number, max = 11, label?: string): Band {
  return { min, max, label: label ?? (min === max ? min + ' класс' : min + '–' + max + ' классы') }
}

const withCollege = (min: number) => band(min, 11, min + '–11 классы и СПО')
const withTwoCourses = (min: number) => band(min, 11, min + '–11 классы и 1–2 курсы СПО')
const innopolis = band(7, 11, '7–11 (12) классы и 1–2 курсы СПО · до 19 лет включительно')
export const eventBands: Readonly<Record<string, Band>> = {
  gazprom: band(8, 11, '8–11 классы и 1–2 курсы СПО после 9 класса'),
  nto: band(8, 11, '8–11 классы и 1–2 курсы СПО после 9 класса'),
  euler: band(1, 8, 'До 8 класса включительно'),
  // DANO's public first round is open to everyone. Subsequent rounds
  // have a separate rule and require an invitation.
  'hse-data': band(1, 11, 'Первый тур открыт всем · задания за 9–11 классы'),
  mission: band(8),
  vsesibir: band(7),
  talent: band(1, 11, 'Школьники любого возраста'),
  'herzen-geography': band(8, 11, 'Уровень заданий: 8–11 классы'),
  'herzen-languages': band(8, 11, 'Уровень заданий: 8–11 классы'),
  physics: band(7),
  izumrud: withCollege(8),
  polytech: band(8),
  'lomonosov-english': band(5), // One of three languages, not three registrations.
  'lomonosov-math': band(5),
  'lomonosov-mechanics': band(7),
  'lomonosov-journalism': band(5),
  'lomonosov-history': band(5),
  'lomonosov-geology': band(5),
  'lomonosov-biology': band(5),
  'lomonosov-genetics': band(9),
  'lomonosov-space': band(5),
  'bauman-physics': band(8),
  'bauman-informatics': band(8),
  'bauman-graphics': band(8),
  'mos-philology': band(7, 11, '7–11 классы и 1–2 курсы СПО'),
  'mipt-informatics': band(7),
  'innopolis-math': innopolis,
  'innopolis-informatics': innopolis,
  'innopolis-security': innopolis,
  'innopolis-ai': innopolis,
  'innopolis-robotics': innopolis,

  // Directory rows are reference material. A grade is not an open application.
  'rsosh-4': band(9),
  'rsosh-5': withCollege(8),
  'rsosh-8': band(9),
  'rsosh-10': band(11, 11, 'Задания за 11 класс'),
  'rsosh-13': band(9),
  'rsosh-15': band(8),
  'rsosh-18': withCollege(7),
  'rsosh-20': band(7),
  'rsosh-23': withCollege(8),
  'rsosh-27': band(1),
  'rsosh-28': band(4),
  'rsosh-30': withCollege(6),
  'rsosh-31': withCollege(7),
  'rsosh-32': band(5, 11, '5–11 классы и СПО в области искусств'),
  'rsosh-34': band(9),
  'rsosh-36': band(7),
  'rsosh-41': band(8, 11, 'Финал: 8–11 классы и СПО'),
  'rsosh-44': withCollege(9),
  'rsosh-45': band(4),
  'rsosh-46': band(8),
  'rsosh-49': band(8),
  'rsosh-50': band(9),
  'rsosh-54': band(8),
  'rsosh-56': band(8),
  'rsosh-57': band(10, 11, 'Отбор в 10 классе · основной этап в 11-м'),
  'rsosh-58': band(8, 11, 'Задания для 8–11 классов'),
  'rsosh-59': band(6, 11, 'Задания для 6–11 классов'),
}

// For HSE/SPbU the per-profile declarations live in season-taxonomy.
// The RANEPA note describes award groups, not a continuous global age
// rule; only financial literacy also has exercises for grades 6 and 7.
export const profileBands: Readonly<Record<string, Record<string, Band>>> = {
  ranepa: {
    'Финансовая грамотность': band(6), 'Экономика': band(8), 'Обществознание': band(8),
    'Политология': band(8), 'История': band(8), 'Филология': band(8),
    'Иностранный язык': band(8), 'Журналистика': band(8),
  },
  zvezda: {
    'Естественные науки': band(6),
    'Техника и технологии': withTwoCourses(7),
  },
  itmo: {
    'Математика': band(5, 11, '5–11 классы и 1–2 курсы СПО · в 5–6 классе задания за 7'),
    'Информатика': band(5, 11, '5–11 классы и 1–2 курсы СПО · в 5–6 классе задания за 7'),
    'Физика': withCollege(7), 'Научно-технический': band(9),
  },
  sechenov: { 'Биология': withCollege(5), 'Химия': withCollege(8) },
  rosatom: { 'Математика': band(7), 'Физика': band(7), 'Информатика': band(9) },
  'rsosh-2': { 'Гуманитарные и социальные науки': withCollege(7), 'Экономика': withCollege(7) },
  'rsosh-1': { 'Рисунок': band(6), 'Живопись': band(6), 'Композиция': band(6), 'Черчение': band(9) },
  'rsosh-21': { 'Компьютерная безопасность': band(8), 'Математика и криптография': band(9) },
  'rsosh-22': { 'Иностранный язык': band(9), 'Русский язык': band(9), 'Физика': band(9) },
  'rsosh-24': {
    'География': withTwoCourses(5), 'Геология': withTwoCourses(5), 'Химия': withTwoCourses(7),
  },
  'rsosh-29': { 'Математика': band(11) },
  'rsosh-55': { 'Математика': band(6), 'Физика': band(7), 'Химия': band(8) },
  'rsosh-60': {
    'Математика': band(2), 'Информатика': band(2), 'Химия': band(8), 'Физика': band(7),
  },
}

export const stageBands: Readonly<Record<string, Record<string, Band>>> = {
  'rsosh-28': { regional: band(5), final: band(7) },
  'rsosh-57': { registration: band(10, 10), qualifying: band(10, 10), main: band(11), final: band(11) },
  'rsosh-58': { final: band(11) },
  'rsosh-59': { final: band(10) },
  'mos-astronomy': { final: band(7), 'final-practical': band(8) },
  'hse-data': { 'round-two': withCollege(9), 'final-tasks': withCollege(9), 'final-project': withCollege(9) },
  'mipt-math': { 'onsite-results': band(11) },
  'mipt-physics': { 'onsite-results': band(11) },
}

// A younger student is allowed to try a more advanced paper. This is not
// evidence that they selected that paper or passed the preceding stage.
type Younger = { from: number; note: string }
const older = (from: number, note: string): Younger => ({ from, note })
const forEight = older(5, 'Ученики 5–7 классов могут выполнить задания за 8 класс.')
export const youngerEntries: Readonly<Record<string, Younger>> = {
  'mos-arabic': older(5, 'В 5–6 классе можно выбрать задания за любой класс с 7 по 11.'),
  'mos-chemistry': older(6, 'В 6–7 классе можно выполнить задания за 8 класс.'),
  'mos-engineering': forEight,
  'mos-it': forEight,
  'mos-research': forEight,
  'mos-geography': older(1, 'Можно выбрать задания за любой класс с 6 по 11.'),
  'mos-informatics': older(1, 'Младшие могут выбрать задания за 6–9 классы.'),
  'mos-informatics-senior': older(1, 'Для старшего потока нужно выбрать задания за 10 или 11 класс.'),
  'mos-law': older(1, 'Можно выступать за любой класс с 8 по 11.'),
  'mos-linguistics': older(1, 'Младшие могут выступать за 8 класс.'),
  'mos-physics': older(1, 'Младшие могут выступать за 7 класс.'),
  'mos-astronomy': older(1, 'В 1–4 классах можно выступать за 5 класс.'),
  'mos-statistics': older(1, 'Можно выбрать задания за любой класс с 7 по 11.'),
  'mos-design': older(6, 'Уточни у организатора, можно ли выбрать задания на класс старше.'),
  'mos-technology': older(6, 'Уточни у организатора, можно ли выбрать задания на класс старше.'),
  'mos-art': older(1, 'Можно выбрать задания для старшей группы. Уточни условия своей номинации.'),
  'mos-philology': older(5, 'В 5–6 классе можно выполнить задания за 7 класс.'),
}

// One account, one common deadline, but six distinct admission decisions.
export const gazpromFinalProfiles: Readonly<Record<string, string>> = {
  'final-math': 'Математика',
  'final-physics': 'Физика',
  'final-chemistry': 'Химия',
  'final-informatics': 'Информационные и коммуникационные технологии',
  'final-economics': 'Экономика',
  'final-engineering': 'Инженерное дело',
}
