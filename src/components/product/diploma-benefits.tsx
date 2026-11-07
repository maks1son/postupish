import { useState } from 'react'
import type { DiplomaFields } from './diploma-fields'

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

export function DiplomaBenefits({ diploma }: { diploma: DiplomaFields }) {
  const [year, setYear] = useState(2027)
  const covered = rules.filter(rule => titleKey(rule.title) === titleKey(diploma.title))
  const matching = covered.filter(rule => normalize(rule.profile) === normalize(diploma.profile) && rule.grades.includes(Number(diploma.grade)))
  const result = normalize(diploma.result)
  const eligible = normalize(diploma.kind) === 'диплом' && ['победитель', 'призер'].includes(result)
  const season = diploma.year.trim().replace(/\s+/g, '').replace(/[-–—]/g, '/')
  const knownSeason = season === '2025/2026' || season === '2025/26'

  return <details className="records-benefits">
    <summary>Льготы при поступлении</summary>
    <label>Год приёма<select value={year} onChange={event => setYear(Number(event.target.value))}>
      <option value={2027}>2027</option><option value={2026}>2026 · архив</option>
    </select></label>
    {year === 2027 ? <p>В базе пока нет проверенных правил на приём 2027 года. Правила 2026 года можно посмотреть для ориентира.</p>
      : !covered.length ? <p>Для этой олимпиады или конкурса в базе нет проверенных правил.</p>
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
    <small>Проверено 7 ноября 2026. База покрывает отдельные программы ВШЭ и МГУ. Итоговое право подтверждает приёмная комиссия.</small>
    <div className="records-source-links">
      <a href="https://spb.hse.ru/ba/pravaolimpyada" target="_blank" rel="noreferrer">Правила ВШЭ ↗</a>
      <a href="https://www.cpk.msu.ru/" target="_blank" rel="noreferrer">Приёмная комиссия МГУ ↗</a>
      <a href="https://rsr-olymp.ru/diploma" target="_blank" rel="noreferrer">Электронный диплом РСОШ ↗</a>
    </div>
  </details>
}
