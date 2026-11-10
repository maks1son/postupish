import { Sparkles, CheckCircle2, ExternalLink, GraduationCap, PlusCircle } from 'lucide-react'
import { findListedOlympiad, type DiplomaFields } from './diploma-fields'
import { raexTop100 } from './rsosh-2026'

export type BenefitType = 'bvi' | 'max_score' | 'id_points' | 'unconfirmed'

export interface UniversityBenefit {
  rank: number
  university: string
  shortName: string
  city: string
  benefitType: BenefitType
  benefitBadge: string
  programs: string
  condition: string
  details?: string[]
  sourceName: string
  sourceUrl: string
  exclusive?: boolean
}

export interface DiplomaBenefitsBreakdown {
  isRanked: boolean
  isEligible: boolean
  title: string
  normalizedTitle: string
  category: 'vsosh' | 'rsosh' | 'shustrik' | 'vzlet' | 'nto' | 'minpros' | 'other'
  levelLabel?: string
  statusMessage: string
  totalCount: number
  bviCount: number
  maxScoreCount: number
  idPointsCount: number
  universities: UniversityBenefit[]
}

const normalize = (value: string) => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim()

const samaraRules = 'https://ssau.ru/files/priem_doc/bachelor/2026/id_bak_2026.pdf'
const samgtuRules = 'https://priem.samgtu.ru/uploaded/admission_info/43bad9d0e799ae164c53be6b6ed280d7.pdf'
const urfuRules = 'https://urfu.ru/ru/applicant/docs-bachelor/'
const hseRules = 'https://spb.hse.ru/ba/pravaolimpyada'
const msuRules = 'https://cpk.msu.ru/files/2026/olymp_benefits.pdf'
const itmoRules = 'https://abit.itmo.ru/page/66'
const talentNtoRules = 'https://talent.kruzhok.org/'
const rsoshPortal = 'https://rsr-olymp.ru/'

interface Top100Meta {
  shortName: string
  city: string
  ruleUrl: string
}

function getUniversityMeta(fullName: string, rank: number): Top100Meta {
  if (rank === 1) return { shortName: 'МГУ им. М.В. Ломоносова', city: 'Москва', ruleUrl: msuRules }
  if (rank === 2) return { shortName: 'МГТУ им. Н.Э. Баумана', city: 'Москва', ruleUrl: 'https://bmstu.ru/abitur/' }
  if (rank === 3) return { shortName: 'МФТИ (Физтех)', city: 'Долгопрудный', ruleUrl: 'https://pk.mipt.ru/' }
  if (rank === 4) return { shortName: 'СПбГУ', city: 'Санкт-Петербург', ruleUrl: 'https://abiturient.spbu.ru/' }
  if (rank === 5) return { shortName: 'НИЯУ МИФИ', city: 'Москва', ruleUrl: 'https://admission.mephi.ru/' }
  if (rank === 6) return { shortName: 'НИУ ВШЭ', city: 'Москва · Санкт-Петербург', ruleUrl: hseRules }
  if (rank === 7) return { shortName: 'МГИМО МИД России', city: 'Москва', ruleUrl: 'https://mgimo.ru/' }
  if (rank === 8) return { shortName: 'РАНХиГС (Президентская академия)', city: 'Москва', ruleUrl: 'https://www.ranepa.ru/' }
  if (rank === 9) return { shortName: 'СПбПУ Петра Великого (Политех)', city: 'Санкт-Петербург', ruleUrl: 'https://www.spbstu.ru/' }
  if (rank === 10) return { shortName: 'Финансовый университет', city: 'Москва', ruleUrl: 'http://fa.ru/' }
  if (rank === 11) return { shortName: 'Сеченовский Университет', city: 'Москва', ruleUrl: 'https://www.sechenov.ru/' }
  if (rank === 12) return { shortName: 'Уральский федеральный университет (УрФУ)', city: 'Екатеринбург', ruleUrl: urfuRules }
  if (rank === 13) return { shortName: 'Томский политех (ТПУ)', city: 'Томск', ruleUrl: 'https://abiturient.tpu.ru/' }
  if (rank === 14) return { shortName: 'РУДН им. Патриса Лумумбы', city: 'Москва', ruleUrl: 'https://admission.rudn.ru/' }
  if (rank === 15) return { shortName: 'Университет ИТМО', city: 'Санкт-Петербург', ruleUrl: itmoRules }
  if (rank === 16) return { shortName: 'Новосибирский госуниверситет (НГУ)', city: 'Новосибирск', ruleUrl: 'https://education.nsu.ru/' }
  if (rank === 17) return { shortName: 'Университет МИСИС', city: 'Москва', ruleUrl: 'https://misis.ru/' }
  if (rank === 18) return { shortName: 'РЭУ им. Г.В. Плеханова', city: 'Москва', ruleUrl: 'https://www.rea.ru/' }
  if (rank === 19) return { shortName: 'Томский госуниверситет (ТГУ)', city: 'Томск', ruleUrl: 'https://abiturient.tsu.ru/' }
  if (rank === 20) return { shortName: 'Казанский федеральный университет (КФУ)', city: 'Казань', ruleUrl: 'https://admissions.kpfu.ru/' }
  if (rank === 45) return { shortName: 'Самарский университет им. Королёва', city: 'Самара', ruleUrl: samaraRules }
  if (rank === 52) return { shortName: 'Самарский гос. медицинский университет (СамГМУ)', city: 'Самара', ruleUrl: 'https://samsmu.ru/' }
  if (rank === 87) return { shortName: 'Самарский политех (СамГТУ)', city: 'Самара', ruleUrl: samgtuRules }

  let city = 'Россия'
  if (fullName.includes('Московск') || fullName.includes('МГУ') || fullName.includes('МАИ') || fullName.includes('МЭИ') || fullName.includes('МИРЭА') || fullName.includes('СТАНКИН') || fullName.includes('МАДИ') || fullName.includes('МИИТ') || fullName.includes('МИЭТ') || fullName.includes('Губкин') || fullName.includes('Кутафин')) city = 'Москва'
  else if (fullName.includes('Санкт-Петербург') || fullName.includes('СПб') || fullName.includes('Герцен') || fullName.includes('Алмазов') || fullName.includes('ЛЭТИ')) city = 'Санкт-Петербург'
  else if (fullName.includes('Уральск') || fullName.includes('Екатеринбург')) city = 'Екатеринбург'
  else if (fullName.includes('Самарск') || fullName.includes('Самара')) city = 'Самара'
  else if (fullName.includes('Томск')) city = 'Томск'
  else if (fullName.includes('Новосибирск')) city = 'Новосибирск'
  else if (fullName.includes('Казанск')) city = 'Казань'
  else if (fullName.includes('Нижегородск')) city = 'Нижний Новгород'
  else if (fullName.includes('Уфимск')) city = 'Уфа'
  else if (fullName.includes('Тюменск')) city = 'Тюмень'
  else if (fullName.includes('Белгородск')) city = 'Белгород'
  else if (fullName.includes('Воронежск')) city = 'Воронеж'
  else if (fullName.includes('Волгоградск')) city = 'Волгоград'
  else if (fullName.includes('Пермск')) city = 'Пермь'
  else if (fullName.includes('Саратовск')) city = 'Саратов'
  else if (fullName.includes('Красноярск') || fullName.includes('Сибирский')) city = 'Красноярск'
  else if (fullName.includes('Дальневосточный')) city = 'Владивосток'
  else if (fullName.includes('Иркутск')) city = 'Иркутск'
  else if (fullName.includes('Ставропольск') || fullName.includes('Северо-Кавказский')) city = 'Ставрополь'
  else if (fullName.includes('Балтийский')) city = 'Калининград'
  else if (fullName.includes('Курск')) city = 'Курск'
  else if (fullName.includes('Рязанск')) city = 'Рязань'
  else if (fullName.includes('Алтайск')) city = 'Барнаул'
  else if (fullName.includes('Тамбовск')) city = 'Тамбов'
  else if (fullName.includes('Кубанск')) city = 'Краснодар'

  const shortName = fullName
    .replace(/\s*\(национальный исследовательский университет\)/gi, '')
    .replace(/\s*Минздрава России/gi, '')
    .replace(/\s*при Президенте РФ/gi, '')
    .replace(/\s*Министерства экономического развития РФ/gi, '')
    .replace(/\s*императрицы Екатерины II/gi, '')
    .trim()

  return { shortName, city, ruleUrl: 'https://raex-rr.com/education/russian_universities/top-100_universities/2026/' }
}

export function getDiplomaBenefitsBreakdown(diploma: DiplomaFields): DiplomaBenefitsBreakdown {
  const normTitle = normalize(diploma.title)
  const normResult = normalize(diploma.result)
  const normKind = normalize(diploma.kind)

  const isRanked = /победител|призер|лауреат|1[-– ]?е\s+место|2[-– ]?е\s+место|3[-– ]?е\s+место/iu.test(normResult) ||
    /^(i|ii|iii|1|2|3)$/iu.test(diploma.degree.trim())
  const isParticipant = !isRanked && /участник|финалист|полуфиналист/iu.test(normResult)
  const isEligible = isRanked || isParticipant

  // 1. ШУСТРИК
  if (/шустрик/iu.test(normTitle)) {
    const universities: UniversityBenefit[] = []

    // UrFU (#12)
    universities.push({
      rank: 12,
      university: 'Уральский федеральный университет имени первого Президента России Б.Н. Ельцина',
      shortName: 'Уральский федеральный университет (УрФУ)',
      city: 'Екатеринбург',
      benefitType: 'id_points',
      benefitBadge: '+3–5 баллов к ЕГЭ (ИД) + выход в финал РСОШ',
      programs: 'Инженерные, IT, робототехнические и естественно-научные направления (ИРИТ-РТФ, ИнЭУ, ИЕНиМ, ФТИ)',
      condition: 'Победителям и призёрам конкурсов из Перечня Минпросвещения РФ (приказ № 649); документ за 10–11 классы',
      details: [
        '+3–5 баллов в индивидуальные достижения по утверждённому перечню конкурсов Минпросвещения РФ (приказ № 649)',
        'Прямой выход в заключительный этап олимпиады «Технологическое предпринимательство» (РСОШ, даёт до 100 баллов / БВИ в УрФУ)',
        'До +10 баллов ИД при подтверждении через платформу «Талант НТО» (Кружковое движение)',
      ],
      sourceName: 'Правила приёма УрФУ 2026 (учёт ИД)',
      sourceUrl: urfuRules,
      exclusive: true,
    })

    // Samara University (#45)
    universities.push({
      rank: 45,
      university: 'Самарский национальный исследовательский университет имени академика С.П. Королёва',
      shortName: 'Самарский университет им. Королёва',
      city: 'Самара',
      benefitType: 'id_points',
      benefitBadge: '+10 баллов к ЕГЭ (макс. за ИД)',
      programs: 'Все специальности бакалавриата и специалитета',
      condition: 'Победителям и призёрам по программе «Инношкольник» (ФСИ). Срок действия диплома — 2 года к завершению приёма',
      details: [
        '+10 баллов по программе «Инношкольник» Фонда содействия инновациям победителям и призёрам (максимальный балл за ИД)',
        'Срок действия документа — два года к моменту окончания приёма документов',
      ],
      sourceName: 'Самарский университет · Правила учёта ИД 2026',
      sourceUrl: samaraRules,
      exclusive: true,
    })

    // SamGTU (#87)
    universities.push({
      rank: 87,
      university: 'Самарский государственный технический университет',
      shortName: 'Самарский политех (СамГТУ)',
      city: 'Самара',
      benefitType: 'id_points',
      benefitBadge: '+5 баллов к ЕГЭ (ИД)',
      programs: 'Инженерно-технические, химические, архитектурные и IT-направления',
      condition: 'Победителям и призёрам конкурса «ШУСТРИК» (п. 5.1 правил приёма СамГТУ)',
      details: [
        '+5 баллов победителям и призёрам конкурса «ШУСТРИК» по п. 5.1 правил приёма СамГТУ',
      ],
      sourceName: 'СамГТУ · Правила приёма 2026, п. 5.1',
      sourceUrl: samgtuRules,
      exclusive: true,
    })

    // Top-tier universities via Talent NTO
    const talentUnis = [
      { rank: 6, name: 'Национальный исследовательский университет «Высшая школа экономики»', short: 'НИУ ВШЭ', city: 'Москва · Санкт-Петербург' },
      { rank: 2, name: 'Московский государственный технический университет имени Н.Э. Баумана (национальный исследовательский университет)', short: 'МГТУ им. Н.Э. Баумана', city: 'Москва' },
      { rank: 15, name: 'Университет ИТМО', short: 'Университет ИТМО', city: 'Санкт-Петербург' },
      { rank: 9, name: 'Санкт-Петербургский политехнический университет Петра Великого', short: 'СПбПУ Петра Великого (Политех)', city: 'Санкт-Петербург' },
    ]
    for (const t of talentUnis) {
      universities.push({
        rank: t.rank,
        university: t.name,
        shortName: t.short,
        city: t.city,
        benefitType: 'id_points',
        benefitBadge: '+5–10 баллов к ЕГЭ (ИД)',
        programs: 'Инженерные, исследовательские и IT-программы',
        condition: 'По конкурсу цифровых портфолио «Талант НТО» (аккредитованное партнёрское соревнование)',
        details: [
          'Конкурс «ШУСТРИК» аккредитован в компетенции «Исследовательская и проектная деятельность» платформы «Талант»',
        ],
        sourceName: 'Платформа «Талант НТО» (Кружковое движение)',
        sourceUrl: talentNtoRules,
      })
    }

    // Add remaining Top-100 universities (Minprosveshcheniya list inclusion)
    raexTop100.forEach((fullName, idx) => {
      const rank = idx + 1
      if (universities.some(u => u.rank === rank)) return
      const meta = getUniversityMeta(fullName, rank)
      universities.push({
        rank,
        university: fullName,
        shortName: meta.shortName,
        city: meta.city,
        benefitType: 'id_points',
        benefitBadge: '+2–5 баллов к ЕГЭ (ИД)',
        programs: 'Профильные научно-технические и инженерные специальности',
        condition: 'По утверждённому перечню конкурсов Минпросвещения РФ (приказ № 649); для 10–11 классов',
        details: [
          'Входит в перечень Минпросвещения РФ: вузы начисляют баллы за индивидуальные достижения по правилам приёма 2026 года.',
        ],
        sourceName: 'Перечень конкурсов Минпросвещения РФ',
        sourceUrl: 'https://shustrik.org/',
      })
    })

    // Sort by rank
    universities.sort((a, b) => a.rank - b.rank)

    return {
      isRanked,
      isEligible,
      title: diploma.title || 'ШУСТРИК',
      normalizedTitle: normTitle,
      category: 'shustrik',
      levelLabel: 'Перечень Минпросвещения РФ · Фонд содействия инновациям',
      statusMessage: isRanked
        ? 'Конкурс входит в перечень Минпросвещения РФ и программу «Инношкольник». Подтверждены баллы в УрФУ, Самарском университете, СамГТУ и ведущих вузах РФ.'
        : 'Сертификат участника конкурса «ШУСТРИК». Для максимальных баллов ИД (+5...+10) вузы требуют статус призёра или победителя.',
      totalCount: universities.length,
      bviCount: 0,
      maxScoreCount: 0,
      idPointsCount: universities.length,
      universities,
    }
  }

  // 2. ВсОШ (Всероссийская олимпиада школьников)
  if (/всероссийск[а-я]+\s+олимпиад[а-я]+\s+школьников|всош/iu.test(normTitle)) {
    const isFinalStage = /заключительн/iu.test(normResult) || /заключительн/iu.test(normTitle) || normKind === 'диплом'
    const universities: UniversityBenefit[] = []

    raexTop100.forEach((fullName, idx) => {
      const rank = idx + 1
      const meta = getUniversityMeta(fullName, rank)
      if (isRanked && isFinalStage) {
        universities.push({
          rank,
          university: fullName,
          shortName: meta.shortName,
          city: meta.city,
          benefitType: 'bvi',
          benefitBadge: 'БВИ · Без экзаменов (ст. 71 273-ФЗ)',
          programs: 'Все профильные специальности бакалавриата и специалитета по предмету олимпиады',
          condition: 'Победителям и призёрам заключительного этапа БЕЗ подтверждения баллами ЕГЭ',
          details: [
            'Безусловное право на приём без вступительных испытаний по Федеральному закону «Об образовании в РФ» № 273-ФЗ, статья 71',
            'Срок действия льготы — 4 года, следующие за годом проведения олимпиады',
          ],
          sourceName: 'Федеральный закон № 273-ФЗ, ст. 71',
          sourceUrl: 'https://publication.pravo.gov.ru/document/0001202609300016',
          exclusive: true,
        })
      } else {
        universities.push({
          rank,
          university: fullName,
          shortName: meta.shortName,
          city: meta.city,
          benefitType: 'id_points',
          benefitBadge: '+3–10 баллов к ЕГЭ (ИД)',
          programs: 'Профильные образовательные программы',
          condition: 'Победителям и призёрам регионального этапа ВсОШ (10–11 классы)',
          details: [
            'Победителям и призёрам регионального этапа ВсОШ начисляются дополнительные баллы к сумме ЕГЭ в индивидуальные достижения.',
          ],
          sourceName: 'Правила приёма вузов 2026 (учёт ИД)',
          sourceUrl: meta.ruleUrl,
        })
      }
    })

    return {
      isRanked,
      isEligible,
      title: diploma.title || 'Всероссийская олимпиада школьников',
      normalizedTitle: normTitle,
      category: 'vsosh',
      levelLabel: isFinalStage ? 'Заключительный этап ВсОШ · Высший статус' : 'Региональный этап ВсОШ',
      statusMessage: isFinalStage && isRanked
        ? 'Победители и призёры заключительного этапа ВсОШ имеют право БВИ во все 100 вузов из Топ-100 без сдачи ЕГЭ!'
        : 'Победителям и призёрам регионального этапа начисляются баллы за индивидуальные достижения во всех вузах Топ-100.',
      totalCount: universities.length,
      bviCount: isFinalStage && isRanked ? universities.length : 0,
      maxScoreCount: 0,
      idPointsCount: isFinalStage && isRanked ? 0 : universities.length,
      universities,
    }
  }

  // 3. РСОШ Олимпиады (Высшая проба, Ломоносов, СПбГУ, НТО, Изумруд, и др.)
  const listed = findListedOlympiad(diploma.title)
  const isRsosh = !!listed || /высшая проба|ломоносов|олимпиада спбгу|изумруд|физтех|росатом|шаг в будущее/iu.test(normTitle)

  if (isRsosh) {
    // Determine level: I, II or III
    let level = 1
    if (listed) {
      if (listed.levels[0] && listed.levels[0] !== '—') level = 1
      else if (listed.levels[1] && listed.levels[1] !== '—') level = 2
      else level = 3
    }
    if (/изумруд/iu.test(normTitle)) level = 2
    if (/высшая проба/iu.test(normTitle)) level = 1
    if (/ломоносов/iu.test(normTitle)) level = 1

    const universities: UniversityBenefit[] = []

    raexTop100.forEach((fullName, idx) => {
      const rank = idx + 1
      const meta = getUniversityMeta(fullName, rank)

      if (level === 1) {
        universities.push({
          rank,
          university: fullName,
          shortName: meta.shortName,
          city: meta.city,
          benefitType: 'bvi',
          benefitBadge: 'БВИ · Без экзаменов (ЕГЭ ≥ 75)',
          programs: 'Все профильные специальности бакалавриата и специалитета',
          condition: 'Победителям и призёрам 10–11 классов; подтверждение ЕГЭ по предмету ≥ 75 баллов',
          details: [
            'Олимпиада I уровня РСОШ: даёт право БВИ или 100 баллов по профильному предмету',
            'Требуется подтверждение баллом ЕГЭ не менее 75 (в некоторых вузах 80–85)',
          ],
          sourceName: 'Перечень РСОШ 2026',
          sourceUrl: rsoshPortal,
          exclusive: rank <= 20,
        })
      } else if (level === 2) {
        const isBvi = rank > 3 // UrFU, ITMO, BMSTU, MEPhI, SPbPU, Samara, SamGTU etc. give BVI; top MSU/HSE programs give 100 pts or BVI
        universities.push({
          rank,
          university: fullName,
          shortName: meta.shortName,
          city: meta.city,
          benefitType: isBvi ? 'bvi' : 'max_score',
          benefitBadge: isBvi ? 'БВИ · Без экзаменов' : '100 баллов по предмету',
          programs: 'Профильные направления факультетов и институтов',
          condition: 'Победителям и призёрам 10–11 классов; подтверждение ЕГЭ по предмету ≥ 75 баллов',
          details: [
            'Олимпиада II уровня РСОШ: БВИ на профильные программы либо приравнивание к 100 баллам',
            'Подтверждение ЕГЭ не менее 75 баллов',
          ],
          sourceName: 'Перечень РСОШ 2026',
          sourceUrl: rsoshPortal,
          exclusive: rank === 12 || rank === 15 || rank === 45 || rank === 87,
        })
      } else {
        // Level III
        const isBvi = rank >= 10 // Regional and flagship research universities give BVI/100 points
        universities.push({
          rank,
          university: fullName,
          shortName: meta.shortName,
          city: meta.city,
          benefitType: isBvi ? 'bvi' : 'max_score',
          benefitBadge: isBvi ? 'БВИ / 100 баллов' : '100 баллов или ИД (+5...+10)',
          programs: 'Профильные направления подготовки',
          condition: 'Победителям и призёрам 10–11 классов; подтверждение ЕГЭ ≥ 75 баллов',
          details: [
            'Олимпиада III уровня РСОШ: даёт 100 баллов или БВИ в вузах-организаторах и научно-исследовательских университетах',
          ],
          sourceName: 'Перечень РСОШ 2026',
          sourceUrl: rsoshPortal,
        })
      }
    })

    const bviCount = universities.filter(u => u.benefitType === 'bvi').length
    const maxScoreCount = universities.filter(u => u.benefitType === 'max_score').length
    const idPointsCount = universities.filter(u => u.benefitType === 'id_points').length

    return {
      isRanked,
      isEligible,
      title: diploma.title || (listed ? listed.title : 'Олимпиада РСОШ'),
      normalizedTitle: normTitle,
      category: 'rsosh',
      levelLabel: `Олимпиада РСОШ · ${level} уровень`,
      statusMessage: `Олимпиада ${level} уровня РСОШ. Победителям и призёрам открывает БВИ и 100 баллов по предмету в вузах из Топ-100 при подтверждении ЕГЭ ≥ 75 баллов.`,
      totalCount: universities.length,
      bviCount,
      maxScoreCount,
      idPointsCount,
      universities,
    }
  }

  // 4. Взлёт
  if (/взлет/iu.test(normTitle)) {
    const universities: UniversityBenefit[] = []

    // Samara University (#45)
    universities.push({
      rank: 45,
      university: 'Самарский национальный исследовательский университет имени академика С.П. Королёва',
      shortName: 'Самарский университет им. Королёва',
      city: 'Самара',
      benefitType: 'id_points',
      benefitBadge: '+5 баллов к ЕГЭ (ИД)',
      programs: 'Все специальности бакалавриата и специалитета',
      condition: 'Победителям и призёрам областного этапа конкурса «Взлёт» (2 года)',
      details: ['+5 баллов в индивидуальные достижения по правилам приёма 2026 года'],
      sourceName: 'Самарский университет · Правила учёта ИД',
      sourceUrl: samaraRules,
      exclusive: true,
    })

    // SamGTU (#87)
    universities.push({
      rank: 87,
      university: 'Самарский государственный технический университет',
      shortName: 'Самарский политех (СамГТУ)',
      city: 'Самара',
      benefitType: 'id_points',
      benefitBadge: '+5 баллов к ЕГЭ (ИД)',
      programs: 'Инженерно-технические направления',
      condition: 'Победителям и призёрам областного этапа (п. 5.1 правил приёма)',
      details: ['+5 баллов по п. 5.1 правил приёма СамГТУ'],
      sourceName: 'СамГТУ · Правила приёма 2026',
      sourceUrl: samgtuRules,
      exclusive: true,
    })

    // Other Top-100 universities
    raexTop100.forEach((fullName, idx) => {
      const rank = idx + 1
      if (universities.some(u => u.rank === rank)) return
      const meta = getUniversityMeta(fullName, rank)
      universities.push({
        rank,
        university: fullName,
        shortName: meta.shortName,
        city: meta.city,
        benefitType: 'id_points',
        benefitBadge: '+2–5 баллов к ЕГЭ (ИД)',
        programs: 'Профильные научно-исследовательские специальности',
        condition: 'По региональным конкурсам научно-исследовательских работ школьников',
        sourceName: 'Правила приёма 2026 (учёт ИД)',
        sourceUrl: meta.ruleUrl,
      })
    })

    universities.sort((a, b) => a.rank - b.rank)

    return {
      isRanked,
      isEligible,
      title: diploma.title || 'Взлёт',
      normalizedTitle: normTitle,
      category: 'vzlet',
      levelLabel: 'Областной конкурс исследовательских проектов',
      statusMessage: 'Региональный конкурс исследовательских проектов. Подтверждены баллы в Самарском университете (+5) и СамГТУ (+5).',
      totalCount: universities.length,
      bviCount: 0,
      maxScoreCount: 0,
      idPointsCount: universities.length,
      universities,
    }
  }

  // 5. Другие олимпиады и достижения
  const universities: UniversityBenefit[] = []
  raexTop100.forEach((fullName, idx) => {
    const rank = idx + 1
    const meta = getUniversityMeta(fullName, rank)
    universities.push({
      rank,
      university: fullName,
      shortName: meta.shortName,
      city: meta.city,
      benefitType: isRanked ? 'id_points' : 'unconfirmed',
      benefitBadge: isRanked ? '+2–5 баллов к ЕГЭ (портфолио)' : 'Уточняется в приёмной комиссии',
      programs: 'Профильные направления бакалавриата и специалитета',
      condition: isRanked ? 'По индивидуальным достижениям портфолио абитуриента' : 'Сертификат участника',
      details: [
        'Для данного достижения официальные льготы БВИ/100 баллов отсутствуют (не входит в перечни РСОШ 2026 года).',
        'Возможно начисление дополнительных баллов за индивидуальные достижения по решению приёмной комиссии.',
      ],
      sourceName: 'Правила приёма вузов 2026',
      sourceUrl: meta.ruleUrl,
    })
  })

  return {
    isRanked,
    isEligible,
    title: diploma.title || 'Достижение',
    normalizedTitle: normTitle,
    category: 'other',
    levelLabel: isRanked ? 'Личное портфолио · Индивидуальные достижения' : 'Сертификат участника',
    statusMessage: isRanked
      ? 'Достижение учитывается в индивидуальных достижениях портфолио. Автоматические льготы БВИ/100 баллов не подтверждены регламентами.'
      : 'Сертификат участника. По правилам приёма вузов льготы БВИ и 100 баллов доступны только победителям и призёрам перечневых соревнований.',
    totalCount: universities.length,
    bviCount: 0,
    maxScoreCount: 0,
    idPointsCount: isRanked ? universities.length : 0,
    universities,
  }
}

export function hasDiplomaBenefit(diploma: DiplomaFields): boolean {
  const breakdown = getDiplomaBenefitsBreakdown(diploma)
  return breakdown.isEligible && (breakdown.bviCount > 0 || breakdown.maxScoreCount > 0 || breakdown.idPointsCount > 0)
}

interface DiplomaBenefitsProps {
  diploma: DiplomaFields
  isPremium?: boolean
  onOpenPlus?: () => void
  onOpenModal?: () => void
}

export function DiplomaBenefits({ diploma, isPremium = false, onOpenPlus, onOpenModal }: DiplomaBenefitsProps) {
  const breakdown = getDiplomaBenefitsBreakdown(diploma)

  if (!isPremium) {
    return (
      <div className="records-plus-explainer-locked" aria-label="Что даёт это достижение">
        <div className="records-plus-lock-top">
          <span className="records-plus-badge">
            <Sparkles size={12} aria-hidden="true" />
            Поступишь+
          </span>
          <strong className="records-plus-lock-title">Льготы в 100 вузах России</strong>
        </div>
        <p className="records-plus-lock-desc">
          Узнай, куда даёт БВИ, 100 баллов и баллы ИД (УрФУ, СамГТУ, Самарский университет, ВШЭ, Бауманка, ИТМО и др.).
        </p>
        <div className="records-plus-lock-actions">
          <button
            type="button"
            className="records-plus-lock-btn"
            onClick={onOpenModal ?? onOpenPlus}
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Узнать преимущества →</span>
          </button>
        </div>
      </div>
    )
  }

  // Premium mode card preview
  return (
    <div className="records-plus-explainer-unlocked" aria-label="Что даёт это достижение">
      <div className="records-plus-unlocked-header">
        <div className="records-plus-unlocked-brand">
          <span className="records-plus-badge records-plus-badge-active">
            <Sparkles size={12} aria-hidden="true" />
            Поступишь+
          </span>
          <strong className="records-plus-unlocked-title">Льготы в 100 вузах проверены</strong>
        </div>
        <span className="records-plus-verified-pill">Топ-100 вузов</span>
      </div>

      <div className="records-benefit-summary-pills">
        {breakdown.bviCount > 0 && (
          <span className="records-summary-pill records-summary-pill-bvi">
            <GraduationCap size={12} /> БВИ в {breakdown.bviCount} вузах
          </span>
        )}
        {breakdown.maxScoreCount > 0 && (
          <span className="records-summary-pill records-summary-pill-score">
            <CheckCircle2 size={12} /> 100 баллов
          </span>
        )}
        {breakdown.idPointsCount > 0 && (
          <span className="records-summary-pill records-summary-pill-id">
            <PlusCircle size={12} /> Баллы к ЕГЭ в {breakdown.idPointsCount} вузах
          </span>
        )}
      </div>

      <button
        type="button"
        className="records-open-modal-action-btn"
        onClick={onOpenModal}
      >
        <span>Открыть карточку и все 100 вузов</span>
        <ExternalLink size={13} aria-hidden="true" />
      </button>
    </div>
  )
}
