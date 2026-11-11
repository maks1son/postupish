import { Award, CheckCircle2, GraduationCap, PlusCircle, Sparkles } from 'lucide-react'
import { findListedOlympiad, type DiplomaFields } from './diploma-fields'
import { raexTop100, verifiedOrganizerRanks } from './rsosh-2026'

export type BenefitType = 'bvi' | 'max_score' | 'id_points' | 'tiebreaker' | 'unconfirmed'

export type AchievementCategory =
  | 'vsosh'
  | 'rsosh'
  | 'shustrik'
  | 'vzlet'
  | 'bolshaya-peremena'
  | 'bolshie-vyzovy'
  | 'nto'
  | 'attestat'
  | 'gto'
  | 'volunteering'
  | 'other'

export interface UniversityBenefit {
  rank: number
  isTop100: boolean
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
  highlight?: boolean
}

export interface DiplomaBenefitsSummary {
  isRanked: boolean
  isEligible: boolean
  category: AchievementCategory
  shortBadge: string
  hasTop100Match: boolean
}

export interface DiplomaBenefitsBreakdown {
  isRanked: boolean
  isEligible: boolean
  hasTop100Match: boolean
  title: string
  normalizedTitle: string
  category: AchievementCategory
  levelLabel?: string
  statusMessage: string
  verificationNote?: string
  totalCount: number
  bviCount: number
  maxScoreCount: number
  idPointsCount: number
  tiebreakerCount: number
  universities: UniversityBenefit[]
}

const normalize = (value: string) =>
  value
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/[«»"']/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const top100RankByName = new Map<string, number>(
  raexTop100.map((name, index) => [name, index + 1]),
)

const RULES_URL = {
  msu: 'https://cpk.msu.ru/files/2026/rules.pdf',
  miptId: 'https://pk.mipt.ru/bachelor/2026_ID/',
  miptOlymp: 'https://pk.mipt.ru/bachelor/2026_olympiads/',
  spbuId: 'https://abiturient.spbu.ru/medialibrary/ru/2026/bac/2026_individual_dostizheniya.pdf',
  spbuOlymp: 'https://abiturient.spbu.ru/medialibrary/ru/2026/bac/2026_olimpiady_perechen.pdf',
  mephiId: 'https://admission.mephi.ru/admission/baccalaureate-and-specialty/personal-achievements',
  mephiOlymp: 'https://admission.mephi.ru/admission/baccalaureate-and-specialty/specials/winners',
  hseId: 'https://ba.hse.ru/dost',
  hseSpbOlymp: 'https://spb.hse.ru/ba/pravaolimpyada',
  ranepa: 'https://www.ranepa.ru/upload/doc/pk/2026/Pravila_priema_bac_spec_2026.pdf',
  spbstu: 'https://www.spbstu.ru/upload/sveden/Pravila_priema.pdf',
  sechenov: 'https://www.sechenov.ru/upload/iblock/c3d/b4ubx1qudx09i7fbtmeg6gkg855n10ct/Pravila-priema_2026_2027_BS-s-izmeneniyami-_1_-_2_3.pdf',
  urfuRules: 'https://urfu.ru/fileadmin/user_upload/urfu.ru/documents/applicant/2026/Pravila_priema_bakalavriat.pdf',
  urfuOlymp: 'https://urfu.ru/fileadmin/user_upload/urfu.ru/documents/applicant/2026/Lgoty_olimpiadnikam.pdf',
  tpuMain: 'https://abiturient.tpu.ru/',
  itmo: 'https://abit.itmo.ru/page/66',
  misis: 'https://misis.ru/files/-/b896946f5903e48b7d131802db33894f/_u041F_u0440_u0430_u0432_u0438_u043B_u0430_20_u043F_u0440_u0438_u0435_u043C_u0430_20_u0431_u0430_u043A_20_u0418_u0422_u041E_u0413.pdf',
  tsu: 'https://tsu.ru/upload/medialibrary/d9c/9dsnzwltynckpvprb2grz87zam8ynh5g/Pravila-priema-v-TGU-2026_27.pdf',
  mpei: 'https://new.mpei.ru/vikon/sveden/files/yad/rules_bach_2026(1).pdf',
  letiId: 'https://abit.etu.ru/assets/files/docs/bachelor/normativniye/26-27/perechen-obshhih-individualnyh-dostizhenij-i-poryadok-ih-ucheta.pdf',
  mireaOlymp: 'https://priem.mirea.ru/first-degree/entering/olymp',
  herzen: 'https://www.herzen.spb.ru/abiturients/priem-rf-2026/?tab=tab2&section=pravila-priyema',
  susu: 'https://abit.susu.ru/pravila-priema-vo-2026/',
  ssauId: 'https://ssau.ru/files/priem_doc/bachelor/2026/id_bak_2026.pdf',
  nstuId: 'https://nstu.ru/entrance/enrollment_campaign/bachelor_accomplishments',
  utmnOlymp: 'https://www.utmn.ru/abiturient/pobeditelyam-i-prizeram-olimpiad/',
  stankinId: 'https://priem.stankin.ru/bakalavriatispetsialitet/Individual_achievements/',
  madi: 'https://pk.madi.ru/uploads/files/2026/05/15/1778833566_Pravila_priema_MADI_2026(1).pdf',
  samgtuId: 'https://priem.samgtu.ru/uploaded/admission_info/b86ceab8d6de589e8bc65aeafa2ee1a4.pdf',
  law273: 'https://www.consultant.ru/document/cons_doc_LAW_140174/9a4551d1a380d981f8953588e1d96999c4e5b270/',
} as const

interface UniDescriptor {
  university: string
  shortName: string
  city: string
}

const UNI: Record<string, UniDescriptor> = {
  msu: {
    university: 'Московский государственный университет имени М.В. Ломоносова',
    shortName: 'МГУ им. М.В. Ломоносова',
    city: 'Москва',
  },
  mipt: {
    university: 'Московский физико-технический институт (национальный исследовательский университет)',
    shortName: 'МФТИ (Физтех)',
    city: 'Долгопрудный',
  },
  spbu: {
    university: 'Санкт-Петербургский государственный университет',
    shortName: 'СПбГУ',
    city: 'Санкт-Петербург',
  },
  mephi: {
    university: 'Национальный исследовательский ядерный университет «МИФИ»',
    shortName: 'НИЯУ МИФИ',
    city: 'Москва',
  },
  hse: {
    university: 'Национальный исследовательский университет «Высшая школа экономики»',
    shortName: 'НИУ ВШЭ',
    city: 'Москва · Санкт-Петербург',
  },
  ranepa: {
    university: 'Российская академия народного хозяйства и государственной службы при Президенте РФ',
    shortName: 'РАНХиГС',
    city: 'Москва',
  },
  spbstu: {
    university: 'Санкт-Петербургский политехнический университет Петра Великого',
    shortName: 'СПбПУ (Политех)',
    city: 'Санкт-Петербург',
  },
  sechenov: {
    university: 'Первый Московский государственный медицинский университет имени И.М. Сеченова Минздрава России',
    shortName: 'Сеченовский университет',
    city: 'Москва',
  },
  urfu: {
    university: 'Уральский федеральный университет имени первого Президента России Б.Н. Ельцина',
    shortName: 'УрФУ',
    city: 'Екатеринбург',
  },
  tpu: {
    university: 'Национальный исследовательский Томский политехнический университет',
    shortName: 'ТПУ',
    city: 'Томск',
  },
  itmo: {
    university: 'Университет ИТМО',
    shortName: 'Университет ИТМО',
    city: 'Санкт-Петербург',
  },
  misis: {
    university: 'Университет МИСИС',
    shortName: 'НИТУ МИСИС',
    city: 'Москва',
  },
  rea: {
    university: 'Российский экономический университет имени Г.В. Плеханова',
    shortName: 'РЭУ им. Г.В. Плеханова',
    city: 'Москва',
  },
  tsu: {
    university: 'Национальный исследовательский Томский государственный университет',
    shortName: 'ТГУ',
    city: 'Томск',
  },
  mpei: {
    university: 'Национальный исследовательский университет «МЭИ»',
    shortName: 'НИУ МЭИ',
    city: 'Москва',
  },
  leti: {
    university: 'Санкт-Петербургский государственный электротехнический университет «ЛЭТИ» имени В.И. Ульянова (Ленина)',
    shortName: 'СПбГЭТУ «ЛЭТИ»',
    city: 'Санкт-Петербург',
  },
  mirea: {
    university: 'МИРЭА - Российский технологический университет',
    shortName: 'РТУ МИРЭА',
    city: 'Москва',
  },
  herzen: {
    university: 'Российский государственный педагогический университет имени А. И. Герцена',
    shortName: 'РГПУ им. А. И. Герцена',
    city: 'Санкт-Петербург',
  },
  susu: {
    university: 'Южно-Уральский государственный университет (национальный исследовательский университет)',
    shortName: 'ЮУрГУ',
    city: 'Челябинск',
  },
  ssau: {
    university: 'Самарский национальный исследовательский университет имени академика С.П. Королёва',
    shortName: 'Самарский университет им. Королёва',
    city: 'Самара',
  },
  nstu: {
    university: 'Новосибирский государственный технический университет',
    shortName: 'НГТУ НЭТИ',
    city: 'Новосибирск',
  },
  utmn: {
    university: 'Тюменский государственный университет',
    shortName: 'ТюмГУ',
    city: 'Тюмень',
  },
  stankin: {
    university: 'Московский государственный технологический университет «СТАНКИН»',
    shortName: 'МГТУ «СТАНКИН»',
    city: 'Москва',
  },
  madi: {
    university: 'Московский автомобильно-дорожный государственный технический университет (МАДИ)',
    shortName: 'МАДИ',
    city: 'Москва',
  },
  samgtu: {
    university: 'Самарский государственный технический университет',
    shortName: 'СамГТУ',
    city: 'Самара',
  },
}

function makeUni(
  desc: UniDescriptor,
  benefitType: BenefitType,
  benefitBadge: string,
  programs: string,
  condition: string,
  sourceName: string,
  sourceUrl: string,
  details?: string[],
  highlight?: boolean,
): UniversityBenefit {
  const rank = top100RankByName.get(desc.university) ?? 999
  return {
    rank,
    isTop100: rank <= 100,
    university: desc.university,
    shortName: desc.shortName,
    city: desc.city,
    benefitType,
    benefitBadge,
    programs,
    condition,
    details,
    sourceName,
    sourceUrl,
    highlight,
  }
}

function isNtoTitle(normTitle: string): boolean {
  return (
    /национальн\p{L}*\s+технологическ\p{L}*\s+олимпиад/iu.test(normTitle) ||
    /(?:^|[\s,(«])нто(?:$|[\s,)»])/iu.test(normTitle)
  )
}

function getRsoshLevel(levels?: readonly string[]): 1 | 2 | 3 {
  if (!levels) return 2
  const idx = levels.findIndex((value) => {
    const trimmed = value.trim()
    return Boolean(trimmed) && trimmed !== '—' && trimmed !== '-'
  })
  if (idx === 0) return 1
  if (idx === 1) return 2
  if (idx === 2) return 3
  return 2
}

function parseStatus(diploma: DiplomaFields) {
  const normTitle = normalize(diploma.title)
  const normResult = normalize(diploma.result)
  const normKind = normalize(diploma.kind)
  const combined = `${normTitle} ${normResult} ${normKind}`.trim()

  const isWinner = /победител|1[-– ]?е\s+место|i\s+степен/iu.test(normResult) || /^(i|1)$/iu.test(diploma.degree.trim())
  const isPrize = !isWinner && (/призер|лауреат|2[-– ]?е\s+место|3[-– ]?е\s+место/iu.test(normResult) || /^(ii|iii|2|3)$/iu.test(diploma.degree.trim()))
  const isRanked = isWinner || isPrize
  const isFinalist = /финалист/iu.test(normResult)
  const isParticipant = !isRanked && /участник|финалист|полуфиналист/iu.test(normResult)

  return { normTitle, normResult, normKind, combined, isWinner, isPrize, isRanked, isFinalist, isParticipant }
}

function detectCategory(diploma: DiplomaFields) {
  const status = parseStatus(diploma)
  const { normTitle, combined } = status

  if (/шустрик/iu.test(normTitle)) return { category: 'shustrik' as const, status, listed: null }
  if (/взлет/iu.test(normTitle) && !/педагогическ\p{L}*\s+взлет|вам\s*[-–—]\s*взлет/iu.test(normTitle)) {
    return { category: 'vzlet' as const, status, listed: null }
  }
  if (/большая\s+перемена/iu.test(normTitle)) return { category: 'bolshaya-peremena' as const, status, listed: null }
  if (/большие\s+вызовы/iu.test(normTitle)) return { category: 'bolshie-vyzovy' as const, status, listed: null }
  if (/всероссийск\p{L}*\s+олимпиад\p{L}*\s+школьник|(?<![\p{L}])всош(?![\p{L}])/iu.test(normTitle)) {
    return { category: 'vsosh' as const, status, listed: null }
  }
  if (isNtoTitle(normTitle)) {
    const listed = findListedOlympiad('Национальная технологическая олимпиада')
    return { category: 'nto' as const, status, listed }
  }

  const listed = findListedOlympiad(diploma.title)
  if (listed) return { category: 'rsosh' as const, status, listed }

  if (/(?<![\p{L}])гто(?![\p{L}])|готов к труду и обороне/iu.test(combined)) return { category: 'gto' as const, status, listed: null }
  if (/аттестат.*отличи|диплом.*спо.*отличи|золотая\s+медал|серебряная\s+медал|за\s+особые\s+успехи\s+в\s+учении/iu.test(combined)) {
    return { category: 'attestat' as const, status, listed: null }
  }
  if (/волонтер|добровольч|dobro\.ru/iu.test(combined)) return { category: 'volunteering' as const, status, listed: null }

  return { category: 'other' as const, status, listed: null }
}

/** O(1) lightweight summary for Portfolio grid cards (never constructs university lists). */
export function getDiplomaBenefitsSummary(diploma: DiplomaFields): DiplomaBenefitsSummary {
  const { category, status, listed } = detectCategory(diploma)

  if (category === 'shustrik') {
    const eligible = status.isRanked || status.isFinalist
    return {
      isRanked: status.isRanked,
      isEligible: eligible,
      category,
      shortBadge: eligible ? '+10 баллов ИД · Самарский ун-т' : 'ИД не подтверждены для участника',
      hasTop100Match: eligible,
    }
  }

  if (category === 'vzlet') {
    const eligible = status.isRanked || status.isParticipant
    return {
      isRanked: status.isRanked,
      isEligible: eligible,
      category,
      shortBadge: status.isRanked ? '+5 баллов ИД · 2 вуза' : eligible ? '+2 балла ИД · СамГТУ' : 'Конкурс «Взлёт»',
      hasTop100Match: eligible,
    }
  }

  if (category === 'bolshaya-peremena') {
    const eligible = status.isRanked || status.isParticipant
    return {
      isRanked: status.isRanked,
      isEligible: eligible,
      category,
      shortBadge: eligible ? '+2–5 баллов ИД в вузах' : 'Конкурс «Большая перемена»',
      hasTop100Match: eligible,
    }
  }

  if (category === 'bolshie-vyzovy') {
    const eligible = status.isRanked
    return {
      isRanked: status.isRanked,
      isEligible: eligible,
      category,
      shortBadge: eligible ? '+3–8 баллов ИД в вузах' : 'Требуется диплом поб./призёра',
      hasTop100Match: eligible,
    }
  }

  if (category === 'vsosh') {
    const isFinal = /заключительн/iu.test(status.normResult) || /заключительн/iu.test(status.normTitle) || status.normKind === 'диплом'
    if (status.isRanked && isFinal) {
      return {
        isRanked: true,
        isEligible: true,
        category,
        shortBadge: 'БВИ по ст. 71 273-ФЗ',
        hasTop100Match: true,
      }
    }
    const regionalEligible = status.isRanked || /региональн/iu.test(status.normResult) || status.isParticipant
    return {
      isRanked: status.isRanked,
      isEligible: regionalEligible,
      category,
      shortBadge: regionalEligible ? '+2–10 баллов ИД · Рег. этап' : 'Региональный этап ВсОШ',
      hasTop100Match: regionalEligible,
    }
  }

  if (category === 'nto' || category === 'rsosh') {
    const level = getRsoshLevel(listed?.levels)
    const roman = level === 1 ? 'I' : level === 2 ? 'II' : 'III'
    const eligible = status.isRanked
    return {
      isRanked: status.isRanked,
      isEligible: eligible,
      category,
      shortBadge: eligible ? `Перечень РСОШ · ${roman} ур.` : `РСОШ ${roman} ур. · нужен диплом`,
      hasTop100Match: eligible,
    }
  }

  if (category === 'attestat') {
    return {
      isRanked: true,
      isEligible: true,
      category,
      shortBadge: '+2–10 баллов ИД в вузах',
      hasTop100Match: true,
    }
  }

  if (category === 'gto') {
    return {
      isRanked: true,
      isEligible: true,
      category,
      shortBadge: '+1–10 баллов ИД в вузах',
      hasTop100Match: true,
    }
  }

  if (category === 'volunteering') {
    return {
      isRanked: true,
      isEligible: true,
      category,
      shortBadge: '+2–5 баллов ИД в вузах',
      hasTop100Match: true,
    }
  }

  return {
    isRanked: status.isRanked,
    isEligible: false,
    category: 'other',
    shortBadge: status.isRanked ? 'Проверить правила вуза' : 'Без особых льгот РСОШ',
    hasTop100Match: false,
  }
}

export function getDiplomaBenefitsBreakdown(diploma: DiplomaFields): DiplomaBenefitsBreakdown {
  const { category, status, listed } = detectCategory(diploma)
  const title = diploma.title || 'Достижение'
  let universities: UniversityBenefit[] = []
  let levelLabel: string | undefined
  let statusMessage = ''
  let verificationNote: string | undefined
  let isEligible = false

  if (category === 'shustrik') {
    const qualifies = status.isRanked || status.isFinalist
    isEligible = qualifies
    levelLabel = 'Программа «Инношкольник» · ФСИ'

    if (qualifies) {
      universities.push(
        makeUni(
          UNI.ssau,
          'id_points',
          '+10 баллов к ЕГЭ (ИД)',
          'Все специальности бакалавриата и специалитета',
          'Победитель, призёр или финалист проектов программы «Инношкольник» (вкл. «ШУСТРИК»); документ не старше 2 лет до конца приёма',
          'Самарский университет · ИД 2026',
          RULES_URL.ssauId,
          ['В сумме за все индивидуальные достижения учитывается не более 10 баллов.'],
          true,
        ),
      )
      statusMessage = 'Подтверждено в опубликованных правилах приёма 2026 года Самарского университета им. С.П. Королёва (+10 баллов ИД).'
    } else {
      statusMessage = 'По проверенным правилам 2026 года баллы за «ШУСТРИК» начисляются победителям, призёрам и финалистам (не простым участникам).'
    }

    verificationNote =
      'Проверены правила приёма 2026 года МГУ, МФТИ, НИУ ВШЭ, СПбГУ, ИТМО, СПбПУ, НИЯУ МИФИ, НИТУ МИСИС, УрФУ, СамГТУ, ТПУ, ТГУ, ЛЭТИ, МЭИ, МИРЭА, МАДИ и др.: в актуальных перечнях этих вузов «ШУСТРИК» отсутствует.'
  } else if (category === 'vzlet') {
    const qualifies = status.isRanked || status.isParticipant
    isEligible = qualifies
    levelLabel = 'Областной конкурс Самарской области'

    if (status.isRanked) {
      universities.push(
        makeUni(
          UNI.ssau,
          'id_points',
          '+5 баллов к ЕГЭ (ИД)',
          'Все специальности бакалавриата и специалитета',
          'Победителям, призёрам и лауреатам областного конкурса «Взлёт» Самарской области (срок действия — 2 года)',
          'Самарский университет · ИД 2026',
          RULES_URL.ssauId,
          undefined,
          true,
        ),
        makeUni(
          UNI.samgtu,
          'id_points',
          '+5 баллов к ЕГЭ (ИД)',
          'Программы бакалавриата и специалитета',
          'Победителям и призёрам областного конкурса «Взлёт» (Приложение № 4, п. 5.1; 2024–2026 гг.)',
          'СамГТУ · Приложение № 4, п. 5.1',
          RULES_URL.samgtuId,
          undefined,
          true,
        ),
      )
      statusMessage = 'Подтверждены +5 баллов в Самарском университете и СамГТУ по официальным правилам 2026 года.'
    } else if (status.isParticipant) {
      universities.push(
        makeUni(
          UNI.samgtu,
          'id_points',
          '+2 балла к ЕГЭ (ИД)',
          'Программы бакалавриата и специалитета',
          'Участникам областного конкурса исследовательских проектов «Взлёт» (Приложение № 4, п. 5.1; 2024–2026 гг.)',
          'СамГТУ · Приложение № 4, п. 5.1',
          RULES_URL.samgtuId,
        ),
      )
      statusMessage = 'Статус участника подтверждён в СамГТУ (+2 балла). В Самарском университете учитываются только победители, призёры и лауреаты (+5 баллов).'
    } else {
      statusMessage = 'Укажите результат (победитель, призёр или участник), чтобы увидеть точные баллы.'
    }

    verificationNote =
      'Учтён областной конкурс исследовательских проектов «Взлёт» (Самарская область). Одноимённые конкурсы других вузов (например, «Педагогический взлёт» РГПУ Герцена или авиационный «Вам — взлёт!» НГТУ) — отдельные мероприятия.'
  } else if (category === 'bolshaya-peremena') {
    isEligible = status.isRanked || status.isParticipant
    levelLabel = 'Всероссийский конкурс «Большая перемена»'

    const winnerOrPrize = status.isRanked
    const finalistOrParticipant = status.isParticipant

    if (winnerOrPrize) {
      universities.push(
        makeUni(UNI.mipt, 'id_points', status.isWinner ? '+4 балла к ЕГЭ (ИД)' : '+3 балла к ЕГЭ (ИД)', 'Все конкурсные группы базового высшего образования', 'ИД.Б4.16: победителям — 4, призёрам — 3 балла (не ранее 2022 г.)', 'МФТИ · Порядок ИД 2026', RULES_URL.miptId),
        makeUni(UNI.spbu, 'tiebreaker', 'При равенстве баллов (п. 7.28)', 'Программы бакалавриата и специалитета', 'Учитывается в качестве ИД при равенстве суммы конкурсных баллов без начисления числовых баллов', 'СПбГУ · Правила ИД 2026', RULES_URL.spbuId),
        makeUni(UNI.mephi, 'id_points', status.isWinner ? '+5 баллов к ЕГЭ (ИД)' : '+3 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Победителям — 5 баллов, финалистам (призёрам) — 3 балла', 'НИЯУ МИФИ · Учёт ИД 2026', RULES_URL.mephiId),
        makeUni(UNI.hse, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Все программы бакалавриата и специалитета', 'Победителям или призёрам заключительного этапа (не ранее 2 лет до завершения приёма)', 'НИУ ВШЭ · Учёт ИД 2026', RULES_URL.hseId),
        makeUni(UNI.urfu, 'id_points', '+3 балла к ЕГЭ (ИД)', 'Все направления УрФУ', 'Победителям и призёрам конкурса «Большая перемена»', 'УрФУ · Правила приёма 2026', RULES_URL.urfuRules),
        makeUni(UNI.itmo, 'id_points', 'Учитывается в ИД', 'Программы бакалавриата ИТМО', 'Диплом победителя или призёра «Большой перемены» за 2025 год', 'Университет ИТМО · Правила 2026', RULES_URL.itmo),
        makeUni(UNI.herzen, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Победителям и призёрам заключительного этапа Всероссийского конкурса «Большая перемена»', 'РГПУ им. Герцена · Правила 2026', RULES_URL.herzen),
        makeUni(UNI.ssau, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Все специальности бакалавриата и специалитета', 'Победителям и призёрам Всероссийского конкурса «Большая перемена» (2 года*)', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
        makeUni(UNI.madi, 'id_points', status.isWinner ? '+5 баллов к ЕГЭ (ИД)' : '+3 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Победитель — 5, полуфиналист — 4, призёр — 3, участник — 2 балла', 'МАДИ · Правила приёма 2026', RULES_URL.madi),
        makeUni(UNI.samgtu, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Победителям и призёрам — 5 баллов (2024–2026 гг.)', 'СамГТУ · Приложение № 4, п. 5.1', RULES_URL.samgtuId),
      )
      statusMessage = `Подтверждено в ${universities.length} проверенных вузах из Топ-100 по правилам приёма 2026 года.`
    } else if (finalistOrParticipant) {
      universities.push(
        makeUni(UNI.mephi, 'id_points', '+3 балла финалистам', 'Программы бакалавриата и специалитета', 'Начисляется 3 балла финалистам заключительного этапа', 'НИЯУ МИФИ · Учёт ИД 2026', RULES_URL.mephiId),
        makeUni(UNI.madi, 'id_points', '+2–4 балла в ИД', 'Программы бакалавриата и специалитета', 'Полуфиналист — 4 балла, участник — 2 балла', 'МАДИ · Правила приёма 2026', RULES_URL.madi),
        makeUni(UNI.samgtu, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Участникам — 2 балла (2024–2026 гг.)', 'СамГТУ · Приложение № 4, п. 5.1', RULES_URL.samgtuId),
      )
      statusMessage = 'Для статуса участника/финалиста подтверждены начисления в проверенных вузах ниже. Большинство вузов дают баллы только победителям и призёрам финала.'
    }
  } else if (category === 'bolshie-vyzovy') {
    isEligible = status.isRanked
    levelLabel = 'Всероссийский конкурс научно-технологических проектов'

    if (status.isRanked) {
      universities.push(
        makeUni(UNI.mipt, 'id_points', status.isWinner ? '+4 балла к ЕГЭ (ИД)' : '+3 балла к ЕГЭ (ИД)', 'Все конкурсные группы базового высшего образования', 'ИД.Б4.2: победителям — 4, призёрам — 3 балла (московский трек ИД.Б4.48: +3 балла)', 'МФТИ · Порядок ИД 2026', RULES_URL.miptId),
        makeUni(UNI.hse, 'id_points', '+8 баллов к ЕГЭ (ИД)', 'Профильные направления бакалавриата (п. 19)', 'Победителям и призёрам заключительного этапа по перечню профильных направлений', 'НИУ ВШЭ · Учёт ИД 2026', RULES_URL.hseId),
        makeUni(UNI.misis, 'id_points', 'Учитывается в ИД (профильные секции)', 'Математические, физические, IT и инженерные направления', 'Приложение 7 п. 9: секции «Новые материалы», «Энергетика», «Передовые производственные технологии» и др.', 'НИТУ МИСИС · Правила 2026', RULES_URL.misis),
        makeUni(UNI.ssau, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Все специальности бакалавриата и специалитета', 'Победителям и призёрам Всероссийского конкурса «Большие вызовы» (2 года*)', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
      )
      statusMessage = `Подтверждены баллы ИД в ${universities.length} проверенных вузах.`
    } else {
      statusMessage = 'Баллы в вузах начисляются победителям и призёрам заключительного этапа «Больших вызовов».'
    }
  } else if (category === 'vsosh') {
    const isFinalStage = /заключительн/iu.test(status.normResult) || /заключительн/iu.test(status.normTitle) || status.normKind === 'диплом'
    if (status.isRanked && isFinalStage) {
      isEligible = true
      levelLabel = 'Всероссийская олимпиада школьников · Заключительный этап'
      statusMessage = 'Победители и призёры заключительного этапа ВсОШ имеют безусловное право поступления БВИ по профильному направлению в любой аккредитованный вуз РФ без подтверждения баллами ЕГЭ (ч. 4 ст. 71 273-ФЗ).'
      universities.push(
        makeUni(UNI.msu, 'bvi', 'БВИ без ЕГЭ (ст. 71 273-ФЗ)', 'Профильные программы факультетов МГУ', 'Без подтверждения баллами ЕГЭ; действует 4 года, следующих за годом проведения', 'Федеральный закон № 273-ФЗ, ст. 71', RULES_URL.law273, undefined, true),
        makeUni(UNI.mipt, 'bvi', 'БВИ без ЕГЭ / +10 б. ИД непроф.', 'Профильные физтех-школы и программы', 'БВИ на профильные конкурсы; без использования БВИ (другой вуз/непрофильный предмет) — +10 баллов ИД', 'МФТИ · Порядок ИД 2026', RULES_URL.miptId, undefined, true),
        makeUni(UNI.spbu, 'bvi', 'БВИ без ЕГЭ (ст. 71 273-ФЗ)', 'Профильные программы СПбГУ', 'Без вступительных испытаний и без порога ЕГЭ; действует 4 года', 'Федеральный закон № 273-ФЗ, ст. 71', RULES_URL.law273, undefined, true),
        makeUni(UNI.mephi, 'bvi', 'БВИ без ЕГЭ / +10 б. ИД непроф.', 'Профильные программы МИФИ', 'БВИ без ЕГЭ; при поступлении без использования БВИ — +10 баллов ИД (п. 1)', 'НИЯУ МИФИ · Учёт ИД 2026', RULES_URL.mephiId, undefined, true),
        makeUni(UNI.hse, 'bvi', 'БВИ без ЕГЭ / +10 б. ИД непроф.', 'Профильные программы ВШЭ', 'БВИ без ЕГЭ; при неполучении БВИ — +10 баллов ИД (поступление без льготы)', 'НИУ ВШЭ · Учёт ИД 2026', RULES_URL.hseId, undefined, true),
      )
      verificationNote = 'Право на БВИ по заключительному этапу ВсОШ закрепляется федеральным законом № 273-ФЗ во всех аккредитованных вузах РФ.'
    } else {
      isEligible = status.isRanked || /региональн/iu.test(status.normResult) || status.isParticipant
      levelLabel = 'Всероссийская олимпиада школьников · Региональный этап'
      if (status.isRanked) {
        universities.push(
          makeUni(UNI.mipt, 'id_points', status.isWinner ? '+7 баллов к ЕГЭ (ИД)' : '+5 баллов к ЕГЭ (ИД)', 'Все конкурсные группы базового высшего образования', 'Победителям рег. этапа ВсОШ — 7, призёрам — 5 баллов (не ранее 2022 г.)', 'МФТИ · Порядок ИД 2026', RULES_URL.miptId),
          makeUni(UNI.spbu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Начисляется 10 баллов (суммарный предел общих ИД в СПбГУ — 10 баллов)', 'СПбГУ · Правила ИД 2026', RULES_URL.spbuId),
          makeUni(UNI.mephi, 'id_points', status.isWinner ? '+6 баллов к ЕГЭ (ИД)' : '+4 балла к ЕГЭ (ИД)', 'По профильному предмету программы', 'Победителям — 6, призёрам — 4 балла за региональный этап ВсОШ', 'НИЯУ МИФИ · Учёт ИД 2026', RULES_URL.mephiId),
          makeUni(UNI.spbstu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Победителям и призёрам регионального этапа ВсОШ (Приложение 3)', 'СПбПУ · Правила приёма 2026', RULES_URL.spbstu),
          makeUni(UNI.sechenov, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Медицинские и профильные программы', 'Победителям и призёрам рег. этапа за 11 класс 2025/26 уч. года по профильным предметам', 'Сеченовский университет · Правила 2026', RULES_URL.sechenov),
          makeUni(UNI.urfu, 'id_points', '+7 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Победителям и призёрам регионального этапа ВсОШ (+5 участникам)', 'УрФУ · Правила приёма 2026', RULES_URL.urfuRules),
          makeUni(UNI.ssau, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Все специальности бакалавриата и специалитета', 'Победителям и призёрам регионального этапа ВсОШ (2 года*)', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
          makeUni(UNI.samgtu, 'id_points', status.isWinner ? '+10 баллов к ЕГЭ (ИД)' : '+8 баллов к ЕГЭ (ИД)', 'Профильные специальности (по предмету ВИ)', 'Победителям — 10, призёрам — 8 баллов (2022–2026 гг.)', 'СамГТУ · Приложение № 4, п. 2.1', RULES_URL.samgtuId),
        )
        statusMessage = `Для победителей и призёров регионального этапа ВсОШ подтверждены баллы ИД в ${universities.length} проверенных вузах.`
      } else if (isEligible) {
        universities.push(
          makeUni(UNI.urfu, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Участникам регионального этапа ВсОШ', 'УрФУ · Правила приёма 2026', RULES_URL.urfuRules),
          makeUni(UNI.samgtu, 'id_points', '+3 балла к ЕГЭ (ИД)', 'Профильные специальности (по предмету ВИ)', 'Участникам регионального этапа ВсОШ — 3 балла (2022–2026 гг.)', 'СамГТУ · Приложение № 4, п. 2.1', RULES_URL.samgtuId),
        )
        statusMessage = 'Подтверждены баллы за участие в региональном этапе ВсОШ в УрФУ и СамГТУ.'
      } else {
        statusMessage = 'Укажите этап и статус диплома ВсОШ для точного определения льготы.'
      }
    }
  } else if (category === 'nto' || category === 'rsosh') {
    const level = getRsoshLevel(listed?.levels)
    const roman = level === 1 ? 'I' : level === 2 ? 'II' : 'III'
    const organizerRanks = listed ? (verifiedOrganizerRanks[listed.number] ?? []) : []
    const organizerNames = organizerRanks.map((rank) => raexTop100[rank - 1] ?? '')
    const isNto = category === 'nto' || (listed ? /национальная технологическая олимпиада/i.test(listed.title) : false)
    isEligible = status.isRanked
    levelLabel = listed
      ? `Перечень РСОШ № ${listed.number} · ${roman} уровень`
      : `Перечень РСОШ · ${roman} уровень`

    if (!status.isRanked) {
      statusMessage = `Олимпиада входит в Перечень РСОШ (${roman} уровень). Право БВИ и 100 баллов ЕГЭ получают победители и призёры заключительного этапа; статус участника льгот Перечня не даёт.`
      if (isNto && status.isParticipant) {
        isEligible = true
        universities.push(
          makeUni(UNI.ssau, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Все специальности бакалавриата и специалитета', 'Участникам заключительного этапа НТО, проводимого Самарским университетом (2 года*)', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
        )
        statusMessage = 'В Самарском университете участникам очного финала НТО на площадке вуза начисляется +5 баллов ИД.'
      }
    } else {
      if (level <= 2) {
        universities.push(
          makeUni(
            UNI.msu,
            'bvi',
            'БВИ / 100 баллов + ИД п. 28',
            'Профильные направления по Перечню МГУ',
            'Подтверждение ЕГЭ ≥ 75; без использования особых прав (11 кл.) в ИД п. 28: ' + (level === 1 ? '+10 поб. / +6 приз.' : '+4 поб. / +2 приз.'),
            'МГУ · Правила приёма 2026',
            RULES_URL.msu,
          ),
        )
      }
      universities.push(
        makeUni(
          UNI.mipt,
          isNto ? 'max_score' : 'bvi',
          isNto ? '100 баллов + ИД (+4/+3)' : 'БВИ / 100 б. + ИД (+4/+3)',
          isNto ? 'Информатика / физика по профильным трекам (Прил. 1)' : 'Профильные физтех-школы по Приложению 1 к Порядку 2026',
          'ЕГЭ/ВИ по предмету ≥ 75; при неполучении БВИ/100 б. — ИД.Б3.1: +4 победитель, +3 призёр',
          'МФТИ · Особые права и ИД 2026',
          RULES_URL.miptOlymp,
        ),
        makeUni(
          UNI.spbu,
          isNto ? 'tiebreaker' : 'bvi',
          isNto ? 'Учёт при равенстве (п. 7.28) / Перечень' : 'БВИ / 100 б. по Перечню СПбГУ',
          'Программы по таблице соответствия олимпиад СПбГУ',
          isNto ? 'Отдельные профили РСОШ по Перечню СПбГУ (ЕГЭ ≥ 75) или учёт в ИД при равенстве баллов (п. 7.28)' : 'ЕГЭ ≥ 75 (по ряду направлений порог уточнён в таблице СПбГУ 2026)',
          'СПбГУ · Перечень и ИД 2026',
          RULES_URL.spbuOlymp,
        ),
        makeUni(
          UNI.mephi,
          'bvi',
          'БВИ / 100 баллов + ИД (+10/+8)',
          'Профильные инженерные, ядерные и ИТ-направления',
          'ЕГЭ/ВИ ≥ 75; без использования особых прав (11 кл.) в ИД: +10 победителю, +8 призёру',
          'НИЯУ МИФИ · Особые права и ИД 2026',
          RULES_URL.mephiOlymp,
        ),
        makeUni(
          UNI.hse,
          level <= 2 ? 'bvi' : 'max_score',
          level <= 2 ? 'БВИ / 100 баллов + ИД (+6)' : 'Льготы по Перечню ВШЭ / +6 б. ИД',
          'Программы по таблице соответствия НИУ ВШЭ 2026',
          'Порог ЕГЭ от 75 до 85 баллов (по программе); без использования особых прав (п. 18) — +6 баллов ИД',
          'НИУ ВШЭ · Учёт ИД и льготы 2026',
          RULES_URL.hseId,
        ),
        makeUni(
          UNI.spbstu,
          'bvi',
          'БВИ / 100 баллов + ИД (+10)',
          'Профильные программы по таблице СПбПУ (п. 51)',
          'ЕГЭ ≥ 75; диплом олимпиады из Перечня (или непрофильного трека НТО), не использованный для ОП, даёт +10 баллов ИД (Прил. 3)',
          'СПбПУ · Правила приёма 2026',
          RULES_URL.spbstu,
        ),
        makeUni(
          UNI.urfu,
          'bvi',
          'БВИ / 100 баллов (+4 ИД партн.)',
          'Профильные направления институтов УрФУ',
          'Подтверждение ЕГЭ ≥ 75; финалистам партнёрских олимпиад (Изумруд, Росатом, ОММО, ОРМО и др.) — +4 балла ИД',
          'УрФУ · Льготы олимпиадникам 2026',
          RULES_URL.urfuOlymp,
        ),
        makeUni(
          UNI.tpu,
          'bvi',
          'БВИ / 100 баллов + баллы ИД',
          'Профильные инженерные и ИТ-направления ТПУ',
          'БВИ/100 баллов при ЕГЭ ≥ 75; дипломы закл. этапов Перечня (без использования ОП) дают доп. баллы ИД',
          'ТПУ · Правила приёма 2026',
          RULES_URL.tpuMain,
        ),
        makeUni(
          UNI.itmo,
          'bvi',
          isNto ? 'Льготы Перечня + ИД (+7 Инфохимия/Финтех)' : 'БВИ / 100 баллов по Перечню ИТМО',
          'ИТ, физика, биотехнологии и инженерные программы',
          isNto ? 'ЕГЭ ≥ 75; победителям/призёрам НТО 10–11 кл. 2025 по Инфохимии и Прогр. инж. в финтехе — +7 б. ИД' : 'Подтверждение профильным ЕГЭ ≥ 75',
          'Университет ИТМО · Правила 2026',
          RULES_URL.itmo,
        ),
        makeUni(
          UNI.misis,
          'bvi',
          'БВИ / 100 баллов + ИД (+5/+3)',
          'Все профильные направления НИТУ МИСИС',
          'ЕГЭ ≥ 75; без использования особых прав (Приложение 7 п. 1): +5 победителю, +3 призёру',
          'НИТУ МИСИС · Правила 2026',
          RULES_URL.misis,
        ),
        makeUni(
          UNI.tsu,
          'bvi',
          'БВИ / 100 баллов по профилю',
          'Программы по таблице соответствия ТГУ',
          'Подтверждение профильным ЕГЭ / ВИ не менее 75 баллов',
          'ТГУ · Правила приёма 2026/27',
          RULES_URL.tsu,
        ),
        makeUni(
          UNI.mirea,
          'bvi',
          'БВИ / 100 баллов (Приказ № 669)',
          'Профильные направления РТУ МИРЭА',
          'Предоставляется победителям и призёрам олимпиад Перечня I–III уровней при ЕГЭ/ВИ ≥ 75',
          'РТУ МИРЭА · Олимпиадникам 2026',
          RULES_URL.mireaOlymp,
        ),
        makeUni(
          UNI.ssau,
          'bvi',
          'БВИ / 100 баллов + ИД (+10)',
          'Профильные направления Самарского университета',
          'ЕГЭ ≥ 75; при поступлении без использования особых прав — +10 баллов ИД (срок 2 года*)',
          'Самарский университет · ИД 2026',
          RULES_URL.ssauId,
        ),
        makeUni(
          UNI.samgtu,
          'bvi',
          'БВИ / 100 баллов + ИД (+10/+8)',
          'Профильные направления СамГТУ',
          'ЕГЭ ≥ 75; без использования льготы — +10 победителю, +8 призёру, +3 участнику (2022–2026 гг.)',
          'СамГТУ · Приложение № 4, п. 2.1',
          RULES_URL.samgtuId,
        ),
      )

      if (organizerNames.some((name) => name.includes('Плеханова'))) {
        universities.unshift(makeUni(UNI.rea, 'bvi', 'Олимпиада-организатор · БВИ / 100 б.', 'Экономика, менеджмент, бизнес-информатика, право РЭУ', 'Вузовская олимпиада из Перечня Минобрнауки при подтверждении ЕГЭ ≥ 75', 'Перечень РСОШ · РЭУ', 'https://rsr-olymp.ru/', undefined, true))
      }
      if (organizerNames.some((name) => name.includes('Сеченова'))) {
        universities.unshift(makeUni(UNI.sechenov, 'bvi', 'Олимпиада-организатор · БВИ / 100 б.', 'Лечебное дело, педиатрия, фармация, биотехнологии (Прил. 5)', 'Победителям и призёрам по Приложению № 5 при ЕГЭ/ВИ ≥ 75', 'Сеченовский университет · Правила 2026', RULES_URL.sechenov, undefined, true))
      }

      statusMessage = `Олимпиада ${roman} уровня Перечня Минобрнауки. Показаны проверенные правила приёма 2026 года (${universities.length} вузов).`
      verificationNote =
        'Конкретная льгота (БВИ, 100 баллов или ИД), требуемый класс диплома (10–11 или 11) и порог ЕГЭ (обычно ≥ 75, в ВШЭ до 85) зависят от профиля олимпиады и программы в таблице соответствия выбранного вуза.'
    }
  } else if (category === 'attestat') {
    isEligible = true
    levelLabel = 'Документ об образовании с отличием / Медаль I–II ст.'
    universities.push(
      makeUni(UNI.msu, 'id_points', '+6 баллов к ЕГЭ (ИД)', 'Все программы бакалавриата и специалитета', 'Аттестат/диплом СПО с отличием или с золотой/серебряной медалью (п. 28)', 'МГУ · Правила приёма 2026', RULES_URL.msu),
      makeUni(UNI.mipt, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Все конкурсные группы', 'ИД.Б4.46: аттестат с отличием, диплом СПО с отличием или медаль I/II степени', 'МФТИ · Порядок ИД 2026', RULES_URL.miptId),
      makeUni(UNI.spbu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Суммарный лимит всех общих ИД в СПбГУ — 10 баллов (п. 7.25)', 'СПбГУ · Правила ИД 2026', RULES_URL.spbuId),
      makeUni(UNI.mephi, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат или диплом СПО с отличием / золотой (серебряной) медалью', 'НИЯУ МИФИ · Учёт ИД 2026', RULES_URL.mephiId),
      makeUni(UNI.hse, 'id_points', '+3 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат с отличием или медаль I/II степени; диплом СПО с отличием', 'НИУ ВШЭ · Учёт ИД 2026', RULES_URL.hseId),
      makeUni(UNI.ranepa, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Документ об образовании с отличием или медаль «За особые успехи в учении» I/II ст. (п. 47)', 'РАНХиГС · Правила приёма 2026', RULES_URL.ranepa),
      makeUni(UNI.spbstu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат с отличием и медаль I/II степени, диплом СПО с отличием (Приложение 3)', 'СПбПУ · Правила приёма 2026', RULES_URL.spbstu),
      makeUni(UNI.urfu, 'id_points', '+6 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат/диплом СПО с отличием или медаль', 'УрФУ · Правила приёма 2026', RULES_URL.urfuRules),
      makeUni(UNI.mpei, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Документ об образовании с отличием или медаль I/II степени', 'НИУ МЭИ · Правила приёма 2026', RULES_URL.mpei),
      makeUni(UNI.leti, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат/диплом СПО с отличием или золотая/серебряная медаль (Приложение № 6)', 'ЛЭТИ · Приложение № 6 2026', RULES_URL.letiId),
      makeUni(UNI.susu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Документ об образовании или квалификации с отличием (глава IV)', 'ЮУрГУ · Правила приёма 2026', RULES_URL.susu),
      makeUni(UNI.ssau, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Все специальности', 'Аттестат с отличием / диплом СПО с отличием', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
      makeUni(UNI.nstu, 'id_points', '+5 баллов (+2 за медаль)', 'Программы бакалавриата и специалитета', '5 баллов за аттестат/диплом с отличием и +2 за медаль I/II ст. (по выписке)', 'НГТУ НЭТИ · ИД 2026', RULES_URL.nstuId),
      makeUni(UNI.stankin, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат или диплом с отличием', 'МГТУ СТАНКИН · ИД 2026', RULES_URL.stankinId),
      makeUni(UNI.samgtu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Аттестат/диплом СПО с отличием или медаль I/II степени (Приложение № 4, п. 3)', 'СамГТУ · Приложение № 4', RULES_URL.samgtuId),
    )
    statusMessage = `Подтверждены точные баллы за отличие в учёбе по правилам 2026 года (${universities.length} проверенных вузов).`
  } else if (category === 'gto') {
    isEligible = true
    const isGold = /золот/iu.test(status.combined) || !/серебр|бронз/iu.test(status.combined)
    levelLabel = isGold ? 'Знак отличия ГТО (золотой)' : 'Знак отличия ГТО (серебряный / бронзовый)'
    universities.push(
      makeUni(UNI.msu, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Все программы бакалавриата и специалитета', 'Золотой, серебряный или бронзовый знак ГТО своей возрастной группы (п. 28)', 'МГУ · Правила приёма 2026', RULES_URL.msu),
      makeUni(UNI.spbu, 'id_points', '+10 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой, серебряный или бронзовый знак ГТО (в пределах общего максимума 10 б.)', 'СПбГУ · Правила ИД 2026', RULES_URL.spbuId),
      makeUni(UNI.mephi, 'id_points', isGold ? '+4 балла к ЕГЭ (ИД)' : '+2–3 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой — 4, серебряный — 3, бронзовый — 2 балла', 'НИЯУ МИФИ · Учёт ИД 2026', RULES_URL.mephiId),
      makeUni(UNI.hse, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой, серебряный или бронзовый знак ГТО своей возрастной группы (2025/2026)', 'НИУ ВШЭ · Учёт ИД 2026', RULES_URL.hseId),
      makeUni(UNI.ranepa, 'id_points', '+3 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой, серебряный или бронзовый знак отличия ГТО (п. 47)', 'РАНХиГС · Правила приёма 2026', RULES_URL.ranepa),
      makeUni(UNI.spbstu, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой, серебряный или бронзовый знак ГТО своей возрастной ступени (Приложение 3)', 'СПбПУ · Правила приёма 2026', RULES_URL.spbstu),
      makeUni(UNI.mpei, 'id_points', '+4 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой, серебряный или бронзовый знак ГТО своей возрастной группы', 'НИУ МЭИ · Правила приёма 2026', RULES_URL.mpei),
      makeUni(UNI.nstu, 'id_points', isGold ? '+3 балла к ЕГЭ (ИД)' : '+1–2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой — 3, серебряный — 2, бронзовый — 1 балл', 'НГТУ НЭТИ · ИД 2026', RULES_URL.nstuId),
      makeUni(UNI.stankin, 'id_points', '+3–5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'За золотой, серебряный или бронзовый знак ГТО', 'МГТУ СТАНКИН · ИД 2026', RULES_URL.stankinId),
      makeUni(UNI.samgtu, 'id_points', isGold ? '+3 балла к ЕГЭ (ИД)' : '+2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой — 3 балла, серебряный/бронзовый — 2 балла (Приложение № 4, п. 1.4)', 'СамГТУ · Приложение № 4', RULES_URL.samgtuId),
    )
    if (isGold) {
      universities.push(
        makeUni(UNI.urfu, 'id_points', '+1 балл к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой знак ГТО (с удостоверением своей возрастной ступени)', 'УрФУ · Правила приёма 2026', RULES_URL.urfuRules),
        makeUni(UNI.leti, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Золотой знак ГТО (Приложение № 6)', 'ЛЭТИ · Приложение № 6 2026', RULES_URL.letiId),
        makeUni(UNI.ssau, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Все специальности', 'Золотой знак ГТО (возрастная группа 2025/2026)', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
      )
    }
    statusMessage = `Подтверждены баллы за знак ГТО в ${universities.length} проверенных вузах (при условии прохождения норматива в возрастной ступени 2025/2026 гг.).`
  } else if (category === 'volunteering') {
    isEligible = true
    levelLabel = 'Волонтёрская (добровольческая) деятельность'
    universities.push(
      makeUni(UNI.ranepa, 'id_points', '+3 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Не менее 100 верифицированных часов на добро.рф (dobro.ru) без ограничения по срокам (п. 47)', 'РАНХиГС · Правила приёма 2026', RULES_URL.ranepa),
      makeUni(UNI.urfu, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Не менее 100 верифицированных часов на dobro.ru с обязательным указанием ID', 'УрФУ · Правила приёма 2026', RULES_URL.urfuRules),
      makeUni(UNI.ssau, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Все специальности', 'Не менее 100 часов (верифицированный профиль dobro.ru или заверенная бумажная книжка)', 'Самарский университет · ИД 2026', RULES_URL.ssauId),
      makeUni(UNI.stankin, 'id_points', '+5 баллов к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Осуществление добровольческой деятельности не менее 20 часов в течение 2 лет', 'МГТУ СТАНКИН · ИД 2026', RULES_URL.stankinId),
      makeUni(UNI.samgtu, 'id_points', '+2 балла к ЕГЭ (ИД)', 'Программы бакалавриата и специалитета', 'Электронная книжка на dobro.ru с наличием не менее 20 верифицированных часов (Приложение № 4, п. 4)', 'СамГТУ · Приложение № 4', RULES_URL.samgtuId),
    )
    statusMessage = `Подтверждены правила начисления баллов за волонтёрство в ${universities.length} проверенных вузах.`
  } else {
    isEligible = false
    levelLabel = status.isRanked ? 'Личное портфолио · Индивидуальное достижение' : 'Документ участника'
    statusMessage =
      'Это достижение не входит в Перечень олимпиад РСОШ 2025/26 / ВсОШ и не обнаружено в опубликованных нами таблицах общих индивидуальных достижений проверенных вузов на 2026 год.'
    verificationNote =
      'Некоторые вузы начисляют баллы за собственные профильные олимпиады или конкурсы. Проверьте раздел «Индивидуальные достижения» на сайте приёмной комиссии выбранного вами вуза.'
  }

  universities = universities.sort((a, b) => a.rank - b.rank)

  const bviCount = universities.filter(u => u.benefitType === 'bvi').length
  const maxScoreCount = universities.filter(u => u.benefitType === 'max_score').length
  const idPointsCount = universities.filter(u => u.benefitType === 'id_points').length
  const tiebreakerCount = universities.filter(u => u.benefitType === 'tiebreaker').length
  const hasTop100Match = universities.some(u => u.isTop100)

  return {
    isRanked: status.isRanked,
    isEligible,
    hasTop100Match,
    title,
    normalizedTitle: status.normTitle,
    category,
    levelLabel,
    statusMessage,
    verificationNote,
    totalCount: universities.length,
    bviCount,
    maxScoreCount,
    idPointsCount,
    tiebreakerCount,
    universities,
  }
}

export function hasDiplomaBenefit(diploma: DiplomaFields): boolean {
  return getDiplomaBenefitsSummary(diploma).isEligible
}

interface DiplomaBenefitsProps {
  diploma: DiplomaFields
}

/** Lightweight O(1) inline badge strip rendered inside uniform Portfolio cards. */
export function DiplomaBenefits({ diploma }: DiplomaBenefitsProps) {
  const summary = getDiplomaBenefitsSummary(diploma)

  return (
    <div className="records-benefit-strip" aria-label="Статус льгот при поступлении">
      <span
        className={`records-benefit-chip ${summary.isEligible ? 'is-eligible' : 'is-neutral'}`}
        title={summary.shortBadge}
      >
        {summary.category === 'vsosh' || summary.category === 'rsosh' || summary.category === 'nto' ? (
          <GraduationCap size={12} aria-hidden="true" />
        ) : summary.isEligible ? (
          <PlusCircle size={12} aria-hidden="true" />
        ) : (
          <Award size={12} aria-hidden="true" />
        )}
        <span>{summary.shortBadge}</span>
      </span>

      {summary.hasTop100Match && (
        <span className="records-top100-badge" title="Подтверждено в вузах рейтинга Топ-100">
          <CheckCircle2 size={11} aria-hidden="true" />
          <span>Топ-100</span>
        </span>
      )}

      {!summary.hasTop100Match && summary.category !== 'other' && (
        <span className="records-plus-mini-badge">
          <Sparkles size={11} aria-hidden="true" />
          <span>Поступишь+</span>
        </span>
      )}
    </div>
  )
}
