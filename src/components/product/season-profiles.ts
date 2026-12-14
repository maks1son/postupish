import type { Opportunity } from './opportunities-data.ts'
import type { Stage } from './season-data.ts'

// Official organizer data, 2026/27. No school-grade filter is inferred from dates.
// Exact MSU registration cutoffs were checked on the individual /event/ pages.
const checkedAt = '13 декабря 2026'
const msu = 'https://olymp.msu.ru/rus/page/main/29'
const msuSchedule = `${msu}/page/grafik-provedeniya-otborochnogo-ehtapa`
const msuRules = `${msu}/page/reglament-provedeniya-olimpiady-lomonosov-v-2026-2027-uchebnom-godu`
const msuAppeals = `${msu}/page/polozhenie-ob-apellyaciyah-na-rezultaty-olimpiady-shkolnikov-lomonosov-2026-2027`
const msuEvent = (event: number) => `https://olymp.msu.ru/rus/event/${event}/`
const msuWindows = [
  ['2026-10-30', '2026-11-06', '30 октября — 6 ноября', '6 ноября'],
  ['2026-11-06', '2026-11-13', '6–13 ноября', '13 ноября'],
  ['2026-11-13', '2026-11-20', '13–20 ноября', '20 ноября'],
  ['2026-11-20', '2026-11-27', '20–27 ноября', '27 ноября'],
  ['2026-11-27', '2026-12-04', '27 ноября — 4 декабря', '4 декабря'],
] as const

// One foreign-language entry, not three applications: §3.4 allows one choice.
// Keep the original tracking id so a previously saved English entry still works.
type MsuRow = [key: string, event: number, title: string, window: 0 | 1 | 2 | 3 | 4, note?: string]
export const lomonosovProfiles: MsuRow[] = [
  ['biology', 11001, 'Биология', 1],
  ['technology', 11002, 'Высокие технологии', 4, '5–11 классы. На стыке химии, физики, математики и биологии.'],
  ['genetics', 11003, 'Генетика', 3],
  ['geography', 11004, 'География', 3],
  ['geology', 11005, 'Геология', 3],
  ['journalism', 11006, 'Журналистика', 3],
  ['english', 11007, 'Иностранный язык', 2, 'Один из трёх языков: английский, немецкий или французский.'],
  ['informatics', 11010, 'Информатика', 2],
  ['history', 11011, 'История', 0],
  ['space', 11012, 'Космонавтика', 1],
  ['literature', 11013, 'Литература', 0],
  ['math', 11014, 'Математика', 3],
  ['global', 11015, 'Международные отношения и глобалистика', 3],
  ['mechanics', 11016, 'Механика и математическое моделирование', 3],
  ['social', 11017, 'Обществознание', 2, '5–11 классы.'],
  ['state', 11018, 'Основы российской государственности', 1],
  ['politics', 11019, 'Политология', 1, '7–11 классы.'],
  ['law', 11020, 'Право', 4],
  ['business', 11021, 'Предпринимательство', 3, '8–11 классы. Пробный профиль, без уровня в перечне.'],
  ['psychology', 11022, 'Психология', 4],
  ['religion', 11023, 'Религиоведение', 4],
  ['robotics', 11024, 'Робототехника', 4, '8–11 классы.'],
  ['russian', 11025, 'Русский язык', 1],
  ['physics', 11026, 'Физика', 4, '7–11 классы.'],
  ['philosophy', 11027, 'Философия', 3],
  ['medicine', 11028, 'Фундаментальная медицина', 1],
  ['chemistry', 11029, 'Химия', 0],
  ['ecology', 11030, 'Экология', 2, '5–11 классы. В 11 классе вместо заданий можно представить экологический проект.'],
]

export const seasonProfiles: Opportunity[] = []
export const profileSchedules: Record<string, Stage[]> = {}
export const profileSources: Record<string, string[]> = {}
for (const [key, event, subject, window, note] of lomonosovProfiles) {
  const id = `lomonosov-${key}`
  const [start, end, range, lastDay] = msuWindows[window]
  const closesAt = `${end}T12:00:00+03:00`
  const source = key === 'english' ? msuSchedule : msuEvent(event)
  const finalAppeal = key === 'journalism' ? 'Показ работ финала длится 24 ч, затем есть 12 ч на апелляцию.' : 'После 72 ч показа работ финала на апелляцию есть 24 ч.'
  seasonProfiles.push({
    id, title: `Ломоносов · ${subject.toLocaleLowerCase('ru')}`, organizer: 'МГУ имени М. В. Ломоносова',
    category: 'Олимпиады', tags: [subject], mark: 'Л', tone: key === 'ecology' ? 'sage' : 'sand',
    source, sourceKind: 'organizer', checkedAt,
    description: [note, 'Для отбора нужны справка об обучении и согласия. На задания даётся одна сессия до 24 ч, но не позже конца отбора.'].filter(Boolean).join(' '),
    date: end, dateLabel: `до ${lastDay}, 12:00 МСК`,
    dateNote: `Регистрация с 24 октября до ${lastDay}, 12:00 МСК. Отбор: ${range}, с 12:00 до 12:00 МСК. На апелляцию отбора есть 24 ч с публикации баллов. Если прошёл, зарегистрируйся на финал, выбери площадку и получи лист участника не позже чем за двое суток до тура. ${finalAppeal}`,
  })
  profileSources[id] = [...new Set([source, msuSchedule, msuRules, msuAppeals, ...(key === 'english' ? [11007, 11008, 11009].map(msuEvent) : [])])]
  profileSchedules[id] = [
    { id: 'registration', title: 'Регистрация на отбор', kind: 'registration', start: '2026-10-24', end, closesAt, dateLabel: `До ${lastDay}, 12:00 МСК` },
    { id: 'qualifying', title: 'Дистанционный отбор', kind: 'round', start, end, closesAt, dateLabel: `${range}, до 12:00 МСК` },
    { id: 'preliminary', title: 'Предварительные баллы · на апелляцию 24 ч с публикации', kind: 'results', end: '2026-12-25', dateLabel: 'Не позднее 25 декабря' },
    { id: 'results', title: 'Итоги отбора и апелляций', kind: 'results', end: '2026-12-30', dateLabel: 'Не позднее 30 декабря' },
    { id: 'final', title: 'Очный финал · нужна отдельная запись за двое суток', kind: 'final', dateLabel: 'Февраль — апрель 2027 · дату уточни у МГУ' },
  ]
}

// Senior track only. The organizer's current list supersedes older spellings of
// the RSOSh entries (e.g. satellite and aerospace systems are separate profiles).
const ntoSchedule = 'https://ntcontest.ru/participants/schedule/'
const ntoSchool = 'https://ntcontest.ru/tracks/nto-school/'
type NtoRow = [
  title: string, subjects: string[], path: string, start: string, end: string,
  city: string, level?: 'II' | 'III', provisional?: boolean,
]
const ntoRows: NtoRow[] = [
  ['Автоматизация бизнес-процессов', ['Математика', 'Информатика'], 'proekt-novogo-proizvodstva/avtomatizatsiya-bisnes-protsessov/', '2027-03-15', '2027-03-20', 'Москва', 'II', true],
  ['Интеллектуальные робототехнические системы', ['Математика', 'Информатика'], 'proekt-novogo-proizvodstva/intellektualnye-robototekhnicheskie-sistemy/', '2027-02-22', '2027-02-27', 'Санкт-Петербург', 'II'],
  ['Цифровые сенсорные системы', ['Физика', 'Информатика'], 'proekt-novogo-proizvodstva/tsifrovye-sensornye-sistemy/', '2027-03-22', '2027-03-27', 'Москва (Зеленоград)'],
  ['Водные робототехнические системы', ['Физика', 'Информатика'], 'proekt-novogo-proizvodstva/vodnye-robototekhnicheskie-sistemy/', '2027-02-15', '2027-02-20', 'Владивосток'],
  ['Гибкая и молекулярная электроника', ['Химия', 'Физика'], 'proekt-novogo-proizvodstva/flexible-electronics/', '2027-04-05', '2027-04-10', 'Уфа'],
  ['Химические промтехнологии', ['Физика', 'Химия'], 'proekt-novogo-proizvodstva/khimicheskie-promtekhnologii/', '2027-04-05', '2027-04-10', 'Сургут'],
  ['Информационная безопасность', ['Математика', 'Информатика'], 'proekt-novoy-bezopasnosti/informatsionnaya-bezopasnost/', '2027-02-08', '2027-02-13', 'Москва', 'III'],
  ['Технологии беспроводной связи', ['Информатика', 'Математика'], 'proekt-novoy-bezopasnosti/tekhnologii-besprovodnoy-svyazi/', '2027-03-15', '2027-03-21', 'Москва', 'II'],
  ['Программная инженерия в финансовых технологиях', ['Математика', 'Информатика'], 'proekt-novoy-bezopasnosti/financial-engineering/', '2027-02-15', '2027-02-20', 'Санкт-Петербург', 'III'],
  ['Геномное редактирование', ['Химия', 'Биология'], 'proekt-novoy-meditsiny/genomnoe-redaktirovanie/', '2027-03-29', '2027-04-03', 'Новосибирск', 'III'],
  ['Наносистемы и химический инжиниринг', ['Физика', 'Химия'], 'proekt-novoy-meditsiny/nanosistemy-i-khimicheskiy-inzhiniring/', '2027-03-15', '2027-03-20', 'Москва', 'III'],
  ['Реабилитационная инженерия', ['Биология'], 'proekt-novoy-meditsiny/reabilitatsionnaya-inzheneriya/', '2027-03-22', '2027-03-27', 'Новосибирск'],
  ['Инженерные биологические системы', ['Химия', 'Биология'], 'proekt-novoy-sredy-zhizni/inzhenernye-biologicheskie-sistemy-agrobiotekhnologii/', '2027-03-01', '2027-03-06', 'Москва', 'III'],
  ['Урбанистика', ['Информатика', 'География'], 'proekt-novoy-sredy-zhizni/urbanistika/', '2027-03-29', '2027-04-03', 'Новосибирск'],
  ['Инженерные сети городов будущего', ['Физика', 'Информатика'], 'proekt-novoy-sredy-zhizni/ingenet/', '2027-03-29', '2027-04-03', 'Москва'],
  ['Моделирование в биотехнологиях', ['Информатика', 'Биология'], 'proekt-novoy-sredy-zhizni/biotech/', '2027-02-15', '2027-02-20', 'Владивосток'],
  ['Агроэкологический контроль', ['Информатика', 'Биология'], 'proekt-novoy-sredy-zhizni/agroekologicheskiy-kontrol/', '2027-03-29', '2027-04-03', 'Новосибирск'],
  ['Большие данные и машинное обучение', ['Математика', 'Информатика'], 'proekt-po-iskusstvennomu-intellektu/bolshie-dannye-i-mashinnoe-obuchenie/', '2027-03-01', '2027-03-06', 'Санкт-Петербург', 'III'],
  ['Искусственный интеллект', ['Математика', 'Информатика'], 'proekt-po-iskusstvennomu-intellektu/iskusstvennyy-intellekt/', '2027-03-21', '2027-03-27', 'Москва', 'II', true],
  ['Инфохимия', ['Информатика', 'Химия'], 'proekt-po-iskusstvennomu-intellektu/infokhimiya/', '2027-03-15', '2027-03-20', 'Санкт-Петербург', 'III'],
  ['Анализ данных и принятие решений', ['Информатика'], 'proekt-po-iskusstvennomu-intellektu/analiz-dannykh-i-prinyatie-resheniy/', '2027-04-05', '2027-04-10', 'Кострома'],
  ['Технологии виртуальной реальности', ['Математика', 'Информатика'], 'proekt-sozdaniya-virtualnykh-mirov/vr/', '2027-03-15', '2027-03-20', 'Санкт-Петербург', 'III'],
  ['Разработка компьютерных игр', ['Информатика', 'Математика'], 'proekt-sozdaniya-virtualnykh-mirov/razrabotka-komputernih-igr/', '2027-02-23', '2027-02-28', 'Москва', 'III'],
  ['Разработка мобильных приложений', ['Математика', 'Информатика'], 'proekt-sozdaniya-virtualnykh-mirov/mobile-apps-dev/', '2027-03-01', '2027-03-06', 'Москва', 'III'],
  ['Интеллектуальные энергетические системы', ['Математика', 'Информатика'], 'energeticheskiy-proekt/intellektualnye-energeticheskie-sistemy/', '2027-03-29', '2027-04-04', 'Новосибирск', 'III'],
  ['Ядерные технологии', ['Физика', 'Информатика'], 'energeticheskiy-proekt/yadernye-tekhnologii/', '2027-02-15', '2027-02-20', 'Москва', 'II'],
  ['Квантовый инжиниринг', ['Физика', 'Информатика'], 'energeticheskiy-proekt/kvant-ingineering/', '2027-03-22', '2027-03-27', 'Москва', 'III'],
  ['Химические источники тока', ['Физика', 'Химия'], 'energeticheskiy-proekt/khimicheskie-istochniki-toka/', '2027-04-12', '2027-04-17', 'Калининград'],
  ['Анализ космических снимков и геопространственных данных', ['Информатика', 'География'], 'kosmicheskiy-proekt/analiz-kosmicheskikh-snimkov-i-geoprostranstvennykh-dannykh/', '2027-03-01', '2027-03-06', 'Москва', 'II'],
  ['Спутниковые системы', ['Физика', 'Информатика'], 'kosmicheskiy-proekt/sputnikovye-sistemy/', '2027-03-01', '2027-03-06', 'Москва', 'III'],
  ['Аэрокосмические системы', ['Физика', 'Информатика'], 'kosmicheskiy-proekt/aerokosmicheskie-sistemy/', '2027-03-01', '2027-03-06', 'Москва', 'III'],
  ['Автономные транспортные системы', ['Физика', 'Математика', 'Информатика'], 'proekt-novogo-transporta/avtonomnye-transportnye-sistemy/', '2027-02-15', '2027-02-20', 'Москва', 'II'],
  ['Беспилотные авиационные системы', ['Физика'], 'proekt-novogo-transporta/bespilotnye-aviatsionnye-sistemy/', '2027-03-15', '2027-03-20', 'Самара', 'III'],
  ['Летающая робототехника', ['Математика', 'Информатика'], 'proekt-novogo-transporta/letayushchaya-robototekhnika/', '2027-03-08', '2027-03-13', 'Санкт-Петербург', 'III'],
]
const dayMonth = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
export const ntoProfiles = ntoRows.map(([title, subjects, path, start, end, city, level, provisional]) => {
  const first = start.slice(0, 7) === end.slice(0, 7) ? Number(start.slice(-2)) : dayMonth.format(new Date(start))
  const range = `${first}–${dayMonth.format(new Date(end))}`
  const note = `${subjects.join(', ')}. Финал: ${range} 2027, ${city}${provisional ? ' (предварительно)' : ''}.`
  return { title, subjects, start, end, city, provisional: Boolean(provisional), level, note, source: ntoSchool + path }
})

const ntoLevels = (level: 'II' | 'III') => ntoProfiles.filter(p => p.level === level).map(p => p.title).join(', ')
seasonProfiles.push({
  id: 'nto', title: 'Национальная технологическая олимпиада', organizer: 'НТО',
  category: 'Олимпиады', tags: ['Техническое творчество', 'Робототехника', 'Программирование', 'Наука'],
  description: `Старший трек: 8–11 классы и 1–2 курсы СПО после 9 класса. В заявке можно выбрать от одного до трёх профилей, общий предмет достаточно написать один раз. Перечень 2026/27, № 3. Уровень II: ${ntoLevels('II')}. Уровень III: ${ntoLevels('III')}.`,
  dateLabel: 'Финалы · февраль — апрель 2027', source: ntoSchedule, sourceKind: 'organizer', checkedAt, mark: 'НТО', tone: 'blue',
  dateNote: 'Инженерный тур по ИИ и мобильным приложениям закончился 1 ноября, по остальным профилям первый этап шёл до 3 ноября. На втором этапе задания с ручной проверкой сдавали до 7 декабря, с автоматической до 11 декабря. Даты и город финала зависят от профиля. Уточни допуск и расписание в кабинете «Таланта».',
})
profileSources.nto = [
  ntoSchedule, ntoSchool, 'https://ntcontest.ru/participants/1st-stage-guide/',
  'https://ntcontest.ru/about/news/23-profilya-NTO-voshli-v-perechen-RSOSH/',
]
// Never put all 34 finals in a student's calendar just for tracking the
// umbrella registration. Finals and provisional status are on each profile.
profileSchedules.nto = [
  { id: 'registration', kind: 'registration', title: 'Запись на старший трек', start: '2026-08-26', end: '2026-11-03', dateLabel: '26 августа — 3 ноября' },
  { id: 'qualifying', kind: 'round', title: 'Индивидуальный отбор', start: '2026-09-17', end: '2026-11-03', dateLabel: '17 сентября — 3 ноября · инженерный тур ИИ и приложений до 1 ноября' },
  { id: 'team', kind: 'round', title: 'Командный отбор', start: '2026-11-10', end: '2026-12-11', dateLabel: 'С 10 ноября · до 7 или 11 декабря по типу проверки' },
  { id: 'final', kind: 'final', title: 'Финал по приглашению', dateLabel: 'Февраль — апрель 2027 · смотри профиль' },
]
