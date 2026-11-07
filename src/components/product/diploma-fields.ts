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
    ...[...inline.matchAll(/(?<![\d–—-])([1-9]|1[01])\s*(?:[-–]\s*(?:й|го|м))?\s*класс/giu)].map(match => match[1]),
    ...[...inline.matchAll(/класс\s*:\s*([1-9]|1[01])(?!\d)/giu)].map(match => match[1]),
  ])
  const labeledProfile = cleaned.match(/(?:профиль(?:\s+олимпиады)?|предмет)\s*[:—–]\s*([^\n]{2,100})/iu)?.[1]
  const quotedProfile = inline.match(/по\s+(?:профилю|предмету)\s+[«"„]([^»"”]{2,90})[»"”]/iu)?.[1]
  const plainProfile = cleaned.match(/по\s+(?:профилю|предмету)\s*[:—–]?\s*([^\n«»"„]{2,100})/iu)?.[1]
  const direction = inline.match(/направление\s*[:—–]?\s*[«"„]([^»"”]{2,90})[»"”]/iu)?.[1]
  const profile = (quotedProfile ?? labeledProfile ?? direction ?? plainProfile ?? '').split(/\s+(?:[1-9]|1[01])(?:[-–]\s*й)?\s*класс|\s+20\d{2}/iu)[0].replace(/^[«"„\s]+|[»"”\s.;]+$/g, '')
  const specific = names.slice(0, -1).filter(([pattern]) => pattern.test(inline)).map(([, name]) => name)
  const title = specific.length ? single(specific) : names.at(-1)?.[0].test(inline) ? 'Всероссийская олимпиада школьников' :
    inline.match(/(?:олимпиад[а-я]*|конкурс[а-я]*|викторин[а-я]*|проект[а-я]*)\s+(?:школьников\s+)?[«"„]([^»"”]{2,110})[»"”]/iu)?.[1] ??
    inline.match(/(?:олимпиад[а-я]*|конкурс[а-я]*|викторин[а-я]*|проект[а-я]*)[^«»"„]{0,100}[«"„]([^»"”]{2,110})[»"”]/iu)?.[1] ?? ''
  const scores = [...inline.matchAll(/набрав\s+(\d{1,4})\s+из\s+(\d{1,4})\s+балл/giu)]
    .filter(([, points, total]) => Number(total) > 0 && Number(points) <= Number(total))
    .map(([, points, total]) => points + ' из ' + total + ' баллов')
  const result = single([
    /(?:^|[^а-я])победител[ьяюе]/iu.test(inline) ? 'Победитель' : '',
    /(?:^|[^а-я])призер(?:а|у|ом)?(?![а-я])/iu.test(inline) ? 'Призёр' : '',
    /(?:^|[^а-я])участник[ау]?(?![а-я])|при\s*нял(?:а|\s*\(а\))?\s+участие/iu.test(inline) ? 'Участник' : '',
  ]) || single(scores)
  const kind = inline.match(/(?:^|[^а-я])(диплом|грамота|сертификат|свидетельство)(?![а-я])/iu)?.[1].toLocaleLowerCase('ru') ?? ''
  return { title, profile, year, grade, degree, result, kind: kind && kind[0].toLocaleUpperCase('ru') + kind.slice(1) }
}
