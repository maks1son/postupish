import { useState } from 'react'
import { findListedOlympiad, type DiplomaFields } from './diploma-fields'

const hse = 'https://spb.hse.ru/mirror/pubs/share/1120663893'
const msu = 'https://cpk.msu.ru/files/2026/olymp_benefits.pdf'
const spbProgram = '09.03.01 · Компьютерные технологии, системы и сети'
const hseRows = [
  ['Высшая проба', 'Математика', 'БВИ', 'Математика', [10, 11]],
  ['Высшая проба', 'Информатика', 'БВИ', 'Информатика', [10, 11]],
  ['Высшая проба', 'Инженерные науки', 'БВИ', 'Информатика', [10, 11]],
  ['Высшая проба', 'Промышленное программирование', 'БВИ', 'Информатика', [11]],
  ['Высшая проба', 'Русский язык', '100 баллов по русскому языку', 'Русский язык', [10, 11]],
  ['Олимпиада школьников СПбГУ', 'Математика', 'БВИ', 'Математика', [10, 11]],
  ['Олимпиада школьников СПбГУ', 'Информатика', 'БВИ', 'Информатика', [10, 11]],
  ['Ломоносов', 'Математика', 'БВИ', 'Математика', [10, 11]],
] as const
const rules = [
  ...hseRows.map(([title, profile, benefit, subject, grades]) => ({
    title, profile, benefit, subject, grades: [...grades], program: spbProgram,
    university: 'НИУ ВШЭ · Санкт-Петербург', source: hse, threshold: 75,
  })),
  {
    title: 'Ломоносов', profile: 'Право', benefit: 'БВИ', subject: 'Обществознание', grades: [11],
    program: 'Юриспруденция · государственно-правовой, гражданско-правовой и уголовно-правовой профили',
    university: 'МГУ · юридический факультет', source: msu, threshold: 75,
  },
  {
    title: 'Ломоносов', profile: 'Психология', benefit: 'БВИ', subject: 'Биология', grades: [11],
    program: 'Клиническая психология', university: 'МГУ · факультет психологии', source: msu, threshold: 75,
  },
]

const normalize = (value: string) => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim()
const titleKey = (title: string) => normalize(title)
  .replace(/^всероссийская олимпиада школьников высшая проба$/, 'высшая проба')
  .replace(/^олимпиада школьников ломоносов$/, 'ломоносов')
  .replace(/^олимпиада школьников санкт-петербургского государственного университета$/, 'олимпиада школьников спбгу')

const samaraRules = 'https://ssau.ru/files/priem_doc/bachelor/2026/id_bak_2026.pdf'
const samgtuRules = 'https://priem.samgtu.ru/uploaded/admission_info/43bad9d0e799ae164c53be6b6ed280d7.pdf'

function personalBenefit(diploma: DiplomaFields) {
  const title = titleKey(diploma.title)
  const result = normalize(diploma.result)
  const ranked = /^(победитель|призер|лауреат)$/.test(result)
  if (title === 'национальная технологическая олимпиада' &&
      /^(инфохимия|программная инженерия в (сфере )?финансовых технологиях)$/.test(normalize(diploma.profile))) {
    const confirmed = /^(победитель|призер)$/.test(result) && normalize(diploma.kind) === 'диплом'
      && ['10', '11'].includes(diploma.grade.trim()) && /^(2025|2024[/–-]2025)$/.test(diploma.year.trim())
    return {
      confirmed,
      message: confirmed
        ? 'ИТМО, приём 2026 года: +7 баллов за диплом НТО по этому профилю.'
        : 'ИТМО учитывал диплом победителя или призёра по этому профилю, полученный в 2025 году в 10 или 11 классе.',
      sources: [['Правила приёма ИТМО', 'https://abit.itmo.ru/page/66']],
    }
  }
  if (title === 'взлет') return {
    confirmed: ranked && normalize(diploma.kind) === 'диплом' && /202[456]/.test(diploma.year),
    message: ranked && normalize(diploma.kind) === 'диплом'
      ? 'За областной диплом призёра: +5 баллов в Самарском университете и +5 баллов в СамГТУ по правилам 2026 года. Самарский университет учитывает документ в течение двух лет к концу приёма.'
      : 'В правилах указано достижение областного конкурса. Для грамоты окружного этапа начисление не подтверждено.',
    sources: [['Самарский университет', samaraRules], ['СамГТУ, п. 5.1', samgtuRules]],
  }
  if (title === 'шустрик') return {
    confirmed: /^(победитель|призер)$/.test(result) && /202[56]/.test(diploma.year),
    message: ranked
      ? 'Самарский университет учитывал победу и призовое место по правилам 2026 года: +10 баллов, срок действия документа — два года к концу приёма.'
      : 'Правила Самарского университета за 2026 год дают +10 баллов за результат программы «Инношкольник». Сертификат обычного участника под это правило не подходит.',
    sources: [['Самарский университет', samaraRules]],
  }
  if (title === 'старт в инновации' || title === 'экспериментаторы и эрудиты') return {
    confirmed: false,
    message: 'СамГТУ по правилам 2026 года начислял участникам конкурсов СамГТУ и ДНК СамГТУ +2 балла, призёрам +5. Проверь у приёмной комиссии, относится ли конкретный этап на твоём сертификате к этому пункту.',
    sources: [['СамГТУ, п. 5.2', samgtuRules]],
  }
  return null
}

function matchDiploma(diploma: DiplomaFields) {
  const personal = personalBenefit(diploma)
  const covered = rules.filter(rule => titleKey(rule.title) === titleKey(diploma.title))
  const matching = covered.filter(rule => normalize(rule.profile) === normalize(diploma.profile) && rule.grades.includes(Number(diploma.grade)))
  const result = normalize(diploma.result)
  const eligible = normalize(diploma.kind) === 'диплом' && ['победитель', 'призер'].includes(result)
  const season = diploma.year.trim().replace(/\s+/g, '').replace(/[-–—]/g, '/')
  const knownSeason = season === '2025/2026' || season === '2025/26'

  return { personal, covered, matching, eligible, knownSeason }
}

export function hasDiplomaBenefit(diploma: DiplomaFields) {
  const { personal, eligible, knownSeason, matching } = matchDiploma(diploma)
  return personal ? personal.confirmed : eligible && knownSeason && matching.length > 0
}

export function DiplomaBenefits({ diploma }: { diploma: DiplomaFields }) {
  const { personal, covered, matching, eligible, knownSeason } = matchDiploma(diploma)
  const listed = findListedOlympiad(diploma.title)
  const [year, setYear] = useState(personal || hasDiplomaBenefit(diploma) ? 2026 : 2027)

  return <details className="records-benefits">
    <summary>Льготы при поступлении</summary>
    {listed && <p>Олимпиада найдена в перечне 2026/27. Для начисления проверяются правила конкретного вуза.</p>}
    <label>Год приёма<select value={year} onChange={event => setYear(Number(event.target.value))}>
      <option value={2027}>2027</option><option value={2026}>2026 · архив</option>
    </select></label>
    {year === 2027 ? <p>В базе пока нет проверенных правил на приём 2027 года. Правила 2026 года можно посмотреть для ориентира.</p>
      : personal ? <div className="records-benefit">
        <p>{personal.message}</p>
        <div className="records-source-links">{personal.sources.map(([label, url]) =>
          <a href={url} key={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
      </div>
      : !covered.length ? <p>Подтверждённая льгота по этому документу пока не найдена в правилах вузов.</p>
      : !eligible ? <p>В найденных правилах нужен диплом победителя или призёра. Проверь вид документа и результат.</p>
      : !diploma.profile || !diploma.grade || !diploma.year ? <p>Укажи профиль, класс и учебный год с диплома для сопоставления.</p>
      : !knownSeason ? <p>Автоматическое сопоставление здесь проверено для дипломов сезона 2025/2026. Для другого сезона проверь условия приёмной комиссии.</p>
      : !matching.length ? <p>В проверенной части базы нет совпадений по профилю и классу.</p>
      : matching.map(rule => <div className="records-benefit" key={rule.university + rule.program}>
        <strong>{rule.benefit} · {rule.university}</strong>
        <p>{rule.program}</p>
        <p>Победителям и призёрам за {rule.grades.join(' или ')} класс. Подтверждение: {rule.subject.toLocaleLowerCase('ru')} ≥ {rule.threshold} баллов.</p>
        <a href={rule.source} target="_blank" rel="noreferrer">Правила приёма 2026 ↗</a>
      </div>)}
    <small>Проверено 7 ноября 2026. Правила зависят от года приёма и условий вуза. Итоговое право подтверждает приёмная комиссия.</small>
    <div className="records-source-links">
      <a href="https://spb.hse.ru/ba/pravaolimpyada" target="_blank" rel="noreferrer">Правила ВШЭ ↗</a>
      <a href="https://www.cpk.msu.ru/" target="_blank" rel="noreferrer">Приёмная комиссия МГУ ↗</a>
      <a href="https://rsr-olymp.ru/diploma" target="_blank" rel="noreferrer">Электронный диплом РСОШ ↗</a>
    </div>
  </details>
}
