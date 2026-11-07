import { rsoshEntries } from './rsosh-2026'

export type DiplomaFields = {
  kind: string
  title: string
  profile: string
  year: string
  grade: string
  degree: string
  result: string
}

export const diplomaFields: { key: keyof DiplomaFields; label: string; placeholder?: string }[] = [
  { key: 'kind', label: 'Вид документа', placeholder: 'Диплом, грамота или сертификат' },
  { key: 'title', label: 'Олимпиада или конкурс' },
  { key: 'profile', label: 'Профиль' },
  { key: 'year', label: 'Год или учебный год', placeholder: '2025/2026' },
  { key: 'grade', label: 'Класс', placeholder: '11' },
  { key: 'degree', label: 'Степень', placeholder: 'I, II или III' },
  { key: 'result', label: 'Результат', placeholder: 'Победитель, призёр или участник' },
]

const names = [
  [/технологическ[а-я]+\s+диктант[а-я]*/iu, 'Всероссийский технологический диктант'],
  [/кейс\s*[-–—]\s*чемпионат[а-я]*\s+deadline/iu, 'DEADLINE'],
  [/отбор\s+на\s+ит[-– ]смену\s+в\s+[«"]?артеке/iu, 'Отбор на ИТ-смену в «Артеке»'],
  [/учебные\s+сборы\s+по\s+основам\s+военной\s+службы/iu, 'Учебные сборы по основам военной службы'],
  [/инженерн[а-я]+\s+каникул[а-я]*(?![а-я])/iu, 'Инженерные каникулы'],
  [/больш[а-я]+\s+этнографическ[а-я]+\s+диктант[а-я]*/iu, 'Большой этнографический диктант'],
  [/олимпиад[а-я]*\s+имени\s+(?:н\s*\.\s*н\s*\.\s*)?семенова/iu, 'Олимпиада имени Н. Н. Семёнова'],
  [/(?:^|[^а-яa-z])[iі!1][tт]\s*[-–—]?\s*каникул[а-я]*(?![а-я])/iu, 'IT-каникулы'],
  [/старт\s+в\s+инновации/iu, 'Старт в инновации'],
  [/(?:^|[^а-я])ш\s*[уy]\s*[сc]\s*[тt]\s*[рp]\s*[иi]\s*[кk](?![а-я])/iu, 'ШУСТРИК'],
  [/высш[а-я]+\s+проб[а-я]+/iu, 'Высшая проба'],
  [/олимпиад[а-я]*\s+школьников\s+[«"„]?ломоносов/iu, 'Ломоносов'],
  [/олимпиад[а-я]*\s+школьников\s+(?:спбгу|санкт-петербургского государственного университета)/iu, 'Олимпиада школьников СПбГУ'],
  [/национальн[а-я]+\s+технологическ[а-я]+\s+олимпиад[а-я]+/iu, 'Национальная технологическая олимпиада'],
  [/московск[а-я]+\s+олимпиад[а-я]+\s+школьников/iu, 'Московская олимпиада школьников'],
  [/всероссийск[а-я]+\s+олимпиад[а-я]+\s+школьников/iu, 'Всероссийская олимпиада школьников'],
] as const

const normalizeOlympiad = (value: string) => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[^а-яa-z0-9]+/g, ' ').trim()

const catalogNames = rsoshEntries.map(entry => ({
  ...entry,
  fullName: normalizeOlympiad(entry.title),
  aliases: [...entry.title.matchAll(/«([^»]+)»/g)].map(match => normalizeOlympiad(match[1])),
}))

export function findListedOlympiad(text: string) {
  const normalized = normalizeOlympiad(text)
  const quoted = [...text.matchAll(/[«"„]([^»"”]+)[»"”]/g)].map(match => normalizeOlympiad(match[1]))
  const exact = catalogNames.filter(entry => entry.fullName === normalized || entry.aliases.includes(normalized))
  if (exact.length === 1) return exact[0]
  const full = catalogNames.filter(entry => entry.fullName.split(' ').length >= 3 && ` ${normalized} `.includes(` ${entry.fullName} `))
  const candidates = catalogNames.filter(entry => entry.aliases.some(alias => quoted.includes(alias))
    || (full.includes(entry) && !full.some(other => other !== entry && ` ${other.fullName} `.includes(` ${entry.fullName} `))))
  return candidates.length === 1 ? candidates[0] : undefined
}

function single(values: string[]) {
  const unique = [...new Map(values.filter(Boolean).map(value => [value.toLocaleLowerCase('ru'), value])).values()]
  return unique.length === 1 ? unique[0] : ''
}

export function readDiplomaFields(text: string): DiplomaFields {
  const cleaned = text.normalize('NFKC').replace(/ё/giu, letter => letter === 'Ё' ? 'Е' : 'е')
  const inline = cleaned.replace(/\s+/g, ' ')
  const degreeText = inline.match(/(?:диплом\s+)?(III|II|I|[123]|[ІӀ]{1,3})(?:\s*[-–]\s*[йя])?\s+степен[ьи]/iu)?.[1] ?? ''
  const degree = ({ '1': 'I', '2': 'II', '3': 'III' } as Record<string, string>)[degreeText] ?? degreeText.toUpperCase().replace(/[ІӀ]/g, 'I')
  const academic = single([...inline.matchAll(/(20\d{2})\s*[/–—-]\s*(20\d{2}|\d{2})(?!\d)/g)].flatMap(([, first, last]) => {
    const end = last.length === 2 ? first.slice(0, 2) + last : last
    return Number(end) === Number(first) + 1 ? [first + '/' + end] : []
  }))
  // Two-digit ranges only count when introduced by a season label.
  const shortSeason = single([...inline.matchAll(/(?:[сф]езон|учебный год)\s*[:№]?\s*(\d{2})\s*[/–—-]\s*(\d{2})(?!\d)/giu)]
    .flatMap(([, first, last]) => Number(last) === Number(first) + 1 ? ['20' + first + '/20' + last] : []))
  const year = academic || shortSeason || single([...inline.matchAll(/(?<!\d)(20\d{2})(?!\d)/g)].map(match => match[1]))
  const grade = single([
    ...[...inline.matchAll(/(?<!\d)(?<!\d\s{0,5}[-–—]\s{0,5})([1-9]|1[01])\s*(?:[-–]\s*(?:й|го|м)|[«"]?[А-Я]{1,3}[»"]?)?\s*класс/giu)].map(match => match[1]),
    ...[...inline.matchAll(/класс\s*:\s*([1-9]|1[01])(?!\d)/giu)].map(match => match[1]),
  ])
  const labeledProfile = cleaned.match(/(?:профиль(?:\s+олимпиады)?|предмет)\s*[:—–]\s*([^\n]{2,100})/iu)?.[1]
  const quotedProfile = inline.match(/по\s+(?:профилю|предмету)\s+[«"„]([^»"”]{2,90})[»"”]/iu)?.[1]
  const plainProfile = cleaned.match(/по\s+(?:профилю|предмету)\s*[:—–]?\s*([^\n«»"„]{2,100})/iu)?.[1]
  const direction = inline.match(/направление\s*[:—–]?\s*[«"„]([^»"”]{2,90})[»"”]/iu)?.[1]
  const category = inline.match(/(?:в\s+секции|секция|номинация)\s*[:—–]?\s*[«"„]([^»"”]{2,90})[»"”]/iu)?.[1] ??
    cleaned.match(/секция\s*:\s*([^\n(]{2,90})/iu)?.[1]
  const subject = inline.match(/по\s+(информатике(?:\s+[^а-я\d(]{0,4}\(программирование\))?|русскому языку|труду\s*\(технологии\)|программированию на языке Python)/iu)?.[1]
  const profile = (quotedProfile ?? labeledProfile ?? direction ?? plainProfile ?? category ?? subject ?? '').split(/\s+(?:[1-9]|1[01])(?:[-–]\s*й)?\s*класс|\s+20\d{2}/iu)[0].replace(/^[«"„\s]+|[»"”\s.;]+$/g, '')
  const specific = names.slice(0, -1).filter(([pattern]) => pattern.test(inline)).map(([, name]) => name)
  const title = specific.length ? single(specific) : findListedOlympiad(inline)?.title ?? (names.at(-1)?.[0].test(inline) ? 'Всероссийская олимпиада школьников' :
    inline.match(/(?:олимпиад[а-я]*|конкурс[а-я]*|викторин[а-я]*|проект[а-я]*|конференци[а-я]*|фестивал[а-я]*|квест[а-я]*|программ[а-я]*)\s+(?:школьников\s+)?[«"„]([^»"”]{2,110})[»"”]/iu)?.[1] ??
    inline.match(/(?:олимпиад[а-я]*|конкурс[а-я]*|викторин[а-я]*|проект[а-я]*|конференци[а-я]*|фестивал[а-я]*|квест[а-я]*|программ[а-я]*)[^«»"„]{0,100}[«"„]([^»"”]{2,110})[»"”]/iu)?.[1] ?? '')
  const score = single([...inline.matchAll(/(?:набрав|с результатом)\s+(\d{1,4})\s+из\s+(\d{1,4})(?!\d)/giu)]
    .filter(([, points, total]) => Number(total) > 0 && Number(points) <= Number(total))
    .map(([, points, total]) => points + ' из ' + total + ' баллов'))
  const place = single([...inline.matchAll(/(?:за|занял(?:а|а?сь)?)\s+([123])(?:[-–][её])?\s+место/giu)]
    .map(match => match[1] + '-е место'))
  const distinctions = [
    /(?:^|[^а-я])победител[ьяюе][м]?(?![а-я])/iu.test(inline) ? 'Победитель' : '',
    /(?:^|[^а-я])призер(?:а|у|ом)?(?![а-я])/iu.test(inline) ? 'Призёр' : '',
    /лауреат(?:а|ом)?\s+(?:[iіӀ]{1,3}|[123])\s+степени/iu.test(inline) ? 'Лауреат' : '',
    /участи[ея]\s+в\s+полуфинале|сертификат\s+полуфиналиста/iu.test(inline) ? 'Полуфиналист' : '',
    /статус\s+финалиста|сертификат\s+финалиста/iu.test(inline) ? 'Финалист' : '',
    /прошел\s+(?:спецпрограмму|\d+-дневные учебные сборы)/iu.test(inline) ? 'Завершил обучение' : '',
  ].filter(Boolean)
  const participation = /участник(?:а|у|ом)?(?![а-я])|при\s*нял(?:а|\s*\(\s*а\s*\))?\s+участие|за\s+участие\s+в\s+(?:технической\s+)?олимпиаде/iu.test(inline)
  const result = score || place || single(distinctions) || (!distinctions.length && participation ? 'Участник' : '')
  const kind = (inline.match(/(?:^|[^а-я])(диплом|грамота|сертификат|свидетельство)(?![а-я])/iu)?.[1] ??
    inline.match(/(сертификат)\s+подтверждает,?\s+что/iu)?.[1] ?? '').toLocaleLowerCase('ru')
  return { title: title.trim(), profile, year, grade, degree, result, kind: kind && kind[0].toLocaleUpperCase('ru') + kind.slice(1) }
}
