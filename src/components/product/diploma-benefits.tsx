import { useState } from 'react'
import { Sparkles, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react'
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

interface DiplomaBenefitsProps {
  diploma: DiplomaFields
  isPremium?: boolean
  onOpenPlus?: () => void
}

export function DiplomaBenefits({ diploma, isPremium = false, onOpenPlus }: DiplomaBenefitsProps) {
  const { personal, covered, matching, eligible } = matchDiploma(diploma)
  const listed = findListedOlympiad(diploma.title)
  const [year, setYear] = useState(2026)

  // 1. FREE MODE PREVIEW (when Premium is OFF)
  if (!isPremium) {
    return (
      <div className="records-plus-explainer-locked" aria-label="Что даёт это достижение">
        <div className="records-plus-lock-top">
          <span className="records-plus-badge">
            <Sparkles size={12} aria-hidden="true" />
            Поступишь+
          </span>
          <strong className="records-plus-lock-title">Что даёт это достижение</strong>
        </div>
        <p className="records-plus-lock-desc">
          Подбор вузов и программ, проверка льгот (БВИ, 100 баллов, ИД) и ссылки на официальные правила приёма.
        </p>
        <button
          type="button"
          className="records-plus-lock-btn"
          onClick={onOpenPlus}
        >
          <Sparkles size={13} aria-hidden="true" />
          <span>Открыть Поступишь+</span>
        </button>
      </div>
    )
  }

  // 2. PREMIUM MODE (Verified breakdown of benefits and universities)
  const hasMatches = matching.length > 0
  const hasPersonal = personal !== null

  return (
    <div className="records-plus-explainer-unlocked" aria-label="Что даёт это достижение">
      <div className="records-plus-unlocked-header">
        <div className="records-plus-unlocked-brand">
          <span className="records-plus-badge records-plus-badge-active">
            <Sparkles size={12} aria-hidden="true" />
            Поступишь+
          </span>
          <strong className="records-plus-unlocked-title">Что даёт это достижение</strong>
        </div>
        <span className="records-plus-verified-pill">Проверено</span>
      </div>

      <div className="records-plus-year-picker">
        <label>Год приёма:
          <select value={year} onChange={event => setYear(Number(event.target.value))}>
            <option value={2026}>2026 · актуальные правила</option>
            <option value={2027}>2027 · ориентир</option>
          </select>
        </label>
      </div>

      {year === 2027 ? (
        <div className="records-benefit-item records-benefit-item-neutral">
          <p className="records-benefit-msg">
            В базе пока нет проверенных правил на приём 2027 года. Переключите на 2026 год для просмотра действующих условий.
          </p>
        </div>
      ) : hasPersonal && personal ? (
        <div className="records-benefit-item">
          <div className="records-benefit-meta-row">
            <span className={`records-benefit-tag ${personal.confirmed ? 'records-benefit-tag-confirmed' : 'records-benefit-tag-info'}`}>
              {personal.confirmed ? 'Подтверждённая льгота' : 'Условия приёма'}
            </span>
          </div>
          <p className="records-benefit-msg">{personal.message}</p>
          <div className="records-benefit-links">
            {personal.sources.map(([label, url]) => (
              <a href={url} key={url} target="_blank" rel="noreferrer" className="records-benefit-link">
                {label} <ExternalLink size={12} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      ) : hasMatches ? (
        <div className="records-benefit-matches-list">
          {matching.map(rule => (
            <div className="records-benefit-item" key={rule.university + rule.program}>
              <div className="records-benefit-meta-row">
                <span className="records-benefit-tag records-benefit-tag-bvi">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  {rule.benefit}
                </span>
                <strong className="records-benefit-uni">{rule.university}</strong>
              </div>
              <p className="records-benefit-program">{rule.program}</p>
              <p className="records-benefit-cond">
                Победителям и призёрам за {rule.grades.join(' или ')} класс. Подтверждение ЕГЭ: {rule.subject.toLocaleLowerCase('ru')} ≥ {rule.threshold} баллов.
              </p>
              <a href={rule.source} target="_blank" rel="noreferrer" className="records-benefit-link">
                Официальные правила приёма 2026 <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          ))}
        </div>
      ) : listed ? (
        <div className="records-benefit-item records-benefit-item-neutral">
          <div className="records-benefit-meta-row">
            <span className="records-benefit-tag records-benefit-tag-rsosh">
              РСОШ · {listed.levels.length > 0 ? `${listed.levels.join(', ')} уровень` : 'В перечне'}
            </span>
          </div>
          <p className="records-benefit-msg">
            Олимпиада входит в перечень РСОШ. В проверенной базе пока нет точного сопоставления с этой специальностью — сверьтесь с правилами приёмной комиссии вашего вуза.
          </p>
          <div className="records-benefit-links">
            <a href="https://rsr-olymp.ru/diploma" target="_blank" rel="noreferrer" className="records-benefit-link">
              Электронный диплом РСОШ <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : !covered.length ? (
        <div className="records-benefit-item records-benefit-item-unconfirmed">
          <div className="records-benefit-meta-row">
            <span className="records-benefit-tag records-benefit-tag-unconfirmed">
              <AlertCircle size={13} aria-hidden="true" />
              Применимость не подтверждена
            </span>
          </div>
          <p className="records-benefit-msg">
            Применимость к вузам не подтверждена официальным регламентом. Для данного достижения в проверенной базе проекта нет подтверждённых льгот.
          </p>
        </div>
      ) : !eligible ? (
        <div className="records-benefit-item records-benefit-item-unconfirmed">
          <p className="records-benefit-msg">
            Для льгот по правилам вузов необходим диплом победителя или призёра. Сертификат обычного участника под правила БВИ не подходит.
          </p>
        </div>
      ) : (
        <div className="records-benefit-item records-benefit-item-unconfirmed">
          <p className="records-benefit-msg">
            Укажите профиль, класс и учебный год с диплома для точного сопоставления с правилами приёма.
          </p>
        </div>
      )}

      <footer className="records-plus-unlocked-footer">
        <small>Итоговое право на льготу подтверждает приёмная комиссия вуза.</small>
        <div className="records-official-links">
          <a href="https://spb.hse.ru/ba/pravaolimpyada" target="_blank" rel="noreferrer">ВШЭ ↗</a>
          <a href="https://www.cpk.msu.ru/" target="_blank" rel="noreferrer">МГУ ↗</a>
          <a href="https://rsr-olymp.ru/diploma" target="_blank" rel="noreferrer">РСОШ ↗</a>
        </div>
      </footer>
    </div>
  )
}
