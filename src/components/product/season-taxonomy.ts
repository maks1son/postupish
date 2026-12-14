import { opportunities, type Opportunity } from './opportunities-data.ts'
import { rsoshEntries } from './rsosh-2026.ts'
import { lomonosovProfiles, ntoProfiles } from './season-profiles.ts'

// These are routes through the season, not official names of RSOSh profiles.
// The first list is readable in the picker; the second recognizes a student's
// shorthand. Crossovers are applied to profiles, never recursively to a user.
function family<Id extends string>(id: Id, title: string, subjects: string[], aliases: string[]) {
  return { id, title, subjects, aliases }
}
export const seasonFamilies = [
  family('math', 'Математика',
    ['Математика', 'Вероятность и статистика', 'Математическое моделирование', 'Криптография'],
    ['матем', 'матеша', 'матан', 'математика и криптография', 'матмоделирование', 'алгебра', 'геометрия', 'комбинаторика', 'теория вероятностей', 'статистика', 'матстат', 'теорвер']),
  family('informatics', 'Информатика',
    ['Информатика', 'Программирование', 'Анализ данных', 'Искусственный интеллект', 'Информационная безопасность'],
    ['инфа', 'инф', 'ит', 'it', 'икт', 'ИИ', 'AI', 'ML', 'машинное обучение', 'большие данные', 'data science', 'инфобез', 'кибербезопасность', 'безопасность информационных технологий', 'компьютерная безопасность', 'информатика и программирование', 'информационные и коммуникационные технологии', 'промышленное программирование', 'информационные технологии', 'программная инженерия', 'спортивное программирование', 'алгоритмы', 'кодинг', 'веб-разработка', 'веб разработка', 'разработка', 'разработка игр', 'робототехника и программирование']),
  family('physics', 'Физика',
    ['Физика', 'Механика', 'Энергетика', 'Электроника', 'Квантовый инжиниринг'],
    ['физ', 'физика и техника', 'физтех', 'оптика', 'радиофизика', 'ядерная физика', 'квантовая физика']),
  family('engineering', 'Инженерия',
    ['Инженерные системы', 'Техническое творчество', 'Робототехника', 'Моделирование', 'Технология'],
    ['инженерные науки', 'инженерное дело', 'инженерная', 'научно-технический', 'техника и технологии', 'высокие технологии', 'технологии', 'роботы', 'робототехнические системы', 'мехатроника', 'проектирование', 'черчение', 'труд', 'труд технология', 'труд (технология)', '3d-моделирование', '3d моделирование', 'инженерно-техническое творчество', 'беспилотные авиационные системы', 'бас']),
  family('astronomy', 'Астрономия',
    ['Астрономия', 'Астрофизика', 'Космонавтика', 'Спутниковые системы'],
    ['астра', 'астро', 'космос', 'планетология', 'космические технологии', 'астрономия и науки о земле', 'астрономия и астрофизика']),
  family('chemistry', 'Химия',
    ['Химия', 'Инфохимия', 'Биохимия', 'Химический инжиниринг', 'Материаловедение'],
    ['хим', 'химические технологии', 'органическая химия', 'неорганическая химия', 'нанотехнологии', 'наносистемы и химический инжиниринг']),
  family('biology', 'Биология',
    ['Биология', 'Генетика', 'Ботаника', 'Биотехнологии', 'Экология'],
    ['био', 'биол', 'аграрная генетика', 'агрогенетика', 'геномное редактирование', 'микробиология', 'молекулярная биология', 'зоология', 'современная ботаника', 'биоинженерия', 'биоинформатика']),
  family('medicine', 'Медицина',
    ['Медицина', 'Фундаментальная медицина', 'Биология', 'Химия', 'Генетика', 'Реабилитационная инженерия'],
    ['мед', 'медбио', 'медицинская биология', 'фармация', 'фармацевтика', 'лечебное дело', 'анатомия', 'физиология', 'здоровье', 'здравоохранение', 'первая помощь']),
  family('geography', 'География',
    ['География', 'Геология', 'Науки о Земле', 'Картография', 'Урбанистика'],
    ['гео', 'геогр', 'геоинформатика', 'геодезия', 'география и геология', 'геопространственные данные', 'гис', 'климатология', 'краеведение']),
  family('ecology', 'Экология',
    ['Экология', 'Агроэкология', 'Устойчивое развитие', 'Охрана природы'],
    ['эко', 'окружающая среда', 'экологическая безопасность', 'агроэкологический контроль', 'природопользование', 'климат', 'экологические проекты']),

  family('economics', 'Экономика',
    ['Экономика', 'Финансовая грамотность', 'Предпринимательство', 'Основы бизнеса', 'Финансовая безопасность', 'Финтех'],
    ['экон', 'эконом', 'финграм', 'финграма', 'финграмотность', 'фин грамотность', 'фин. грамотность', 'финансовая грамотность и экономика', 'финансы', 'бизнес', 'бизнес-планирование', 'менеджмент', 'маркетинг', 'предпринимательская деятельность', 'биоэкономика', 'финансовые технологии', 'современный менеджер', 'финансовые рынки', 'микроэкономика', 'макроэкономика', 'экономика и предпринимательство', 'экономика (экономика/предпринимательство)', 'бизнес-информатика', 'инвестиции']),
  family('society', 'Обществознание',
    ['Обществознание', 'Социология', 'Политология', 'Философия', 'Международные отношения', 'Право'],
    ['общество', 'общага', 'общ', 'обществоведение', 'социальные науки', 'социально-гуманитарные науки', 'гуманитарные и социальные науки', 'международные отношения и глобалистика', 'глобалистика', 'религиоведение', 'теология', 'этика', 'основы российской государственности', 'государство', 'основы безопасности и защиты родины', 'обзр', 'обж', 'основы безопасности жизнедеятельности']),
  family('law', 'Право',
    ['Право', 'Правоведение', 'Юриспруденция', 'Основы российской государственности'],
    ['юрист', 'юридические науки', 'права человека', 'конституционное право', 'основы права', 'международное право']),
  family('history', 'История',
    ['История', 'История искусств', 'Культурология', 'Религиоведение', 'Востоковедение'],
    ['ист', 'история россии', 'история отечества', 'всемирная история', 'археология', 'музееведение', 'история искусства и культуры', 'основы православной культуры', 'краеведение']),
  family('psychology', 'Психология',
    ['Психология', 'Социальная психология', 'Психология образования', 'Педагогика'],
    ['псих', 'психология и педагогика', 'психолого-педагогическое направление', 'нейропсихология', 'когнитивные науки']),
  family('pedagogy', 'Педагогика',
    ['Педагогика', 'Образование и педагогика', 'Психология', 'Наставничество'],
    ['пед', 'образование', 'педагогическое образование', 'педагогика и психология', 'учитель', 'преподавание', 'профориентация']),

  family('russian', 'Русский язык',
    ['Русский язык', 'Филология', 'Лингвистика', 'Родные языки'],
    ['русский', 'рус', 'рус яз', 'русский и родной язык', 'русистика', 'словесность', 'родной язык']),
  family('languages', 'Иностранные языки',
    ['Иностранные языки', 'Восточные языки', 'Лингвистика', 'Перевод', 'Востоковедение'],
    ['иностранный язык', 'иняз', 'ин яз', 'языки', 'англ', 'нем', 'франц', 'английский', 'немецкий', 'французский', 'испанский', 'итальянский', 'китайский', 'японский', 'корейский', 'арабский', 'турецкий', 'португальский', 'латинский', 'english', 'лингва', 'языкознание', 'переводоведение', 'иноязычная коммуникация']),
  family('literature', 'Литература',
    ['Литература', 'Филология', 'Творческое письмо', 'Поэзия', 'Проза'],
    ['литра', 'лит', 'лит-ра', 'литературное творчество', 'русская литература', 'зарубежная литература', 'писательство', 'словесность', 'чтение', 'эссеистика', 'сочинение', 'эссе']),
  family('art', 'Искусство',
    ['Искусство', 'Рисование', 'Живопись', 'История искусств', 'Культурология'],
    ['изо', 'рисунок', 'изобразительное искусство', 'искусствоведение', 'академический рисунок', 'история искусства и культуры', 'мировая художественная культура', 'искусство (мировая художественная культура)', 'мхк', 'графика', 'скульптура', 'композиция', 'художественное творчество', 'иллюстрация']),
  family('design', 'Дизайн',
    ['Дизайн', 'Архитектура', 'Черчение', 'Композиция', 'Компьютерная графика'],
    ['графический дизайн', 'архитектура и искусство', 'дизайн среды', 'цифровой дизайн', 'компьютерное моделирование и графика', 'моделирование и графика', 'технический рисунок и декоративная композиция', 'промышленный дизайн', 'дизайн одежды', 'дизайн и технологии', '3d', 'веб-дизайн']),
  family('media', 'Медиа',
    ['Журналистика', 'Медиакоммуникации', 'Фотография', 'Кино', 'Анимация'],
    ['жур', 'журфак', 'журналист', 'сми', 'новые медиа', 'медиа и коммуникации', 'медиатехнологии', 'медиатворчество', 'медиапроекты', 'фото', 'видео', 'документалистика', 'кинематограф', 'режиссура кино', 'видеомонтаж', 'телевидение', 'блогинг']),
  family('music', 'Музыка',
    ['Музыка', 'Вокал', 'Исполнительское искусство', 'Инструментальное творчество'],
    ['музыкальное искусство', 'музыкальное творчество', 'пение', 'фортепиано', 'инструментальное исполнительство', 'хор', 'хоровое пение', 'скрипка', 'музыковедение', 'композитор']),
  family('theatre', 'Театр',
    ['Театр', 'Актёрское мастерство', 'Сценическая речь', 'Хореография'],
    ['театр и кино', 'театральное искусство', 'театральное творчество', 'актёр', 'сцена', 'художественное слово', 'чтецы', 'театр моды', 'режиссура', 'танцы', 'танец', 'драматургия', 'сценическое искусство']),

  family('sport', 'Спорт',
    ['Спорт', 'Физическая культура', 'Шахматы', 'Киберспорт', 'ГТО'],
    ['физра', 'физ-ра', 'физкультура', 'физическая культура и спорт', 'спортивные соревнования', 'футбол', 'баскетбол', 'волейбол', 'лёгкая атлетика', 'олимпийское движение']),
  family('volunteering', 'Волонтёрство',
    ['Волонтёрство', 'Добровольчество', 'Социальные проекты', 'Благотворительность'],
    ['волонтёр', 'волонтёры', 'доброволец', 'добровольцы', 'социальное проектирование', 'социальные инициативы', 'общественная деятельность', 'эковолонтёрство', 'медиаволонтёрство']),
  family('projects', 'Проекты и наука',
    ['Наука', 'Проектная деятельность', 'Исследования', 'Междисциплинарные проекты', 'Изобретательство'],
    ['научные проекты', 'проект', 'проекты', 'проектирование и исследования', 'проектная работа', 'исследовательская деятельность', 'исследовательские проекты', 'исследовательская работа', 'научная работа', 'научно-исследовательская работа', 'междисциплинарные', 'стартапы', 'предпрофессиональная', 'естественные науки', 'научное творчество', 'научно-техническое творчество']),
]

export type SeasonFamilyId = typeof seasonFamilies[number]['id']
export type SeasonProfile = {
  title: string
  level?: 'I' | 'II' | 'III'
  familyIds: SeasonFamilyId[]
  source?: string
  note?: string
}
export type SeasonMatch = {
  id: string
  opportunity: Opportunity
  familyIds: SeasonFamilyId[]
  profiles: SeasonProfile[]
}
type Profile = Omit<SeasonProfile, 'familyIds'> & { subjects?: string[] }

const normalized = (value: string) => value.normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё', 'е')
  .replace(/[‐‑‒–—−]/g, '-').replaceAll(' ', ' ').replace(/\s+/g, ' ').trim()
const titleCase = (s: string) => s.charAt(0).toLocaleUpperCase('ru') + s.slice(1)

// Exact organizer names and deliberately asymmetric bridges. A medical route
// includes biology and chemistry, but selecting chemistry must not auto-select
// the whole medical route. Profiles can still appear in more than one route.
const crossovers: Record<string, SeasonFamilyId[]> = {
  'Вероятность и статистика': ['informatics'],
  'Математика и криптография': ['informatics'],
  'Финансовая грамотность и предпринимательство': ['economics'],
  'Криптография': ['informatics'],
  'Анализ данных': ['math'],
  'Математическое моделирование и искусственный интеллект': ['math', 'informatics'],
  'Механика и математическое моделирование': ['math', 'physics', 'engineering'],
  'Механика': ['engineering'],
  'Астрофизика': ['physics'],
  'Физико-математическое направление': ['physics', 'math'],
  'Космонавтика': ['engineering'],
  'Астрономия и науки о земле': ['geography'],
  'Спутниковые системы': ['engineering'],
  'Аэрокосмические системы': ['engineering', 'astronomy'],
  'Анализ космических снимков и геопространственных данных': ['geography', 'astronomy'],
  'Техническое творчество': ['projects'],
  'Робототехника': ['informatics'],
  'Высокие технологии': ['chemistry', 'physics', 'math', 'biology'],
  'Естественные науки': ['chemistry', 'biology', 'physics'],
  'Квантовый инжиниринг': ['engineering'],
  'Компьютерное моделирование и графика': ['engineering'],
  'Биоэкономика': ['biology'],
  'Биохимия': ['biology', 'medicine'],
  'Инфохимия': ['informatics'],
  'Биоинформатика': ['informatics'],
  'Биотехнологии': ['medicine'],
  'Фундаментальная медицина': ['biology'],
  'Агроэкологический контроль': ['biology'],
  'Агроэкология': ['biology'],
  'Финансовая безопасность': ['law'],
  'Философия. Этика. Религиоведение': ['society', 'history'],
  'Теология': ['history'],
  'Основы православной культуры': ['society'],
  'Гуманитарные и социальные науки': ['history'],
  'Информатика и вычислительная техника': ['informatics'],
  'Основы российской государственности': ['history'],
  'Образование и педагогика': ['psychology'],
  'Психология образования': ['pedagogy'],
  'Родные языки': ['languages'],
  'Изобразительное искусство': ['design'],
  'Рисунок': ['design'],
  'Академический рисунок': ['design'],
  'Технический рисунок и декоративная композиция': ['art'],
  'Фотография': ['art'],
  'Кино': ['theatre'],
  'Художественное слово': ['literature'],
  'Социальные проекты': ['projects'],
  'Стартапы': ['economics'],
  'Эковолонтёрство': ['ecology'],
  'Медиаволонтёрство': ['media'],
  'Программная инженерия в финансовых технологиях': ['economics', 'informatics'],
  'Автоматизация бизнес-процессов': ['economics', 'engineering'],
  'Цифровые сенсорные системы': ['engineering'],
  'Гибкая и молекулярная электроника': ['engineering'],
  'Химические промтехнологии': ['engineering'],
  'Интеллектуальные робототехнические системы': ['engineering'],
  'Водные робототехнические системы': ['engineering'],
  'Летающая робототехника': ['engineering'],
  'Технологии беспроводной связи': ['engineering'],
  'Реабилитационная инженерия': ['engineering'],
  'Инженерные биологические системы': ['engineering', 'biology'],
  'Инженерные сети городов будущего': ['engineering'],
  'Моделирование в биотехнологиях': ['biology', 'medicine'],
  'Урбанистика': ['design'],
  'Анализ данных и принятие решений': ['math', 'informatics'],
  'Большие данные и машинное обучение': ['informatics', 'math'],
  'Разработка компьютерных игр': ['informatics', 'design'],
  'Технологии виртуальной реальности': ['informatics', 'design'],
  'Разработка мобильных приложений': ['informatics'],
  'Химические источники тока': ['chemistry', 'engineering'],
  'Ядерные технологии': ['engineering', 'physics'],
  'Интеллектуальные энергетические системы': ['engineering', 'physics'],
  'Автономные транспортные системы': ['engineering'],
  'Технологии дополненной реальности': ['informatics', 'design'],
  'Спутниковые и аэрокосмические системы': ['astronomy', 'engineering'],
  'Виртуальная реальность: разработка компьютерных игр': ['informatics', 'design'],
}

const familyByName = new Map<string, SeasonFamilyId>()
const direct = new Map<string, Set<SeasonFamilyId>>()
const related = new Map<string, Set<SeasonFamilyId>>()
function indexTerm(index: Map<string, Set<SeasonFamilyId>>, name: string, ids: SeasonFamilyId[]) {
  const key = normalized(name)
  index.set(key, new Set([...(index.get(key) ?? []), ...ids]))
}
for (const { id, title, subjects, aliases } of seasonFamilies) {
  familyByName.set(normalized(title), id)
  for (const word of [id, title, ...subjects, ...aliases]) indexTerm(direct, word, [id])
}
for (const [label, ids] of Object.entries(crossovers)) indexTerm(related, label, ids)

function idsForTerm(value: string) {
  const key = normalized(value)
  const ids = direct.get(key) ?? (key.endsWith(' язык') ? direct.get(key.slice(0, -5)) : undefined)
  return [...new Set([...(ids ?? []), ...(related.get(key) ?? [])])]
}

// Do not invent an interest if the profile was empty or had unfamiliar labels.
// Respect the first interest as the initial scene and collapse synonyms.
export function familiesForInterests(interests: readonly string[]): SeasonFamilyId[] {
  const result = new Set<SeasonFamilyId>()
  function add(value: string) {
    const key = normalized(value)
    const preferred = familyByName.get(key)
    if (preferred) { result.add(preferred); return }
    const ids = direct.get(key) ?? idsForTerm(key)
    for (const id of ids) result.add(id)
  }
  for (const interest of interests) {
    for (const term of normalized(interest).split(/[,;+&/|]+/)) {
      if (idsForTerm(term).length) add(term)
      else for (const word of term.split(/\s+и\s+/)) add(word)
    }
  }
  return [...result]
}

// A row in the official register is not necessarily one registration. Where
// organizers have different forms, route the level to the actual profile id,
// never all of MOSH to Arabic, all of Bauman to mathematics, etc.
const splitRegistration: Record<number, Record<string, string>> = {
  6: { 'промышленное программирование': 'hse-code' },
  12: { 'география': 'herzen-geography', 'иностранный язык': 'herzen-languages' },
  16: {
    'информатика': 'innopolis-informatics', 'робототехника': 'innopolis-robotics',
    'информационная безопасность': 'innopolis-security', 'искусственный интеллект': 'innopolis-ai',
  },
  26: {
    'астрономия': 'mos-astronomy', 'география': 'mos-geography', 'лингвистика': 'mos-linguistics',
    'информатика': 'mos-informatics', 'изобразительное искусство': 'mos-art', 'история искусств': 'mos-art-history',
    'математика': 'mos-math', 'физика': 'mos-physics', 'химия': 'mos-chemistry', 'генетика': 'mos-genetics',
    'история': 'mos-history', 'вероятность и статистика': 'mos-statistics', 'робототехника': 'mos-robotics',
    'обществознание': 'mos-social', 'предпрофессиональная': 'mos-preprofessional', 'экология': 'mos-ecology',
    'право': 'mos-law', 'финансовая грамотность': 'mos-finance', 'экономика': 'mos-economics',
  },
  35: Object.fromEntries(lomonosovProfiles.map(([key, , name]) => [normalized(name), 'lomonosov-' + key])),
  38: {
    'математика': 'mipt-math', 'физика': 'mipt-physics', 'биология': 'mipt-biology', 'химия': 'mipt-chemistry',
    'информатика и программирование': 'mipt-informatics', 'научно-технический': 'mipt-science',
  },
  39: {
    'физика': 'bauman-physics', 'инженерное дело': 'bauman-engineering', 'информатика': 'bauman-informatics',
    'компьютерное моделирование и графика': 'bauman-graphics', 'химия': 'bauman-chemistry',
  },
}
const profileIndex = new Map<string, Profile[]>()
const roman = ['I', 'II', 'III'] as const
for (const row of rsoshEntries) {
  if (row.number === 3) continue // 34 live NTO profiles from the organizer, including all 23 listed ones.
  row.levels.forEach((value, index) => {
    if (value === '—') return
    for (const label of value.split(',').map(s => s.trim())) {
      const id = splitRegistration[row.number]?.[normalized(label)] ?? row.existingId ?? 'rsosh-' + row.number
      const list = profileIndex.get(id) ?? []
      list.push({ title: titleCase(label), level: roman[index] })
      profileIndex.set(id, list)
    }
  })
}

// Organizer pages supply participation conditions and non-listed profiles.
// They must not inherit the level of a neighboring subject.
const hseLinks: Record<string, string> = {
  'Биология': 'biology',
  'Востоковедение': 'vostok',
  'Восточные языки': 'lang-orient',
  'Дизайн': 'design',
  'Журналистика': 'journ',
  'Инженерные науки': 'electronics',
  'Иностранный язык': 'lang',
  'Информатика': 'it',
  'История': 'history',
  'История искусств': 'arthist',
  'Культурология': 'culture',
  'Математика': 'math',
  'Международные отношения': 'inter',
  'Обществознание': 'soc',
  'Основы бизнеса': 'business',
  'Право': 'law',
  'Промышленное программирование': 'devcode',
  'Психология': 'psy',
  'Русский язык': 'rus',
  'Социология': 'sociology',
  'Филология': 'literature',
  'Философия': 'phil',
  'Финансовая грамотность': 'finance',
  'Химия': 'chemistry',
  'Экономика': 'eco',
}
for (const id of ['hse', 'hse-code']) {
  for (const profile of profileIndex.get(id) ?? []) {
    const slug = hseLinks[profile.title]
    if (!slug) continue
    profile.source = `https://olymp.hse.ru/mmo/${slug}`
    profile.note = ['history', 'math', 'rus', 'literature', 'finance'].includes(slug)
      ? '7–11 классы' : slug === 'chemistry' ? '8–11 классы' : '9–11 классы'
    if (slug === 'devcode') profile.note += ' · отдельная регистрация'
    if (slug === 'lang') profile.note += ' · английский, испанский, немецкий или французский'
  }
}
profileIndex.set('hse-data', [{ title: 'Анализ данных', source: 'https://olymp.hse.ru/mmo/data', note: 'DANO · задания за 9–11 классы, первый тур открыт всем. Отдельная регистрация.' }])

// Extra organizer profiles are real choices under the same registration,
// not new entries or recipients of the neighbouring RSOSh level.
const gazpromSource = 'https://gazprom.etu.ru/#/schedule'
profileIndex.set('gazprom', [
  ...(profileIndex.get('gazprom') ?? []).map(profile => ({
    ...profile, source: gazpromSource,
    ...(profile.title === 'Инженерное дело' ? { subjects: [profile.title, 'Техническое творчество'] } : {}),
  })),
  ...['Математика', 'Химия', 'Экономика'].map(title => ({
    title, source: gazpromSource, note: '8–11 классы и 1–2 курсы СПО после 9 класса · отдельная работа, без уровня РСОШ',
  })),
])
profileIndex.set('itmo', [
  ...(profileIndex.get('itmo') ?? []),
  { title: 'Научно-технический', subjects: ['Техническое творчество', 'Наука'],
    source: 'https://olymp.itmo.ru/p/scitech2027', note: '9–11 классы · проектный профиль без уровня РСОШ' },
])

// «Предпрофессиональная» is the register profile. Its practices have
// different teams and materials, not a fourth registration of their own.
const preprofessional = profileIndex.get('mos-preprofessional')?.[0]
if (preprofessional) {
  for (const [id, practice] of [['mos-engineering', 'Инженерия'], ['mos-research', 'Исследования'], ['mos-it', 'Информационные технологии']]) {
    profileIndex.set(id, [{
      ...preprofessional, note: `${practice} · 8–11 классы. На практику: от 30 баллов по каждому из трёх предметов и от 150 суммарно.`,
      subjects: ['Предпрофессиональная', practice], source: 'https://predprof.olimpiada.ru/news/390',
    }])
  }
}
profileIndex.set('mos-informatics-senior', (profileIndex.get('mos-informatics') ?? []).map(p => ({ ...p, note: '10–11 классы' })))

const spbuGrades: Record<string, string> = {
  'Биология': '5–11', 'География': '6–11', 'История': '6–11', 'Математика': '6–11',
  'Гуманитарные и социальные науки': '9–11 · история и обществознание',
  'Иностранный язык': '7–11 · английский, испанский, китайский, немецкий, французский',
  'Информатика': '7–11', 'Филология': '7–11 · английский, испанский, немецкий, французский',
  'Обществознание': '8–11', 'Право': '7–11', 'Журналистика': '9–11', 'Медицина': '7–11',
  'Международные отношения': '9–11', 'Политология': '9–11', 'Физика': '8–11',
  'Философия': '9–11 · также этика и религиоведение', 'Химия': '8–11', 'Экономика': '8–11',
  'Инженерные системы': '8–11 · математика, информатика, физика и химия',
  'Математическое моделирование и искусственный интеллект': '9–11', 'Психология': '9–11',
  'Современная ботаника': '7–11 · без уровня',
  'Современный менеджер': '8–11 · иностранный язык, математика и обществознание · без уровня',
  'Теология': '5–11 · без уровня',
}
const spbuSubjects: Record<string, string[]> = {
  'Филология': ['Иностранные языки'],
  'Современный менеджер': ['Экономика', 'Иностранные языки', 'Математика', 'Обществознание'],
  'Инженерные системы': ['Инженерные системы', 'Математика', 'Информатика', 'Физика', 'Химия'],
  'Философия': ['Философия', 'Религиоведение'],
}
const listedProfiles = (id: string, title: string) => profileIndex.get(id)?.find(p => p.title === title)
profileIndex.set('spbu', Object.entries(spbuGrades).map(([title, grades]) => ({
  ...listedProfiles('spbu', title), title, note: grades.replace('11', '11 классы'),
  source: 'https://sch-olymp.spbu.ru/', subjects: spbuSubjects[title],
})))

const ranepa = [...(profileIndex.get('ranepa') ?? []), { title: 'Филология' }]
profileIndex.set('ranepa', ranepa.map(profile => {
  const language = profile.title === 'Иностранный язык' ? ' · английский или китайский' : ''
  const classes = profile.title === 'Финансовая грамотность' ? '6–7, 8–9 и 10–11' : '8–9 и 10–11'
  return { ...profile, source: 'https://www.ranepa.ru/olymp/', note: `Зачётные группы: ${classes} классы${language}` }
}))
const plekhanov = [
  'Русский язык', 'Экономика', 'Финансовая грамотность', 'Предпринимательство', 'Журналистика',
  'Иностранный язык', 'Экология', 'Беспилотные авиационные системы', 'Информатика', 'Математика',
]
profileIndex.set('plekhanov', plekhanov.map(title => ({
  ...listedProfiles('plekhanov', title), title, source: 'https://www.rea.ru/pk/entrant/posh',
  note: title === 'Экономика' ? 'Экономика и предпринимательство' : undefined,
})))
for (const [key, event, title, , note] of lomonosovProfiles) {
  const id = 'lomonosov-' + key
  const level = listedProfiles(id, title)?.level
  if (key === 'english') {
    profileIndex.set(id, ['Английский язык', 'Немецкий язык', 'Французский язык'].map((name, i) => ({
      title: name, level, note: 'Только один язык на выбор', source: `https://olymp.msu.ru/rus/event/${event + i}/`,
    })))
  } else {
    profileIndex.set(id, [{ title, level, note, source: `https://olymp.msu.ru/rus/event/${event}/` }])
  }
}
profileIndex.set('nto', ntoProfiles.map(({ title, level, note, source, subjects }) => ({
  title, level, note, source, subjects: [title, ...subjects],
})))

const msuIds = lomonosovProfiles.map(([key]) => 'lomonosov-' + key)
function matchingFamilies(terms: readonly string[], selected: Set<string>) {
  return [...new Set(terms.flatMap(idsForTerm).filter(id => selected.has(id)))]
}

/**
 * One registration -> one entry, irrespective of how many interests matched.
 * Date windows and eligibility are intentionally separate: neither expired
 * opportunities nor profiles with unknown dates disappear from the season.
 * Pass every family id for the full gallery; [] explicitly means no interests.
 */
export function seasonForFamilies(
  ids: readonly string[], catalog: readonly Opportunity[] = opportunities,
): SeasonMatch[] {
  const selected = new Set(ids)
  if (!selected.size) return []
  const byId = new Map<string, Opportunity>()
  for (const item of catalog) {
    const prev = byId.get(item.id)
    byId.set(item.id, prev ? { ...item, tags: [...new Set([...prev.tags, ...item.tags])] } : item)
  }

  const result: SeasonMatch[] = []
  for (const opportunity of byId.values()) {
    const { id } = opportunity
    let profiles = profileIndex.get(id) ?? []
    if (id === 'lomonosov') {
      // Existing tracked umbrella entries stay valid in the old application
      // store. In the new catalog prefer each separate registration exactly once.
      profiles = msuIds.filter(key => !byId.has(key)).flatMap(key => profileIndex.get(key) ?? [])
      if (!profiles.length) continue
    }
    const matches = profiles.flatMap(({ subjects, ...p }) => {
      const familyIds = matchingFamilies(subjects ?? [p.title], selected)
      return familyIds.length ? [{ ...p, familyIds }] : []
    })
    // Tags on the old umbrella include other, separately registered, subjects.
    // Arabic is a language profile, not a second Russian/linguistics contest.
    const labels = id === 'mos-arabic' ? ['Арабский язык'] : opportunity.tags
    const tags = id === 'lomonosov' ? [] : matchingFamilies(labels, selected)
    const familyIds = [...new Set([...matches.flatMap(m => m.familyIds), ...tags])]
    if (familyIds.length) result.push({ id, opportunity, familyIds, profiles: matches })
  }
  return result
}

// Search is narrower than subscription. Slang for *one* subject must not
// expand to all related subjects (e.g. «финграм» must not find every startup).
const searchAliases = new Map(Object.entries({
  финграм: 'финансовая грамотность', финграмотность: 'финансовая грамотность',
  финграма: 'финансовая грамотность', fingram: 'финансовая грамотность',
  финбез: 'финансовая безопасность', общага: 'обществознание', инфа: 'информатика',
  ии: 'искусственный интеллект', ai: 'искусственный интеллект', мл: 'машинное обучение', ml: 'машинное обучение',
  инфобез: 'информационная безопасность', икт: 'информационные и коммуникационные технологии',
  изо: 'изобразительное искусство', физра: 'физическая культура', литра: 'литература',
  физкультура: 'физическая культура', иняз: 'иностранн',
  обж: 'основы безопасности', обзр: 'основы безопасности и защиты родины',
  матеша: 'математика', экон: 'экономик',
}))
const searchText = (value: string) => normalized(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function matchesSeasonQuery(query: string, match: SeasonMatch): boolean {
  const clean = searchText(query).replaceAll('фин грамотность', 'финграм')
  if (!clean) return true
  const { opportunity, profiles } = match
  const fields = [opportunity.title, opportunity.organizer, opportunity.mark, ...opportunity.tags,
    ...profiles.flatMap(p => [p.title, p.note ?? ''])].map(searchText)
  return clean.split(' ').every(term => {
    const key = searchAliases.get(term) ?? term
    return fields.some(field => field.includes(key))
  })
}
