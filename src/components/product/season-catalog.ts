import type { Opportunity } from './opportunities-data.ts'
import type { RegistrationWindow, Stage } from './season-data.ts'
import { profileSchedules, profileSources, seasonProfiles } from './season-profiles.ts'

// 2026/27 editorial overlay. An invitation, an organizer's announcement and an
// application are different facts. This module never touches participation.
const checkedAt = '13 декабря 2026'
type Listing = {
  id: string
  title: string
  organizer: string
  description: string
  tags: string[]
  source: string
  note: string
  stages?: Stage[]
  references?: string[]
  application?: string
  restricted?: boolean
  category?: Opportunity['category']
  mark?: string
  tone?: string
  dateLabel?: string
}
const listings: Listing[] = []
const dayMonth = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const day = (date: string) => dayMonth.format(new Date(date + 'T00:00:00Z'))
const moscow = (date: string, time: string) => `${date}T${time}:00+03:00`

// A date without a published clock time stays date-only. Where only the
// deadline is known, do not manufacture a start date for the calendar.
function windowStage(
  id: string, kind: Stage['kind'], title: string, start: string | undefined, end: string, msk?: string,
): Stage {
  const range = start && start !== end ? `${day(start)} — ${day(end)}` : `${start ? '' : 'До '}${day(end)}`
  return {
    id, kind, title, start, end,
    dateLabel: msk ? `${range}, до ${msk} МСК` : range,
    ...(msk ? { closesAt: moscow(end, msk) } : {}),
  }
}
function registration(start: string | undefined, end: string, msk?: string, title = 'Регистрация') {
  return windowStage('registration', 'registration', title, start, end, msk)
}
function on(id: string, kind: Stage['kind'], title: string, start: string): Stage {
  return { id, kind, title, start, dateLabel: day(start) }
}
function tentative(start: string, title = 'Финал', id = 'final') {
  return on(id, 'final', `${title} · предварительно`, start)
}

// МОШ: record actual start/extension notices, not the earlier provisional
// table. An invitation (e.g. the autumn financial-literacy practice) is NOT
// the qualifying round. Every link below is to a specific organizer notice.
const mos = 'https://mos.olimpiada.ru/'
const mosSchedule = mos + 'schedule?period=year'
const mosNotice = (news: number) => mos + 'news/' + news
const mosPage = (key: string) => mos + 'olymp/' + key
const mosApply = (key: string) => 'https://my.sirius.online/activity-page/olymp:mosh-' + key + '-2027'
const mosOrganizer = 'Московская олимпиада школьников'
type MoscowQualifying = [
  id: string, subject: string, tags: string[], grades: string,
  registrationStart: string, start: string, end: string,
  article: number, announcement: number, form: string, note: string, next: Stage[],
]
const mosActive: MoscowQualifying[] = [
  ['economics', 'экономика', ['Экономика'], '5–11', '2026-11-12', '2026-12-08', '2026-12-14',
    4719, 4663, 'econ', 'На работу 120 минут. Чтобы успеть, начни не позднее 22:00 МСК 14 декабря. В 5–6 классах один тур, в 7–11 есть отбор в финал.',
    [tentative('2027-02-14', 'Финал · 7–11 классы')]],
  ['finance', 'финансовая грамотность', ['Финансовая грамотность', 'Экономика'], '5–11', '2026-11-16', '2026-11-26', '2026-12-15',
    4693, 4672, 'fingram', 'Начни 15 декабря не позднее 22:30 МСК (5–6 классы, 90 мин), 22:00 (7–8, 120 мин) или 21:30 (9–11, 150 мин). Финал только для 9–11 классов.',
    [tentative('2027-02-27', 'Финал · 9–11 классы')]],
  ['history', 'история', ['История'], '5–11', '2026-11-09', '2026-11-25', '2026-12-15',
    4690, 4657, 'hist', 'Начни 15 декабря не позднее 22:30 МСК в 5–6 классах, 22:00 в 7–8, 21:30 в 9–11. В пятом классе только один тур.',
    [tentative('2027-03-13', 'Финал · 6–11 классы')]],
  ['social', 'обществознание', ['Обществознание'], '8–11', '2026-11-16', '2026-11-26', '2026-12-15',
    4694, 4671, 'soci', 'Начни 15 декабря не позднее 22:00 МСК в 8 классе (120 минут) или 21:30 в 9–11 классах (150 минут).',
    [tentative('2027-03-20')]],
  ['law', 'право', ['Право'], '8–11', '2026-11-23', '2026-12-03', '2026-12-18',
    4709, 4685, 'law', 'Для полного времени начни 18 декабря до 23:15 МСК в 8–9 классах или до 23:00 в 10–11 классах.',
    [tentative('2027-03-14')]],
  ['chemistry', 'химия', ['Химия'], '8–11', '2026-11-06', '2026-11-26', '2026-12-16',
    4692, 4652, 'chem', 'На отбор дают 5 часов: начни не позднее 19:00 МСК 16 декабря. После допуска нужна отдельная запись на финал.',
    [tentative('2027-02-14', 'Финал · теория'), tentative('2027-03-14', 'Финал · практика', 'final-practical')]],
  ['astronomy', 'астрономия', ['Астрономия'], '5–11', '2026-11-06', '2026-12-04', '2026-12-17',
    4712, 4653, 'astr', 'Начни 17 декабря до 23:00 МСК в 5 классе, 22:30 в 6–7, 22:00 в 8–9, 21:30 в 10–11. Теория финала с 7 класса, практика с 8.',
    [tentative('2027-01-24', 'Финал · теория'), tentative('2027-03-16', 'Финал · практика', 'final-practical')]],
  ['geography', 'география', ['География'], '6–11', '2026-11-12', '2026-12-15', '2026-12-20',
    4664, 4664, 'geog', 'Дистанционный отбор стартует 15 декабря в 10:00 МСК.',
    [tentative('2027-03-14')]],
  ['philology', 'филология', ['Русский язык', 'Литература', 'Лингвистика'], '7–11', '2026-11-13', '2026-12-01', '2026-12-14',
    4704, 4665, 'phil', 'Полное время при старте 14 декабря не позже 21:05 МСК в 7 классе, 21:00 в 8, 20:45 в 9, 20:40 в 10 и 20:30 в 11.',
    [tentative('2027-02-14', 'Финал · письменный тур'), windowStage('final-oral', 'final', 'Устный тур · 10–11 классы · предварительно', '2027-03-13', '2027-03-14')]],
  ['robotics', 'робототехника', ['Робототехника', 'Программирование'], '5–11', '2026-11-06', '2026-12-04', '2026-12-14',
    4726, 4651, 'robot', 'Теория: до 24 часов в пределах окна. Практика 9–11 классов: один из двух профилей, 4 часа, начать до 20:00 МСК 14 декабря. Для 5–8 классов засчитывают диплом осеннего «РОБОСТЕПа».',
    [windowStage('junior', 'round', 'Практика · 5–8 классы · РОБОСТЕП', '2026-11-16', '2026-11-29'),
      windowStage('practical', 'round', 'Практика · 9–11 классы', '2026-12-13', '2026-12-14', '23:59'),
      tentative('2027-02-06', 'Финал · теория'), tentative('2027-02-27', 'Финал · практика', 'final-practical')]],
  ['design', 'труд · культура дома, дизайн и технологии', ['Дизайн', 'Техническое творчество'], '7–8', '2026-11-27', '2026-12-07', '2026-12-17',
    4717, 4697, 'techhome', 'Выполни творческое задание и загрузи работу в свою заявку на «Сириус.Онлайн».',
    [tentative('2027-03-13')]],
  ['security', 'информационная безопасность', ['Информатика', 'Информационная безопасность'], '7–8', '2026-12-11', '2026-12-11', '2026-12-20',
    4724, 4724, 'secr', 'Чтобы использовать все 24 часа, начни не позднее 23:59 МСК 19 декабря.',
    [tentative('2027-02-26', 'Финал · теория'), tentative('2027-02-27', 'Финал · практика', 'final-practical')]],
]
for (const [id, subject, tags, grades, reg, start, end, article, announcement, form, note, next] of mosActive) {
  const title = id === 'robotics' ? 'Теоретический тур' : 'Дистанционный отбор'
  listings.push({
    id: 'mos-' + id, title: 'МОШ · ' + subject, organizer: mosOrganizer, tags, mark: 'МОШ', tone: 'sage',
    description: `${grades} классы. Регистрация и прохождение заданий в «Сириус.Онлайн».`,
    source: mosNotice(article), application: mosApply(form),
    references: [mosNotice(announcement), mosSchedule,
      ...(id === 'security' ? ['https://mos-ib.olimpiada.ru/news/12'] : []),
      ...(id === 'astronomy' ? ['https://mosastro.olimpiada.ru/news/270'] : []),
      ...(id === 'robotics' ? [mosNotice(4711), mosNotice(4655)] : []),
    ],
    note: `${grades} классы. До 23:59 МСК ${day(end)} нужно и зарегистрироваться, и сдать работу. ${note}`,
    stages: [registration(reg, end, '23:59'), windowStage('qualifying', 'round', title, start, end, '23:59'), ...next],
  })
}

type MoscowSchedule = [
  id: string, slug: string, name: string, tags: string[], grades: string, note: string, stages: Stage[], references?: string[],
]
const mosOther: MoscowSchedule[] = [
  ['informatics', 'iikt-6-9', 'информатика · 6–9 классы', ['Информатика', 'Программирование'], '6–9',
    'Одна заявка, площадку выбирают отдельно для каждого тура. Можно начать со второго; баллы не суммируются. Дипломантам прошлого сезона для прямого допуска нужно зарегистрироваться до 15 декабря без выбора площадки.',
    [registration('2026-12-10', '2027-01-16'), on('qualifying', 'round', 'Первый тур · очно', '2026-12-19'),
      on('qualifying-2', 'round', 'Второй тур · очно', '2027-01-16'), tentative('2027-02-14')], [mosNotice(4721)]],
  ['informatics-senior', 'iikt-10-11', 'информатика · 10–11 классы', ['Информатика', 'Программирование'], '10–11',
    'Два очных тура. Окно записи старших классов проверь отдельно: это не заявка на отбор 6–9 классов.',
    [on('qualifying', 'round', 'Первый тур · очно', '2027-02-14'), on('qualifying-2', 'round', 'Второй тур · очно', '2027-02-28'), tentative('2027-03-28')]],
  ['math', 'math', 'математика', ['Математика'], '8–11',
    'Для 11 класса предусмотрен заочный тур. Даты основной олимпиады предварительные; точные условия допуска и регистрации ещё нужно сверить.',
    [tentative('2027-03-14', 'Основной день'), tentative('2027-03-27', 'Второй день · 11 класс', 'final-2')], ['https://mmo.mccme.ru/']],
  ['math-junior', 'math-6-7', 'Математический праздник', ['Математика'], '6–7',
    'Приглашение на праздник и сам очный праздник — разные события. Проверь способ записи на площадку.',
    [windowStage('qualifying', 'round', 'Приглашение на праздник', '2026-12-01', '2026-12-07'), tentative('2027-02-21', 'Математический праздник')]],
  ['biology-junior', 'biol-5-8', 'биология · 5–8 классы', ['Биология'], '5–8', 'Для младших классов в текущем календаре организатора пока нет дат.', []],
  ['biology', 'biol-9-11', 'биология · 9–11 классы', ['Биология'], '9–11', 'Отбор старших классов проходил в ноябре.',
    [windowStage('qualifying', 'round', 'Отборочный этап', '2026-11-27', '2026-11-29'), tentative('2027-03-14')]],
  ['physics', 'phys', 'физика', ['Физика'], '7–11', 'Соревнование начинается с дистанционного отбора.',
    [registration('2026-10-05', '2026-10-22', '23:59'), windowStage('qualifying', 'round', 'Отборочный этап', '2026-10-15', '2026-10-22', '23:59'), tentative('2027-02-28')], [mosNotice(4611), mosNotice(4619)]],
  ['linguistics', 'ling', 'лингвистика', ['Лингвистика', 'Иностранные языки'], '8–11', 'Организатор продлил отбор до 13 декабря. Заключительный этап в два тура.',
    [registration('2026-11-14', '2026-12-13', '23:59'), windowStage('qualifying', 'round', 'Отборочный этап', '2026-12-04', '2026-12-13', '23:59'),
      tentative('2027-02-07', 'Финал · первый тур'), tentative('2027-03-21', 'Финал · второй тур', 'final-2')], [mosNotice(4668), mosNotice(4723)]],
  ['ecology', 'ecol', 'экология', ['Экология'], '5–11', 'Дистанционный этап продлили до 13 декабря. В 5–7 классах это единственный тур.',
    [windowStage('qualifying', 'round', 'Дистанционный этап', '2026-12-01', '2026-12-13', '23:59'),
      tentative('2027-02-27', 'Финал · 10–11 классы'), tentative('2027-02-28', 'Финал · 8–9 классы', 'final-junior')], [mosNotice(4718)]],
  ['bioeconomy', 'bioecon', 'биоэкономика', ['Биология', 'Экономика'], '9–11', 'После продления задания принимали до 29 ноября.',
    [windowStage('qualifying', 'round', 'Отборочный этап', '2026-11-17', '2026-11-29', '23:59'), tentative('2027-02-13')], [mosNotice(4684)]],
  ['genetics', 'gen', 'генетика', ['Биология', 'Генетика'], '9–11', 'У финалистов два тура: теория и практика.',
    [windowStage('qualifying', 'round', 'Отборочный этап', '2026-11-20', '2026-11-22'), tentative('2027-02-14', 'Финал · теория'), tentative('2027-03-21', 'Финал · практика', 'final-practical')]],
  ['statistics', 'pt', 'вероятность и статистика', ['Математика', 'Анализ данных'], '7–11', 'Для 7 класса дистанционный тур единственный.',
    [windowStage('qualifying', 'round', 'Дистанционный этап', '2026-11-18', '2026-11-24'), tentative('2027-01-31', 'Финал · 8–11 классы')]],
  ['arabic', 'arab', 'арабский язык', ['Иностранные языки', 'Лингвистика'], '7–11', 'Финал состоит из устного и письменного туров.',
    [windowStage('qualifying', 'round', 'Отборочный этап', '2026-10-27', '2026-11-16'), tentative('2027-02-06', 'Финал · устно'), tentative('2027-02-07', 'Финал · письменно', 'final-written')]],
  ['art', 'izo', 'изобразительное искусство', ['Рисование', 'Искусство'], '5–11', 'Теория и практика. Для 5–8 классов дистанционный этап единственный; финал для 9–11.',
    [registration('2026-10-24', '2026-11-08'), windowStage('qualifying', 'round', 'Теоретический тур', '2026-11-03', '2026-11-08'),
      on('practice-junior', 'round', 'Практика · 5–6 классы', '2026-11-07'), on('practice', 'round', 'Практика · 7–11 классы', '2026-11-08'), tentative('2027-01-30', 'Финал · 9–11 классы')]],
  ['art-history', 'amxk', 'история искусств', ['Искусство', 'История', 'История искусств'], '9–11', 'Отборочный этап продлили до 29 ноября.',
    [windowStage('qualifying', 'round', 'Отборочный этап', '2026-11-14', '2026-11-29'), tentative('2027-01-17')]],
  ['safety', 'obzh', 'комплексная безопасность', ['Основы безопасности и защиты Родины'], '7–8', 'У финалистов два тура: теория и практика.',
    [on('qualifying', 'round', 'Отборочный этап', '2026-12-12'), tentative('2027-03-19', 'Финал · теория'), tentative('2027-03-20', 'Финал · практика', 'final-practical')]],
  ['technology', 'trud-tt', 'труд · техника и техническое творчество', ['Техническое творчество', 'Инженерные системы'], '7–8', 'Условия передачи оригинала изделия указаны отдельно от сроков отбора.',
    [windowStage('qualifying', 'round', 'Отборочный этап', '2026-11-05', '2026-11-23'), tentative('2027-03-14')], [mosNotice(4695)]],
]

for (const [id, slug, name, tags, grades, note, stages, extra = []] of mosOther) {
  listings.push({
    id: 'mos-' + id, title: 'МОШ · ' + name, organizer: mosOrganizer, tags, mark: 'МОШ', tone: 'sage',
    description: `Профиль для ${grades} классов. ${note}`,
    note: `${grades} классы. ${note}`, stages: stages.length ? stages : undefined,
    source: mosPage(slug), references: [mosSchedule, ...extra],
    ...(id === 'informatics' ? { application: 'https://my.sirius.online/activity-page/olymp:mosh-iikt-2027-69' } : {}),
  })
}

for (const [id, slug, name, tags] of [
  ['engineering', 'engprak', 'инженерия', ['Инженерные системы', 'Техническое творчество']],
  ['it', 'infprak', 'информационные технологии', ['Информатика', 'Программирование']],
  ['research', 'sciprak', 'исследования', ['Наука', 'Проектная деятельность']],
] as const) {
  listings.push({
    id: 'mos-' + id, title: 'МОШ · ' + name, organizer: mosOrganizer, tags: [...tags], mark: 'МОШ', tone: 'sage',
    description: 'Предпрофессиональная олимпиада для 8–11 классов. Теория и командная практика.',
    note: '8–11 классы. Практика только по допуску. Собери и зарегистрируй команду до 10 января. Документацию загрузи до 8 февраля включительно. Уточнённые сроки предметной комиссии важнее предварительного графика.',
    source: 'https://predprof.olimpiada.ru/news/390',
    references: [mosPage('predprof-' + slug), 'https://predprof.olimpiada.ru/news/387', 'https://predprof.olimpiada.ru/news/388'],
    stages: [
      windowStage('qualifying', 'round', 'Теоретический тур', '2026-11-05', '2026-11-30', '23:59'),
      on('results', 'results', 'Проходные баллы на практику', '2026-12-10'),
      windowStage('team', 'round', 'Заявка команды · по допуску', undefined, '2027-01-10'),
      windowStage('practical', 'round', 'Загрузка технической документации', undefined, '2027-02-08'),
      tentative('2027-03-14'),
    ],
  })
}

// The Ministry's schedule concerns the regional round only. There is no
// public nationwide "register for regionals" action. Separate dates for
// biology prevent an invented event on Sunday, January 31.
const regionNotice = 'https://vos.olimpiada.ru/news/prikaz-ob-ustanovlenii-srokov-provedeniya-regionalnogo-etapa-2026-10-09'
const regionOrder = 'https://vos.olimpiada.ru/files/m_profile_schedule/10/grafic-reg-2026.pdf'
const regionals: [string, string, string, string?, string[]?, string?][] = [
  ['spanish', 'Испанский язык', '2027-01-11', '2027-01-12', ['Иностранные языки']],
  ['italian', 'Итальянский язык', '2027-01-11', '2027-01-12', ['Иностранные языки']],
  ['chinese', 'Китайский язык', '2027-01-11', '2027-01-12', ['Иностранные языки']],
  ['history', 'История', '2027-01-13', '2027-01-14'],
  ['chemistry', 'Химия', '2027-01-15', '2027-01-16'],
  ['russian', 'Русский язык', '2027-01-18'],
  ['ecology', 'Экология', '2027-01-19', '2027-01-20'],
  ['german', 'Немецкий язык', '2027-01-21', '2027-01-22', ['Иностранные языки']],
  ['informatics', 'Информатика', '2027-01-23', '2027-01-25', ['Информационная безопасность', 'Искусственный интеллект', 'Программирование', 'Робототехника'], 'Сверь конкретный день для своего профиля: ИБ, ИИ, программирование или робототехника.'],
  ['economics', 'Экономика', '2027-01-26'],
  ['physics', 'Физика', '2027-01-27', '2027-01-28'],
  ['law', 'Право', '2027-01-29'],
  ['biology', 'Биология', '2027-01-30', '2027-02-01', [], 'Два дня соревнований: 30 января и 1 февраля.'],
  ['math', 'Математика', '2027-02-02', '2027-02-03'],
  ['social', 'Обществознание', '2027-02-04', '2027-02-05'],
  ['literature', 'Литература', '2027-02-06'],
  ['technology', 'Труд (технология)', '2027-02-08', '2027-02-09', ['Дизайн', 'Техническое творчество', 'Инженерные системы'], 'Два профиля: культура дома и дизайн или техника и техническое творчество.'],
  ['geography', 'География', '2027-02-11'],
  ['sport', 'Физическая культура', '2027-02-12', '2027-02-13', ['Спорт']],
  ['french', 'Французский язык', '2027-02-15', '2027-02-16', ['Иностранные языки']],
  ['astronomy', 'Астрономия', '2027-02-17', '2027-02-18'],
  ['art', 'Искусство (МХК)', '2027-02-19', undefined, ['Искусство', 'Мировая художественная культура']],
  ['english', 'Английский язык', '2027-02-24', '2027-02-25', ['Иностранные языки']],
  ['obzr', 'Основы безопасности и защиты Родины', '2027-02-26', '2027-02-27'],
]
for (const [id, subject, start, end, extra = [], details = 'Место проведения уточни в своём регионе.'] of regionals) {
  const title = 'Региональный этап · по допуску'
  listings.push({
    id: 'vos-' + id, title: 'ВсОШ · ' + subject.toLocaleLowerCase('ru'), organizer: 'Минпросвещения России',
    tags: [subject, ...extra], mark: 'ВсОШ', tone: 'sand', source: regionNotice, references: [regionOrder], restricted: true,
    description: 'Всероссийская олимпиада школьников. Приказ Минпросвещения № 692 от 8 октября 2026 года.',
    note: 'Региональный этап для 9–11 классов по результатам муниципального этапа или по диплому регионального этапа прошлого года. Свободной записи нет. ' + details,
    stages: id === 'biology' && end
      ? [on('regional', 'round', 'Региональный этап · день 1', start), on('regional-2', 'round', 'Региональный этап · день 2', end)]
      : [end ? windowStage('regional', 'round', title, start, end) : on('regional', 'round', title, start)],
  })
}

listings.push(
  {
    id: 'volunteer-do-good', title: 'Делай добро', organizer: 'Движение Первых и Добро.рф',
    tags: ['Волонтёрство', 'Социальные проекты'], category: 'Конкурсы', mark: 'ДД', tone: 'rose',
    description: 'Индивидуальный и командный конкурс для участников проекта «Благо твори».',
    note: 'Нужны участие в Движении Первых и регистрация в «Благо твори». Лично: от 100 подтверждённых часов на Добро.рф и письмо новичку. Отряд: от 600 часов суммарно, коллаж и видео. Списки финалистов обещают не позднее 15 марта.',
    source: 'https://xn--90acagbhgpca7c8c7f.xn--p1ai/news/dvizhenie-pervykh-i-dobro-rf-otkryli-priyem-zayavok-na-konkurs-delay-dobro/',
    stages: [registration('2026-10-29', '2026-12-30'), windowStage('results', 'results', 'Объявление финалистов', undefined, '2027-03-15'),
      windowStage('final', 'final', 'Финал · Москва', '2027-05-27', '2027-06-02')],
  },
  {
    id: 'family-theatre', title: 'Фестиваль школьных и семейных театров', organizer: 'Национальная родительская ассоциация',
    tags: ['Театр', 'Искусство'], category: 'Конкурсы', mark: 'НРА', tone: 'rose',
    description: 'Спектакль о созидательном труде. На конкурс отправляют видеозапись на 10–20 минут.',
    note: 'Для школьных и семейных коллективов есть требования к составу и участию разных поколений. 1 ноября 2026 — 1 февраля 2027 — период фестиваля, не подтверждённый дедлайн приёма видео. Сверь срок подачи в положении.',
    source: 'https://nra-russia.ru/news-nra/startoval-vserossijskij-festival-teatralnyh-postanovok-shkolnyh-i-semejnyh-teatrov',
  },
)


// Общая заявка или отдельная олимпиада: это определяет организатор, а не
// заголовок на сайте. ДАНО и программирование ВШЭ имеют свой календарь.
const hse = 'https://olymp.hse.ru/mmo/'
listings.push({
  id: 'hse', title: 'Высшая проба', organizer: 'НИУ ВШЭ', mark: 'ВШ', tone: 'blue',
  tags: [
    'Биология', 'Востоковедение', 'Восточные языки', 'Дизайн', 'Журналистика', 'Инженерные науки',
    'Иностранные языки', 'Информатика', 'История', 'История искусств', 'Культурология', 'Математика',
    'Международные отношения', 'Обществознание', 'Основы бизнеса', 'Право', 'Психология', 'Русский язык',
    'Социология', 'Филология', 'Философия', 'Финансовая грамотность', 'Химия', 'Экономика',
  ],
  description: '24 профиля с общим календарём. На анализ данных и промышленное программирование подают отдельные заявки.',
  source: hse, references: [hse + 'firstscores'],
  note: 'Два дистанционных тура. Проходные баллы ожидаются во второй половине декабря. Дата финала зависит от профиля.',
  stages: [
    registration('2026-08-20', '2026-09-22', '14:00'),
    windowStage('round-one', 'round', 'Первый тур', '2026-09-25', '2026-10-11'),
    windowStage('round-two', 'round', 'Второй тур', '2026-11-13', '2026-11-22'),
    windowStage('final', 'final', 'Финал · по расписанию профиля', '2027-02-05', '2027-02-15'),
  ],
}, {
  id: 'hse-data', title: 'Высшая проба · анализ данных', organizer: 'НИУ ВШЭ', mark: 'ВШ',
  tags: ['Анализ данных', 'Информатика', 'Экономика', 'Математика'],
  description: 'В ДАНО школьники исследуют реальные данные. У профиля отдельная регистрация, два тура отбора и две части финала.',
  source: hse + 'data', references: [hse],
  note: 'Задания за 9–11 классы. Первый тур открыт всем. Дальше — по допуску для школьников и СПО. В финале сначала решают задачи, затем работают над проектом.',
  stages: [
    registration('2026-08-31', '2026-10-05'),
    windowStage('round-one', 'round', 'Первый тур', '2026-10-09', '2026-10-12'),
    on('round-two', 'round', 'Второй тур', '2026-11-01'),
    on('final-tasks', 'final', 'Задачный тур', '2026-12-18'),
    windowStage('final-project', 'final', 'Проектный тур', '2026-12-18', '2026-12-23'),
  ],
}, {
  id: 'hse-code', title: 'Высшая проба · промышленное программирование', organizer: 'НИУ ВШЭ', mark: 'ВШ',
  tags: ['Информатика', 'Программирование', 'Промышленное программирование'],
  description: 'Задачи по разработке, алгоритмам и работе с данными. Регистрация проходит отдельно от остальных профилей ВШЭ.',
  source: hse + 'devcode', references: [hse],
  note: '9–11 классы. Срок регистрации продлевали до 2 ноября. Даты туров проверяй на странице профиля.',
  stages: [registration(undefined, '2026-11-02')],
}, {
  id: 'spbu', title: 'Олимпиада школьников СПбГУ', organizer: 'СПбГУ', mark: 'СП', tone: 'sand',
  tags: [
    'Биология', 'География', 'Гуманитарные и социальные науки', 'Журналистика', 'Инженерные системы',
    'Иностранный язык', 'Информатика', 'История', 'Математика', 'Математическое моделирование и искусственный интеллект',
    'Медицина', 'Международные отношения', 'Обществознание', 'Политология', 'Право', 'Психология',
    'Современная ботаника', 'Современный менеджер', 'Теология', 'Физика', 'Филология',
    'Философия. Этика. Религиоведение', 'Химия', 'Экономика',
  ],
  description: '24 профиля. У каждого свой возрастной диапазон и день финала. На заключительный этап нужна отдельная запись после отбора.',
  source: 'https://sch-olymp.spbu.ru/',
  note: 'От 5 до 11 класса в зависимости от профиля. По экономике участвуют 8–11 классы. Запись на финал откроется 30 декабря.',
  stages: [
    registration('2026-10-10', '2026-12-01'),
    windowStage('qualifying', 'round', 'Отборочный этап', '2026-10-20', '2026-12-01'),
    on('results', 'results', 'Результаты отбора', '2026-12-25'),
    on('final-enrolment', 'final', 'Старт записи на финал · по допуску', '2026-12-30'),
    { id: 'final', kind: 'final', title: 'Финал · по расписанию профиля', end: '2027-03-09', dateLabel: 'Январь — 9 марта 2027' },
    on('preliminary', 'results', 'Предварительные результаты', '2027-03-22'),
    windowStage('review-request', 'results', 'Заявление на показ работы', undefined, '2027-03-23'),
    windowStage('review', 'results', 'Показ работ', '2027-03-26', '2027-03-27'),
    on('final-results', 'results', 'Итоги', '2027-04-05'),
  ],
}, {
  id: 'ranepa', title: 'Олимпиада школьников РАНХиГС', organizer: 'Президентская академия', mark: 'РА', tone: 'sand',
  tags: ['Обществознание', 'Английский язык', 'Китайский язык', 'История', 'Журналистика', 'Политология', 'Экономика', 'Финансовая грамотность', 'Филология'],
  description: 'Можно участвовать в нескольких профилях. Отбор проходит онлайн, финал очно. В профиле «Филология» есть задания по русской литературе.',
  source: 'https://www.ranepa.ru/olymp/', references: ['https://test.ranepa.ru/olymp/'],
  note: 'Зачёт по группам 8–9 и 10–11 классов, по финансовой грамотности также 6–7. Можно выступить за старший класс.',
  stages: [
    registration('2026-09-16', '2026-11-18'),
    windowStage('qualifying', 'round', 'Отборочный этап', '2026-10-20', '2026-11-18'),
    on('results', 'results', 'Результаты отбора', '2026-12-22'),
    windowStage('final-enrolment', 'final', 'Запись на финал · по допуску', '2026-12-22', '2027-01-18'),
    windowStage('final', 'final', 'Очный финал · по расписанию профиля', '2027-01-30', '2027-02-11'),
    on('preliminary', 'results', 'Предварительные результаты', '2027-03-24'),
    windowStage('appeal-request', 'results', 'Заявки на апелляцию', '2027-03-24', '2027-03-25'),
    windowStage('appeal', 'results', 'Апелляции', '2027-03-26', '2027-04-06'),
    on('final-results', 'results', 'Итоги', '2027-04-08'),
  ],
}, {
  id: 'plekhanov', title: 'Плехановская олимпиада школьников', organizer: 'РЭУ имени Г. В. Плеханова', mark: 'РЭУ', tone: 'sand',
  tags: ['Русский язык', 'Экономика', 'Предпринимательство', 'Иностранный язык', 'Финансовая грамотность', 'Экология', 'Информатика', 'Журналистика', 'Беспилотные авиационные системы', 'Математика'],
  description: 'Десять профилей. Для экономики, предпринимательства и финансовой грамотности задания разные. Условия льгот зависят от профиля.',
  source: 'https://www.rea.ru/pk/entrant/posh', application: 'https://my.rea.ru/olympiad/reg',
  references: ['https://rea.ru/structure/filials/voronezh/91006-vnimanie-uchastniki-plehanovskoy-olimpiadyi-shkolnikov'],
  note: '8–11 классы и СПО. До 20 января нужно зарегистрироваться, до 24 января выполнить задания в личном кабинете.',
  stages: [
    registration('2026-10-22', '2027-01-20'),
    windowStage('qualifying', 'round', 'Сдать задания заочного этапа', undefined, '2027-01-24', '23:59'),
    on('results', 'results', 'Результаты отбора', '2027-01-28'),
  ],
})


const finatlon = 'https://fin-olimp.ru/'
for (const digital of [false, true]) {
  const page = digital ? 'olimpiada2026-2027_2' : 'olimpiada2026-2027'
  listings.push({
    id: digital ? 'finatlon-digital' : 'finatlon',
    title: digital ? 'Финатлон · информатика и финтех' : 'Финатлон · финансовая грамотность',
    organizer: 'Благотворительный фонд «Финатлон»', mark: 'Ф', tone: digital ? 'blue' : 'sage',
    tags: digital ? ['Информатика', 'Финансовая грамотность', 'Цифровые финансовые технологии']
      : ['Экономика', 'Финансовая грамотность', 'Защита прав потребителей'],
    description: digital
      ? 'Задачи по информатике и цифровым финансовым технологиям. На этот профиль нужна собственная заявка, даже если ты уже на классическом Финатлоне.'
      : 'Экономика, личные финансы и права потребителей финансовых услуг. Участвовать можно и во втором профиле, но регистрация раздельная.',
    source: finatlon, application: 'https://olimp-test.ru/' + page + '/registration',
    references: [finatlon + 'регистрация-на-финатлон-для-старшек/', finatlon + 'финатлон-для-старшеклассников-откр/'],
    note: '6–11 классы и СПО. До 21 января включительно нужно и подать заявку, и пройти тест. Очный финал планируется в феврале или марте.',
    stages: [
      registration('2026-09-01', '2027-01-21'),
      windowStage('qualifying', 'round', 'Пройти отборочный тест', '2026-09-01', '2027-01-21'),
      { id: 'final', kind: 'final', title: 'Очный финал', dateLabel: 'Февраль или март 2027' },
    ],
  })
}

listings.push({
  id: 'sibiriada', title: 'Сибириада. Шаг в мечту · экономика', mark: 'С', tone: 'sage',
  organizer: 'Международный экономический фестиваль школьников «Сибириада. Шаг в мечту»',
  tags: ['Экономика', 'Финансовая грамотность'],
  description: 'После онлайн-теста прошедшие отбор пишут второй тур на региональной площадке. Финал проходит в Бердске.',
  source: 'https://www.sibiriada.org/sroki_provedeniya.html', references: ['https://www.sibiriada.org/'],
  application: 'https://forms.yandex.ru/u/6ae187d46d2d7304eb8d6262',
  note: '7–11 классы. Доступ к тесту пришлют по почте через 3–4 дня. У каждого класса свой день, с 08:00 до 24:00 по Новосибирску (04:00–20:00 МСК).',
  stages: [
    registration('2026-11-01', '2026-12-15'),
    ...[11, 10, 9, 8, 7].map((grade, i) => {
      const date = '2026-12-' + (20 + i)
      return windowStage('qualifying-' + grade, 'round', 'Онлайн-тест · ' + grade + ' класс', date, date, '20:00')
    }),
    on('round-two', 'round', 'Второй тур · на региональной площадке', '2027-01-17'),
    on('final', 'final', 'Финал · задания в Бердске', '2027-02-26'),
  ],
})


// Общая афиша бесплатной школьной весны не заменяет сроки специальных
// конкурсов. Здесь только ученические номинации с общим набором.
const vesna = 'https://projects.pervye.ru/super-projects/8bca7519-8a8b-4d3f-9a76-8c73a5506af4'
listings.push({
  id: 'school-spring', title: 'Российская школьная весна', organizer: 'Движение Первых и Российский Союз Молодёжи',
  tags: ['Театр', 'Музыка', 'Вокал', 'Танцы', 'Медиа', 'Дизайн', 'Мода', 'Искусство'], category: 'Конкурсы', mark: 'ШВ', tone: 'rose',
  description: 'Семь направлений: театр, вокал, инструменты, танцы, оригинальный жанр, мода и медиа. Заявку подают в выбранной номинации.',
  source: vesna, application: vesna,
  references: ['https://xn--90acagbhgpca7c8c7f.xn--p1ai/news/otkryta-registratsiya-na-novyy-sezon-proekta-festivalya-rossiyskaya-shkolnaya-vesna/'],
  note: 'Школьники 12–18 лет. У специальных конкурсов для семей и школ отдельные сроки. Муниципальный и региональный этапы в разных регионах могут пересекаться.',
  stages: [
    registration('2026-11-05', '2027-01-18', undefined, 'Заявка на школьный этап'),
    windowStage('municipal', 'round', 'Муниципальный этап', '2027-01-19', '2027-02-28'),
    windowStage('regional', 'round', 'Региональный этап', '2027-02-15', '2027-03-21'),
    { id: 'final', kind: 'final', title: 'Всероссийский финал', dateLabel: 'Апрель или май 2027' },
  ],
}, {
  id: 'theatre-word', title: 'Театр слова', organizer: 'Детский музыкальный театр «Домисолька»',
  tags: ['Театр', 'Литература', 'Художественное слово'], category: 'Конкурсы', mark: 'ТС', tone: 'rose',
  description: 'Чтение стихов или прозы наизусть: до 3 минут соло или до 6 минут в коллективе. Для отбора нужна видеозапись.',
  source: 'https://aspnet-unesco.ru/event/xiii-bolsho-otkryty-konkursfestival-detskoyunosheskogo-tvorchestva-teatr-slova/',
  references: ['https://aspnet-unesco.ru/prod/files/doc/event/29c050aa07343e58762173a14d4273af.pdf'],
  application: 'https://forms.yandex.ru/cloud/6aaa98626d2d73baa7bbcd00',
  note: '7–17 лет. Платно: отбор 1 000 ₽ за солиста или 3 000 ₽ за коллектив за номер. Очный этап отдельно: 3 000 ₽ за солиста или 1 500 ₽ за каждого в коллективе.',
  stages: [
    registration('2026-09-28', '2027-02-12', undefined, 'Заявка, запись и оргвзнос'),
    windowStage('jury', 'round', 'Заочная оценка', '2027-02-15', '2027-02-26'),
    windowStage('results', 'results', 'Итоги отбора', '2027-03-01', '2027-03-12'),
    on('final', 'final', 'Очный финал и награждение', '2027-03-26'),
  ],
}, {
  id: 'theatre-backstage', title: 'Школьное закулисье · Новосибирская область', organizer: 'Областной центр развития творчества детей и юношества',
  tags: ['Театр', 'Искусство'], category: 'Конкурсы', mark: 'ШЗ', tone: 'rose', restricted: true,
  description: 'Для школьных театров из реестра, работающих не более пяти лет. В региональный отбор проходят три лучшие работы муниципального этапа.',
  source: 'https://detinso.ru/news/festival-shkolnykh-teatrov-shkolnoe-zakulise-otkryvaem-dveri-v-mir-tvorchestva',
  references: ['https://detinso.ru/news/Положение%20фестиваля%20ШЗ%202027.pdf'],
  note: '7–17 лет и руководитель. На каждую отобранную постановку нужна отдельная заявка от коллектива до 15 января включительно.',
  stages: [
    windowStage('municipal', 'round', 'Муниципальный этап и передача работ', '2026-11-01', '2027-01-15'),
    windowStage('regional', 'round', 'Региональный отбор', '2027-01-18', '2027-02-20'),
    windowStage('final', 'final', 'Финал', '2027-03-02', '2027-03-05'),
  ],
}, {
  id: 'volunteer-kurs', title: 'Курс на добро · Калининградская область', organizer: 'Калининградский добровольческий центр',
  tags: ['Волонтёрство', 'Социальные проекты'], category: 'Конкурсы', mark: 'КД', tone: 'sage',
  description: 'Рейтинг школьных волонтёрских отрядов. Команда выбирает посильные задания на месяц, организует акции и отчитывается о результатах.',
  source: 'https://dobro.ru/event/11860498',
  note: 'Для отрядов школ Калининградской области. Начинающие и опытные команды выступают раздельно. Точный дедлайн вступления не указан.',
  stages: [windowStage('tasks', 'round', 'Ежемесячные задания отрядов', '2026-09-14', '2027-05-31')],
}, {
  id: 'volunteer-wish', title: 'Ёлка желаний · волонтёры', organizer: 'Движение Первых',
  tags: ['Волонтёрство', 'Благотворительность'], category: 'Программы', mark: 'Ё', tone: 'sage',
  description: 'Добровольцы помогают координировать новогоднюю акцию для детей. Это запись в команду, а не заявка на исполнение желания.',
  source: 'https://dobro.ru/event/11955494',
  note: 'Даты относятся к самой акции. Возраст, доступные роли в регионе и окончание набора нужно уточнить у организатора.',
  stages: [windowStage('event', 'round', 'Проведение акции', '2026-12-04', '2027-01-31')],
})

// Five separate forms with different admission rules. For qualified players
// this is confirmation; never put it in the general-signup filter.
const chessSource = 'https://www.ruchess.ru/championship/detail/2027/detskoe_pervenstvo_rossii_2027_tp/'
for (const [id, label, from, to, form, rules] of [
  ['composition', 'Шахматная композиция', '01', '02', '6b12bce4930235774641264a', '9c9/6n6ctk1jot1e3zfpb6g39k55voj5eb4y/Pervenstvo-Rossii-po-shakhmatnoy-kompozitsii'],
  ['blitz', 'Блиц', '03', '03', '6b12bcdd9302357746412640', '9b1/cfenwk1m4wsmexkjip0i0c2zx8a28vdc/Pervenstvo-Rossii-po-blitsu'],
  ['rapid', 'Быстрые шахматы', '04', '05', '6b12bce09302357746412645', '81d/nwlri9k5taxin4glw7rpl6souhjrteh8/Pervenstvo-Rossii-po-bystrym-shakhmatam'],
  ['classic', 'Классические шахматы', '06', '14', '6b12bf2a93023577464126b9', '5af/v1bpdd1d7jv64kqkyqsupavne0z0plz8/Pervenstvo-Rossii-po-shakhmatam'],
  ['league', 'Шахматы', '06', '14', '6b12bcd09302357746412639', '67c/whmx3wql6s5sfngcnad7jd3t89dwfopb/Pervaya-liga'],
]) {
  const league = id === 'league'
  listings.push({
    id: 'chess-' + id, title: label + (league ? ' · Первая лига' : ' · первенство России'),
    organizer: 'Федерация шахмат России', category: 'Конкурсы', mark: 'ФШ', tone: 'sage',
    tags: ['Спорт', 'Шахматы'], restricted: true, source: chessSource,
    references: ['https://ruchess.ru/upload/iblock/' + rules + '.pdf', 'https://reg.ruchess.ru/f/' + form],
    description: league
      ? 'Сочи. По результатам отбора, только для тех, у кого нет права участия в первенстве России 2027. Группы от «до 9» до «до 17 лет».'
      : 'Сочи. Для прошедших спортивный отбор. Возрастные группы до 9, 11, 13, 15, 17 и 19 лет. Правила допуска зависят от дисциплины.',
    note: 'Без заявочного взноса. Подтверди участие до наступления 20 января по Москве. Дата приезда и комиссии по допуску раньше первого игрового дня.',
    stages: [
      windowStage('confirm', 'round', 'Подтверждение участия · по допуску', undefined, '2027-01-20', '00:00'),
      windowStage('event', 'final', 'Соревнования · Сочи', '2027-02-' + from, '2027-02-' + to),
    ],
  })
}

listings.push({
  id: 'skating-kazan', title: 'Сююмбике · фигурное катание', organizer: 'Федерация фигурного катания на коньках России',
  tags: ['Спорт', 'Фигурное катание'], category: 'Конкурсы', mark: 'ФК', tone: 'blue', restricted: true,
  description: 'Всероссийские соревнования в Казани для фигуристов по программам первого спортивного разряда и КМС.',
  source: 'https://www.fsrussia.ru/calendar', note: 'Сверь допуск и сроки подачи заявки со своей спортивной школой. Период турнира не является окном регистрации.',
  stages: [windowStage('event', 'final', 'Турнир · Казань', '2027-01-14', '2027-01-17')],
})


const herzen = 'https://www.herzen.spb.ru/abiturients/olimpiady/olimp-rsosh/'
const herzenCourse = 'https://olymp.herzen.spb.ru/course/'
const herzenBase = { organizer: 'РГПУ имени А. И. Герцена', mark: 'РГ', tone: 'sand' }
listings.push({
  ...herzenBase, id: 'herzen-geography', title: 'Герценовская · география', tags: ['География'],
  description: 'Онлайн-тест: 50 вопросов за 50 минут. Для доступа к заданиям нужен аккаунт на платформе олимпиады.',
  source: herzen + 'geo/', application: herzenCourse + 'view.php?id=7',
  note: '31 января заканчивается отбор. Отдельный срок регистрации не указан. Очный финал планируется в марте.',
  stages: [
    on('registration', 'registration', 'Открытие регистрации', '2026-09-29'),
    windowStage('qualifying', 'round', 'Пройти тест', '2026-10-15', '2027-01-31'),
    { id: 'final', kind: 'final', title: 'Очный финал', dateLabel: 'Март 2027' },
  ],
}, {
  ...herzenBase, id: 'herzen-pedagogy', title: 'Герценовская · образование и педагогика', tags: ['Образование и педагогика', 'Педагогика', 'Психология'],
  description: 'Нужны два блока: психолого-педагогический и предметный. В предметном блоке можно выбрать один или несколько из девяти предметов.',
  source: herzen + 'pedagogy/index.php', application: herzenCourse + 'view.php?id=12',
  note: '9–11 классы и СПО после 9 класса. До 31 января проходят оба блока, отдельный дедлайн регистрации не указан.',
  stages: [
    on('registration', 'registration', 'Открытие регистрации', '2026-09-29'),
    windowStage('qualifying', 'round', 'Пройти оба блока', '2026-10-16', '2027-01-31'),
    { id: 'final', kind: 'final', title: 'Финал', dateLabel: 'Февраль 2027' },
  ],
}, {
  ...herzenBase, id: 'herzen-languages', title: 'Герценовская · иностранные языки',
  tags: ['Иностранные языки', 'Английский язык', 'Испанский язык', 'Китайский язык', 'Немецкий язык', 'Французский язык'],
  description: 'По китайскому языку два теста в одном туре. По английскому, немецкому, испанскому и французскому три тура с последовательным отбором.',
  source: herzen + 'fl/', references: [herzenCourse + 'index.php?categoryid=16', herzenCourse + 'view.php?id=93'],
  note: 'Сроки заданий разные. Во второй и третий туры допускают только прошедших предыдущий. Точную дату третьего тура объявят отдельно.',
  stages: [
    windowStage('chinese', 'round', 'Китайский · оба теста', '2026-11-14', '2027-01-17', '23:59'),
    windowStage('round-one', 'round', 'Другие языки · первый тур', '2026-11-23', '2026-12-08'),
    windowStage('round-two', 'round', 'Другие языки · второй тур по допуску', '2026-12-14', '2026-12-27'),
    { id: 'round-three', kind: 'round', title: 'Другие языки · третий тур', dateLabel: 'Январь 2027' },
    { id: 'final', kind: 'final', title: 'Финал', dateLabel: 'Март 2027' },
  ],
})

const bmstu = 'https://olymp.bmstu.ru/ru/'
const baumanBase = { organizer: 'МГТУ имени Н. Э. Баумана', mark: 'ШБ', references: [bmstu + 'FAQ', bmstu + 'calendar'] }
listings.push({
  ...baumanBase, id: 'bauman-engineering', title: 'Шаг в будущее · инженерное дело',
  tags: ['Инженерное дело', 'Проектная деятельность', 'Техническое творчество'],
  description: 'Нужно пройти академическое соревнование по выбранному предмету и представить собственный проект в научном туре.',
  source: bmstu + 'engeneering-olymp',
  note: '8–11 классы, младшие могут выступать за 8 класс. Секцию, тему и руководителя нужно было указать до 1 декабря. Видеовизитка не заменяет предметный тур.',
  stages: [
    registration(undefined, '2026-12-01', undefined, 'Выбрать секцию, тему и руководителя'),
    { id: 'academic', kind: 'round', title: 'Академический тур · по предмету', dateLabel: 'Октябрь — декабрь 2026' },
    windowStage('video', 'round', 'Загрузить видеовизитку', undefined, '2027-01-10'),
  ],
}, {
  ...baumanBase, id: 'bauman-chemistry', title: 'Шаг в будущее · химия', tags: ['Химия'],
  description: 'Можно было писать в одной или обеих волнах, в зачёт идёт лучший результат.',
  source: bmstu + 'khimiya', note: '8–11 классы, младшие могут выступать за 8 класс. Регистрация до начала выбранной волны. Проходные баллы ожидаются в конце декабря.',
  stages: [
    windowStage('wave-one', 'round', 'Первая волна · с 10:00 МСК', '2026-12-08', '2026-12-08', '13:00'),
    windowStage('wave-two', 'round', 'Вторая волна · с 10:00 МСК', '2026-12-13', '2026-12-13', '13:00'),
  ],
}, {
  ...baumanBase, id: 'bauman-math', title: 'Шаг в будущее · математика', tags: ['Математика'],
  description: 'Математический профиль с одной очной волной отбора. Место и время назначает площадка.',
  source: bmstu + 'FAQ', note: '8–11 классы, младшие могут выступать за 8 класс. У других профилей свои сроки.',
  stages: [
    registration(undefined, '2026-11-08'),
    windowStage('qualifying', 'round', 'Очный отбор · по расписанию площадки', '2026-11-16', '2026-11-22'),
  ],
})

const mipt = { organizer: 'МФТИ', mark: 'ФТ' }
const miptOnline = 'https://olymp-online.mipt.ru/'
for (const math of [true, false]) {
  const signup = math ? ['2026-10-10', '2026-10-31', '2026-11-06'] : ['2026-10-03', '2026-10-24', '2026-11-07']
  const dates = math ? ['2026-10-11', '2026-11-01', '2026-11-07'] : ['2026-10-04', '2026-10-25', '2026-11-08']
  listings.push({
    ...mipt, id: math ? 'mipt-math' : 'mipt-physics',
    title: math ? 'Физтех · математика' : 'Физтех · физика', tags: [math ? 'Математика' : 'Физика'],
    description: 'У каждого онлайн-тура своё окно записи. Для 11 класса дополнительно проводился очный тур отбора.',
    source: miptOnline + 'event/449', references: [miptOnline],
    note: '9–11 классы. Третий онлайн-тур и очный отбор только для 11 класса. Длительность онлайн-тура 4 часа.',
    stages: [
      ...dates.flatMap((date, i) => {
        const time = i === 1 ? '08:00' : '10:00'
        const title = 'тур ' + (i + 1) + (i === 2 ? ' · 11 класс' : '')
        return [
          windowStage('registration-' + i, 'registration', 'Запись на ' + title, '2026-09-07', signup[i], time),
          on('round-' + i, 'round', 'Онлайн-' + title + ' · ' + time + ' МСК', date),
        ]
      }),
      on('onsite', 'round', 'Дополнительный очный тур · 11 класс', '2026-11-22'),
      on('onsite-results', 'results', 'Результаты очного тура', '2026-12-02'),
      on('final', 'final', 'Финал', math ? '2027-02-14' : '2027-02-13'),
    ],
  })
}
listings.push({
  ...mipt, id: 'mipt-russian', title: 'Физтех · русский язык', tags: ['Русский язык'],
  description: 'Отдельный профиль с двухчасовым онлайн-отбором. Начать можно в любой день внутри окна.',
  source: miptOnline + 'event/449', note: '9–11 классы. Задания доступны тем, кто зарегистрировался до 30 октября.',
  stages: [
    registration('2026-09-07', '2026-10-30', '10:00'),
    windowStage('qualifying', 'round', 'Онлайн-тур', '2026-12-07', '2026-12-25'),
    on('final', 'final', 'Финал', '2027-02-13'),
  ],
}, {
  ...mipt, id: 'mipt-biology', title: 'Физтех · биология', tags: ['Биология'],
  description: 'Если пропустишь первую попытку или не пройдёшь отбор в декабре, можно попробовать в январе. Результаты не суммируются.',
  source: 'https://phystech-bio.ru/', references: ['https://phystech-bio.ru/articles/158'], application: 'https://phystech-bio.ru/pre-reg',
  note: '9–11 классы. Личный кабинет можно создать даже в день тура. Задания рассчитаны на 240 минут. Для финала потребуется отдельная запись.',
  stages: [
    registration(undefined, '2027-01-09', undefined, 'Создать кабинет до окончания отбора'),
    on('round-one', 'round', 'Первая попытка', '2026-12-20'),
    on('round-two', 'round', 'Вторая попытка · если не прошёл первую', '2027-01-09'),
    windowStage('final-enrolment', 'final', 'Запись по допуску · предварительно', '2027-01-18', '2027-01-31'),
    on('final', 'final', 'Очный финал', '2027-02-22'),
  ],
}, {
  ...mipt, id: 'mipt-chemistry', title: 'Физтех · химия', tags: ['Химия'],
  description: 'Дистанционный отбор и очный финал на площадках МФТИ. Для химии и биологии подходит один аккаунт.',
  source: 'https://phystech-chem.ru/', application: 'https://phystech-chem.ru/pre-reg',
  note: '7–11 классы. 10 января заканчивается отбор, отдельный срок регистрации не указан.',
  stages: [
    windowStage('qualifying', 'round', 'Дистанционный отбор', '2026-12-15', '2027-01-10'),
    on('final', 'final', 'Очный финал', '2027-02-21'),
  ],
}, {
  ...mipt, id: 'mipt-informatics', title: 'Физтех. Код будущего', organizer: 'МФТИ и фирма «1С»',
  tags: ['Информатика', 'Программирование'], description: 'Два онлайн-этапа по информатике и программированию, затем очный финал.',
  source: 'https://uc1.1c.ru/lp/olimpiada-nashe-buduschee/uchastnikam/',
  note: 'Регистрация была в августе и сентябре. Январский срок относится ко второму отборочному этапу, а не к приёму новых заявок.',
  stages: [
    { id: 'registration', kind: 'registration', title: 'Регистрация', dateLabel: 'Август — сентябрь 2026' },
    windowStage('round-one', 'round', 'Первый отбор', '2026-09-28', '2026-11-05'),
    windowStage('round-two', 'round', 'Второй отбор · по допуску', '2026-11-20', '2027-01-25'),
    { id: 'final', kind: 'final', title: 'Финал', dateLabel: 'Март 2027' },
  ],
}, {
  ...mipt, id: 'mipt-engineering', title: 'Физтех · инженерное дело',
  tags: ['Физика', 'Инженерные системы', 'Техническое творчество'],
  description: 'Два дистанционных отбора на платформе Abitu. На второй можно прийти независимо от результата первого.',
  source: 'https://olymp.mipt-rse.ru/', application: 'https://abitu.net/event/4957',
  note: '8–11 классы. Указаны даты выполнения заданий. Отдельное окно регистрации нужно проверить на платформе.',
  stages: [
    windowStage('qualifying-1', 'round', 'Первый отбор', '2026-10-15', '2026-11-25'),
    windowStage('appeal-1', 'results', 'Апелляция по первому отбору', '2026-12-01', '2026-12-02', '23:59'),
    windowStage('qualifying-2', 'round', 'Второй отбор', '2026-12-05', '2027-01-15'),
  ],
}, {
  ...mipt, id: 'mipt-science', title: 'Физтех · Старт в науку',
  tags: ['Наука', 'Физика', 'Проектная деятельность', 'Научно-технический'],
  description: 'В научно-техническом профиле две части отбора: онлайн-тест по физике и научная работа с тезисами.',
  source: 'https://start.mipt.ru/', references: [miptOnline],
  note: 'Сроки тестирования и подачи работы нужно сверить у организатора. Финал в Долгопрудном включает защиту и олимпиаду по физике.',
  stages: [windowStage('final', 'final', 'Очный финал · Долгопрудный', '2027-03-29', '2027-04-04')],
}, {
  id: 'pvg', title: 'Покори Воробьёвы горы!', organizer: 'МГУ и «Московский комсомолец»', mark: 'ПВГ', tone: 'sand',
  tags: ['География', 'Журналистика', 'Иностранный язык', 'История', 'Литература', 'Математика', 'Обществознание', 'Физика'],
  description: '5–11 классы и СПО. На каждый этап нужна новая регистрация. После активации заданий есть до 24 часов, по физике до 72, но не позже конца отбора.',
  source: 'https://pvg.mk.ru/', application: 'https://pvg.mk.ru/registration/',
  references: ['https://pvg.mk.ru/media/pvg2026_press-relis.pdf', 'https://pvg.mk.ru/media/docs/docs_2026-27/пвг_регламент_2026.pdf'],
  note: 'Для анкеты понадобятся справка об обучении и согласие. Отбор начинается 15 декабря в 12:00 МСК. 15 января завершается приём заданий, отдельный дедлайн регистрации не указан.',
  stages: [
    on('registration', 'registration', 'Открытие регистрации · 12:00 МСК', '2026-12-01'),
    windowStage('qualifying', 'round', 'Дистанционный отбор', '2026-12-15', '2027-01-15', '12:00'),
    { id: 'final', kind: 'final', title: 'Очный финал', dateLabel: 'Начало апреля 2027' },
  ],
})

// Merge on the stable application id, never on a display name or a subject.
// In particular, a subject with a separate application must not inherit all
// the profiles and levels attached to its old umbrella entry.
const items = new Map<string, Opportunity>(seasonProfiles.map(item => [item.id, item]))
const updates = new Map<string, Stage[]>(Object.entries(profileSchedules))
const sources: Record<string, string[]> = { ...profileSources }
const links: Record<string, string> = {}
const restricted = new Set<string>()
for (const record of listings) {
  const { id, title, organizer, tags, description, stages, source, application, note } = record
  const anchor = stages?.find(s => s.kind === 'registration') ?? stages?.[0]
  items.set(id, {
    id, title, organizer, tags, description, source, sourceKind: 'organizer', checkedAt,
    date: anchor?.end ?? anchor?.start,
    dateLabel: record.dateLabel ?? anchor?.dateLabel ?? 'Сроки уточняются',
    dateNote: note,
    category: record.category ?? 'Олимпиады',
    mark: record.mark ?? title.slice(0, 1),
    tone: record.tone ?? 'blue',
  })
  sources[id] = [...new Set([source, ...(record.references ?? [])])]
  if (record.restricted) restricted.add(id)
  if (application) links[id] = application
  if (stages) updates.set(id, stages)
}
export const seasonSources: Readonly<Record<string, string[]>> = sources
export const seasonRegistrationLinks: Readonly<Record<string, string>> = links
export const seasonAdmissionOnly: ReadonlySet<string> = restricted

export function withSeasonCatalog(base: readonly Opportunity[]): Opportunity[] {
  const catalog = new Map(base.map(item => [item.id, item]))
  for (const [id, item] of items) catalog.set(id, item)
  return [...catalog.values()]
}

export function withSeasonSchedules(base: Readonly<Record<string, readonly Stage[]>>): Record<string, Stage[]> {
  const schedules: Record<string, Stage[]> = {}
  for (const [id, stages] of Object.entries(base)) schedules[id] = [...stages]
  for (const [id, stages] of updates) {
    const byId = new Map((base[id] ?? []).map(stage => [stage.id, stage]))
    for (const stage of stages) byId.set(stage.id, stage)
    schedules[id] = [...byId.values()].sort((a, b) => (a.start ?? a.end ?? '~').localeCompare(b.start ?? b.end ?? '~'))
  }
  return schedules
}

export function withSeasonWindows(base: readonly RegistrationWindow[]): RegistrationWindow[] {
  const registrations = new Map<string, RegistrationWindow[]>()
  for (const [id, stages] of updates) {
    const windows = stages.flatMap(s => s.kind === 'registration' && s.end
      ? [{ id, label: s.dateLabel, start: s.start, end: s.end, closesAt: s.closesAt }] : [])
    if (windows.length) registrations.set(id, windows)
  }
  return [...base.filter(w => !registrations.has(w.id)), ...Array.from(registrations.values()).flat()]
}

