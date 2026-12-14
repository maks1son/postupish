import type { Opportunity } from './opportunities-data'
import type { Stage } from './season-data'

type CatalogEntry = Omit<Opportunity, 'category'> & { stages?: Stage[] }
const entries: CatalogEntry[] = [
  {
    id: 'sechenov', title: 'Сеченовская олимпиада', organizer: 'Сеченовский Университет',
    tags: ['Биология', 'Химия', 'Медицина'], description: 'Биология и химия для будущих медиков.',
    date: '2026-11-10', dateLabel: '10–30 нояб.', dateNote: 'Отбор: с 10 ноября, 00:01, до 30 ноября, 23:59 МСК. Регистрация завершилась 29 октября.',
    source: 'https://www.sechenov.ru/univers/structure/institute/institut-profilnogo-obucheniya-impuls/otdel-organizatsii-i-provedeniya-olimpiad-konferen/vserossiyskaya-sechenovskaya-olimpiada-shkolnikov/', mark: 'СУ', tone: 'sage',
    stages: [
      { id: 'registration', title: 'Регистрация', start: '2026-10-01', end: '2026-10-29', dateLabel: '1–29 октября', kind: 'registration' },
      { id: 'qualifying', title: 'Отборочный этап', start: '2026-11-10', end: '2026-11-30', dateLabel: '10–30 ноября', kind: 'round' },
    ],
  },
  {
    id: 'bauman-math', title: 'Шаг в будущее · математика', organizer: 'МГТУ имени Н. Э. Баумана',
    tags: ['Математика'], description: 'Математический профиль олимпиады «Шаг в будущее».',
    date: '2026-11-08', dateLabel: 'до 8 нояб.', dateNote: 'Регистрация на математику до 8 ноября включительно. У других профилей свои сроки.',
    source: 'https://olymp.bmstu.ru/ru/FAQ', mark: 'ШБ', tone: 'blue',
    stages: [
      { id: 'registration', title: 'Регистрация', end: '2026-11-08', dateLabel: 'До 8 ноября', kind: 'registration' },
      { id: 'qualifying', title: 'Очный отбор · дату назначает площадка', start: '2026-11-16', end: '2026-11-22', dateLabel: '16–22 ноября', kind: 'round' },
    ],
  },
  {
    id: 'gazprom', title: 'Олимпиада школьников «Газпром»', organizer: 'ПАО «Газпром» и вузы-партнёры',
    tags: ['Математика', 'Химия', 'Информатика', 'Экономика', 'Техническое творчество'], description: 'Предметные и инженерные направления.',
    date: '2027-01-15', dateLabel: 'отбор до 15 янв.', checkedAt: '14 декабря 2026',
    dateNote: '8–11 классы и СПО после 9 класса. В СПО — только 1–2 курсы. Шесть профилей, одна регистрация. До 15 января — отдельная работа по каждому выбранному профилю. Класс участия сохраняется до финала. Допуск и выбор площадки — по профилю.',
    source: 'https://gazprom.etu.ru/#/schedule', mark: 'Г', tone: 'blue',
    stages: [
      { id: 'registration', title: 'Регистрация', start: '2026-10-10', end: '2027-01-15', dateLabel: '10 октября — 15 января', kind: 'registration' },
      { id: 'qualifying', title: 'Отбор · отдельная работа по каждому профилю', start: '2026-11-01', end: '2027-01-15', dateLabel: '1 ноября — 15 января', kind: 'round' },
      { id: 'final-engineering', title: 'Финал · инженерное дело', start: '2027-01-30', dateLabel: '30 января', kind: 'final' },
      { id: 'final-chemistry', title: 'Финал · химия', start: '2027-01-31', dateLabel: '31 января', kind: 'final' },
      { id: 'final-economics', title: 'Финал · экономика', start: '2027-02-06', dateLabel: '6 февраля', kind: 'final' },
      { id: 'final-informatics', title: 'Финал · ИКТ', start: '2027-02-20', dateLabel: '20 февраля', kind: 'final' },
      { id: 'final-physics', title: 'Финал · физика', start: '2027-02-21', dateLabel: '21 февраля', kind: 'final' },
      { id: 'final-math', title: 'Финал · математика', start: '2027-02-28', dateLabel: '28 февраля', kind: 'final' },
    ],
  },
  {
    id: 'herzen-pedagogy', title: 'Герценовская · образование и педагогика', organizer: 'РГПУ имени А. И. Герцена',
    tags: ['Педагогика', 'Психология'], description: 'Профиль для тех, кому интересно образование.',
    date: '2027-01-31', dateLabel: 'отбор до 31 янв.', dateNote: 'Отборочный этап с 16 октября по 31 января. Правила регистрации — у организатора.',
    source: 'https://www.herzen.spb.ru/abiturients/olimpiady/olimp-rsosh/pedagogy/index.php', mark: 'РГ', tone: 'sand',
    stages: [{ id: 'qualifying', title: 'Отборочный этап', start: '2026-10-16', end: '2027-01-31', dateLabel: '16 октября — 31 января', kind: 'round' }],
  },
  {
    id: 'lomonosov-ecology', title: 'Ломоносов · экология', organizer: 'МГУ имени М. В. Ломоносова',
    tags: ['Экология', 'Биология'], description: 'Экологический профиль «Ломоносова» с отдельной регистрацией.',
    date: '2026-11-20', dateLabel: 'до 20 нояб.', dateNote: 'Регистрация с 24 октября до 20 ноября, 12:00. Отбор — с 13 по 20 ноября, до 12:00 МСК. Организатор рекомендует зарегистрироваться минимум за сутки до закрытия.',
    source: 'https://olymp.msu.ru/rus/event/forum/thread/4206/list', mark: 'Э', tone: 'sage',
    stages: [
      { id: 'registration', title: 'Регистрация на экологию', start: '2026-10-24', end: '2026-11-20', closesAt: '2026-11-20T12:00:00+03:00', dateLabel: 'До 20 ноября, 12:00 МСК', kind: 'registration' },
      { id: 'qualifying', title: 'Отборочный этап', start: '2026-11-13', end: '2026-11-20', closesAt: '2026-11-20T12:00:00+03:00', dateLabel: '13–20 ноября, до 12:00 МСК', kind: 'round' },
    ],
  },
]

for (const [id, subject, tag, mark] of [
  ['physics', 'физика', 'Физика', 'Ф'],
  ['informatics', 'информатика', 'Информатика', 'ИТ'],
  ['graphics', 'моделирование и графика', 'Дизайн', 'КМ'],
]) {
  const graphics = id === 'graphics'
  entries.push({
    id: `bauman-${id}`, title: `Шаг в будущее · ${subject}`, organizer: 'МГТУ имени Н. Э. Баумана',
    tags: graphics ? [tag, 'Техническое творчество'] : [tag],
    description: graphics ? 'Математика очно и онлайн-тест по черчению и моделированию.' : 'Дистанционный отбор в две волны.',
    date: '2026-12-05', dateLabel: '5–7 дек.',
    dateNote: graphics ? 'Математика — 16–22 ноября; вторая волна черчения — 5–7 декабря. Точные условия записи проверь у организатора.' : 'Вторая волна отбора — 5–7 декабря. Запись на волну — до её начала.',
    source: 'https://olymp.bmstu.ru/ru/FAQ', mark, tone: graphics ? 'sand' : 'blue',
    stages: [
      ...(graphics ? [{ id: 'math', title: 'Математика · очная площадка', start: '2026-11-16', end: '2026-11-22', dateLabel: '16–22 ноября', kind: 'round' as const }] : []),
      { id: 'qualifying-2', title: graphics ? 'Черчение · вторая волна' : 'Вторая волна отбора', start: '2026-12-05', end: '2026-12-07', dateLabel: '5–7 декабря', kind: 'round' },
    ],
  })
}

type Profile = [id: string, title: string, organizer: string, tags: string[], source: string, mark: string, tone: string, description: string]
const profiles: Profile[] = [
  ['plekhanov', 'Плехановская олимпиада школьников', 'РЭУ имени Г. В. Плеханова', ['Экономика', 'Финансовая грамотность'], 'https://www.rea.ru/pk/entrant/posh', 'РЭУ', 'sand', 'Девять профилей. Выбери направление на странице сезона.'],
  ['ranepa', 'Олимпиада школьников РАНХиГС', 'Президентская академия', ['Обществознание', 'История', 'Экономика', 'Иностранные языки'], 'https://olymp.ranepa.ru/', 'РА', 'sand', 'Многопрофильная олимпиада Президентской академии.'],
  ['itmo', 'Олимпиада школьников ИТМО', 'Университет ИТМО', ['Техническое творчество', 'Наука'], 'https://olymp.itmo.ru/', 'ИТ', 'blue', 'Научно-технический профиль и требования сезона 2026/27.'],
  ['rosatom', 'Росатом', 'НИЯУ МИФИ', ['Математика', 'Физика'], 'https://olymp.mephi.ru/rosatom/about', 'Р', 'sage', 'Олимпиада по математике и физике. Расписание зависит от предмета и площадки.'],
  ['mission', 'Миссия выполнима. Твоё призвание — финансист!', 'Финансовый университет', ['Экономика', 'Финансовая грамотность', 'История', 'Обществознание', 'Иностранные языки'], 'https://www.fa.ru/for-applicants/olympiads/mission/', 'ФУ', 'sand', 'Предметная олимпиада Финансового университета.'],
  ['izumrud', 'Изумруд', 'УрФУ', ['Математика', 'Информатика'], 'https://dovuz.urfu.ru/olymps/izumrud', 'И', 'sage', 'Многопрофильная олимпиада Уральского федерального университета.'],
  ['zvezda', 'Инженерная олимпиада «Звезда»', 'ЮУрГУ и партнёры', ['Техническое творчество', 'Инженерные системы'], 'https://zv.susu.ru/index.php/mnogoprofilnaya-inzhenernaya-olimpiada-zvezda/otborochnyj-etap/324-grafik-provedeniya-otborochnogo-etapa', 'З', 'blue', 'Инженерные профили. График зависит от направления и площадки.'],
  ['vsesibir', 'Всесибирская открытая олимпиада', 'Новосибирский государственный университет', ['Математика', 'Физика', 'Химия', 'Биология', 'Информатика'], 'https://education.nsu.ru/nsu-for-pupils', 'НГУ', 'sage', 'Предметные олимпиады для школьников из календаря НГУ.'],
]

const msuProfiles: [string, string, string, string][] = [
  ['math', 'математика', 'Математика', '11014'],
  ['informatics', 'информатика', 'Информатика', '11010'],
  ['russian', 'русский язык', 'Русский язык', '11025'],
  ['english', 'английский язык', 'Иностранные языки', '11007'],
  ['robotics', 'робототехника', 'Робототехника', '11024'],
]
for (const [id, name, tag, event] of msuProfiles) {
  profiles.push([`lomonosov-${id}`, `Ломоносов · ${name}`, 'МГУ имени М. В. Ломоносова', [tag], `https://olymp.msu.ru/rus/event/${event}/`, 'Л', 'sand', 'Отдельное направление олимпиады «Ломоносов».'])
}

for (const [id, title, organizer, tags, source, mark, tone, description] of profiles) {
  entries.push({ id, title, organizer, tags, source, mark, tone, description, dateLabel: 'По расписанию', dateNote: 'Точные даты здесь пока не добавлены. Проверь расписание своего профиля у организатора.' })
}

// Season 2026/27. These are organizer windows, not personal application stages.
type MoscowProfile = [id: string, name: string, tags: string[], grades: string, start: string, end?: string, title?: string, source?: string]
const moscowProfiles: MoscowProfile[] = [
  ['arabic', 'арабский язык', ['Иностранные языки', 'Лингвистика'], '7–11', '2026-10-25', '2026-11-09', 'Дистанционный отбор', 'https://mos.olimpiada.ru/news/4620'],
  ['art', 'изобразительное искусство', ['Рисование', 'Искусство'], '5–11', '2026-11-03', '2026-11-08', 'Два тура отбора'],
  ['bioeconomy', 'биоэкономика', ['Биология', 'Экономика'], '9–11', '2026-11-17', '2026-11-23'],
  ['engineering', 'инженерия', ['Инженерные системы', 'Техническое творчество'], '8–11', '2026-11-05', '2026-11-22', 'Теоретический тур отбора'],
  ['it', 'информационные технологии', ['Информатика', 'Программирование'], '8–11', '2026-11-05', '2026-11-22', 'Теоретический тур отбора'],
  ['research', 'исследования', ['Наука', 'Проектная деятельность'], '8–11', '2026-11-05', '2026-11-22', 'Теоретический тур отбора'],
  ['ecology', 'экология', ['Экология'], '5–11', '2026-12-01', '2026-12-07', 'Дистанционный этап'],
  ['astronomy', 'астрономия', ['Астрономия'], '5–11', '2026-12-04', '2026-12-17', 'Дистанционный этап · предварительно', 'https://mos.olimpiada.ru/news/4597'],
  ['biology', 'биология', ['Биология'], '9–11', '2026-11-27', '2026-11-29'],
  ['statistics', 'вероятность и статистика', ['Математика', 'Анализ данных'], '7–11', '2026-11-18', '2026-11-24', 'Дистанционный этап', 'https://mos.olimpiada.ru/news/4599'],
  ['genetics', 'генетика', ['Биология'], '9–11', '2026-11-20', '2026-11-22'],
  ['history', 'история', ['История'], '5–11', '2026-11-20', '2026-12-15', 'Дистанционный этап'],
  ['art-history', 'история искусств', ['Искусство', 'История'], '9–11', '2026-11-14', '2026-11-22', 'Дистанционный отбор', 'https://mos.olimpiada.ru/news/4623'],
  ['social', 'обществознание', ['Обществознание'], '8–11', '2026-11-25', '2026-12-15'],
  ['law', 'право', ['Право'], '8–11', '2026-12-03', '2026-12-18'],
  ['robotics', 'робототехника', ['Робототехника'], '5–11', '2026-12-04', '2026-12-14', 'Теоретический тур отбора'],
  ['philology', 'филология', ['Русский язык', 'Литература'], '7–11', '2026-11-25', '2026-12-09'],
  ['finance', 'финансовая грамотность', ['Экономика', 'Финансовая грамотность'], '5–11', '2026-11-25', '2026-12-15', 'Дистанционный этап'],
  ['chemistry', 'химия', ['Химия'], '8–11', '2026-11-26', '2026-12-16'],
]

const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const short = (date: string) => shortDate.format(new Date(date))

for (const [id, name, tags, grades, start, end, title = 'Отборочный этап', source = 'https://mos.olimpiada.ru/'] of moscowProfiles) {
  const dateLabel = end ? `${short(start)} — ${short(end)}` : short(start)
  entries.push({
    id: `mos-${id}`, title: `МОШ · ${name}`, organizer: 'Московская олимпиада школьников',
    tags, description: `Предметная олимпиада для ${grades} классов.`,
    date: start, dateLabel, dateNote: `${title}: ${dateLabel}. Срок записи и формат для своего класса проверь у организатора.`,
    source, mark: 'МОШ', tone: 'sage',
    stages: [{ id: 'qualifying', title, start, end, dateLabel, kind: 'round' }],
  })
}

entries.push(
  {
    id: 'pvg', title: 'Покори Воробьёвы горы!', organizer: 'МГУ и «Московский комсомолец»',
    tags: ['Математика'], description: 'Многопрофильная олимпиада МГУ и издательского дома «Московский комсомолец».',
    date: '2026-12-01', dateLabel: 'старт 1 дек.', dateNote: 'Регистрация на отборочный этап открывается 1 декабря. Окончание записи уточняй у организатора.',
    source: 'https://pvg.mk.ru/', mark: 'ПВГ', tone: 'sand',
    stages: [{ id: 'registration', title: 'Старт регистрации', start: '2026-12-01', dateLabel: '1 декабря', kind: 'registration' }],
  },
  {
    id: 'mipt-engineering', title: 'Физтех · инженерное дело', organizer: 'МФТИ',
    tags: ['Физика', 'Инженерные системы', 'Техническое творчество'], description: 'Инженерная олимпиада для 8–11 классов.',
    date: '2026-12-05', dateLabel: '5 дек. — 15 янв.', dateNote: 'Второй отборочный этап с 5 декабря 2026 по 15 января 2027. Условия участия — на сайте олимпиады.',
    source: 'https://olymp.mipt-rse.ru/', mark: 'ФТ', tone: 'blue',
    stages: [{ id: 'qualifying-2', title: 'Второй отборочный этап', start: '2026-12-05', end: '2027-01-15', dateLabel: '5 декабря — 15 января', kind: 'round' }],
  },
  {
    id: 'innopolis-math', title: 'Иннополис Open · математика', organizer: 'Университет Иннополис',
    tags: ['Математика'], description: 'Международная олимпиада с независимыми онлайн-турами отбора.',
    date: '2026-11-23', dateLabel: 'до 23 нояб.', dateNote: 'Заявки на второй тур принимаются до 23 ноября, 15:00 МСК. Пробный тур — 28 ноября, основной — 29 ноября.',
    source: 'https://dovuz.innopolis.university/innopolis-open/math', mark: 'IO', tone: 'blue',
    stages: [
      { id: 'registration-2', title: 'Запись на второй тур', start: '2026-10-26', end: '2026-11-23', closesAt: '2026-11-23T15:00:00+03:00', dateLabel: 'До 23 ноября, 15:00 МСК', kind: 'registration' },
      { id: 'trial-2', title: 'Пробный тур', start: '2026-11-28', dateLabel: '28 ноября', kind: 'round' },
      { id: 'qualifying-2', title: 'Второй отборочный тур', start: '2026-11-29', dateLabel: '29 ноября', kind: 'round' },
    ],
  },
  {
    id: 'euler', title: 'Олимпиада имени Леонарда Эйлера', organizer: 'Центр педагогического мастерства',
    tags: ['Математика'], description: 'Математические задачи уровня 8 класса.',
    date: '2026-11-08', dateLabel: '8 нояб. · 6 дек.', dateNote: 'Первый дистанционный тур — 8 ноября, второй — 6 декабря.',
    source: 'https://olimpiada.ru/activity/29', sourceKind: 'directory', mark: 'Э', tone: 'sand',
    stages: [
      { id: 'qualifying-1', title: 'Первый дистанционный тур', start: '2026-11-08', dateLabel: '8 ноября', kind: 'round' },
      { id: 'qualifying-2', title: 'Второй дистанционный тур', start: '2026-12-06', dateLabel: '6 декабря', kind: 'round' },
    ],
  },
)
const innopolisProfiles = [
  ['informatics', 'информатика', 'Информатика', 'informatics', '2026-11-18', '12:00', '2026-11-21', '2026-11-22', '2026-10-19'],
  ['security', 'информационная безопасность', 'Информатика', 'cyberbez', '2026-11-11', '15:00', '2026-11-14', '2026-11-15'],
  ['ai', 'искусственный интеллект', 'Искусственный интеллект', 'ai', '2026-11-01', '15:00', '2026-11-07', '2026-11-08'],
  ['robotics', 'робототехника', 'Робототехника', 'robo', '2026-11-10', '15:00', '2026-11-14', '2026-11-15'],
] as const
for (const [id, subject, tag, page, deadline, time, start, end, registrationStart] of innopolisProfiles) {
  const tour = id === 'informatics' ? 'Второй отборочный тур' : 'Первый отборочный тур'
  const roundLabel = `${short(start)} — ${short(end)}`
  const registrationLabel = `До ${short(deadline)}, ${time} МСК`
  entries.push({
    id: `innopolis-${id}`, title: `Иннополис Open · ${subject}`, organizer: 'Университет Иннополис',
    tags: [tag], description: 'Отдельный профиль Международной олимпиады Иннополиса.',
    date: id === 'ai' ? start : deadline, dateLabel: id === 'ai' ? roundLabel : `до ${short(deadline)}`,
    dateNote: `Запись: ${registrationLabel}. ${tour}: ${roundLabel}.`,
    source: `https://dovuz.innopolis.university/innopolis-open/${page}`, mark: 'IO', tone: 'blue',
    stages: [
      { id: 'registration', title: 'Запись на тур', start: registrationStart, end: deadline, closesAt: `${deadline}T${time}:00+03:00`, dateLabel: registrationLabel, kind: 'registration' },
      { id: 'qualifying', title: tour, start, end, dateLabel: roundLabel, kind: 'round' },
    ],
  })
}

export const newOlympiads: Opportunity[] = entries.map(({ stages: _stages, ...entry }) => ({ ...entry, checkedAt: entry.checkedAt ?? '6 ноября 2026', category: 'Олимпиады' }))
export const newOlympiadSchedules = Object.fromEntries(entries.flatMap(({ id, stages }) => stages ? [[id, stages] as const] : []))
export const newRegistrationWindows = entries.flatMap(({ id, stages }) => (stages || []).flatMap(stage =>
  stage.kind === 'registration' && stage.end ? [{ id, start: stage.start, end: stage.end, closesAt: stage.closesAt, label: stage.dateLabel }] : [],
))
