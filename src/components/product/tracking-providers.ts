export const TRACKING_SEASON = '2026/2027'
const innopolisProfiles = [
  ['math', 'Математика', 'math', 'математик[аеу]|mathematics'],
  ['informatics', 'Информатика', 'informatics', 'информатик[аеу]|informatics'],
  ['security', 'Информационная безопасность', 'cyberbez', 'информационн(?:ая|ой|ую) безопасность|information security'],
  ['ai', 'Искусственный интеллект', 'ai', 'искусственн(?:ый|ому|ого) интеллект(?:у|а)?|artificial intelligence'],
  ['robotics', 'Робототехника', 'robo', 'робототехник[аеу]|robotics'],
] as const

export const trackingProviders = [
  { id: 'hse', name: 'Высшая проба', domains: ['hse.ru'], query: 'from:(hse.ru) "Высшая проба"', identity: /высш(?:ая|ей|ую)\s+проб[аыуе]/, source: 'https://olymp.hse.ru/mmo/instr-reg' },
  { id: 'spbu', name: 'Олимпиада СПбГУ', domains: ['spbu.ru'], query: 'from:(spbu.ru) олимпиада', identity: /олимпиад[а-я\s«»"-]{0,50}спбгу|олимпиад[а-я\s«»"-]{0,50}санкт-петербургского\s+государственного/, source: 'https://sch-olymp.spbu.ru/' },
  { id: 'lomonosov', name: 'Ломоносов', domains: ['msu.ru'], query: 'from:(msu.ru) {Ломоносов "olymp.msu.ru"}', identity: /ломоносов|https?:\/\/olymp\.msu\.ru\//, source: 'https://olymp.msu.ru/rus/page/main/29/page/kak-zaregistrirovatsya-na-sajte' },
  { id: 'nto', name: 'НТО', domains: ['ntcontest.ru', 'kruzhok.org'], query: '{from:ntcontest.ru from:kruzhok.org} {НТО "Национальная технологическая"}', identity: /национальн(?:ая|ой|ую)\s+технологическ(?:ая|ой|ую)\s+олимпиад|(?:^|[\s«"])нто(?:[\s»".,]|$)/, source: 'https://ntcontest.ru/participants/faq/' },
  { id: 'polytech', name: 'Политехническая', domains: ['spbstu.ru'], query: 'from:(spbstu.ru) олимпиада', identity: /политехническ(?:ая|ой|ую)\s+олимпиад/, source: 'https://olymp.spbstu.ru/' },
  { id: 'izumrud', name: 'Изумруд', domains: ['urfu.ru', 'urfu-mailing.ru'], query: '{from:urfu.ru from:urfu-mailing.ru} Изумруд', identity: /олимпиад[^\n]{0,45}изумруд(?![.\s-]*дебют)/, source: 'https://dovuz.urfu.ru/olymps/izumrud/reglament' },
  { id: 'mission', name: 'Миссия выполнима', domains: ['fa.ru'], query: 'from:fa.ru "Миссия выполнима"', identity: /миссия\s+выполнима/, source: 'https://www.fa.ru/for-applicants/olympiads/mission/' },
  { id: 'plekhanov', name: 'Плехановская олимпиада', domains: ['rea.ru'], query: 'from:rea.ru {Плехановская Плехановской}', identity: /плехановск[а-я]+\s+олимпиад/, source: 'https://www.rea.ru/pk/entrant/posh' },
  { id: 'ranepa', name: 'Олимпиада школьников РАНХиГС', domains: ['ranepa.ru'], query: 'from:ranepa.ru "олимпиада школьников"', identity: /олимпиад[а-я]*\s+школьников\s+(?:ранхигс|президентской академии)/, source: 'https://olymp.ranepa.ru/' },
  { id: 'itmo', name: 'Олимпиада школьников ИТМО', domains: ['itmo.ru'], query: 'from:itmo.ru "олимпиада школьников"', identity: /олимпиад[а-я]*\s+школьников\s+(?:университета\s+)?итмо/, source: 'https://olymp.itmo.ru/' },
  { id: 'rosatom', name: 'Росатом', domains: ['mephi.ru'], query: 'from:mephi.ru Росатом', identity: /олимпиад[^\n]{0,45}росатом/, source: 'https://olymp.mephi.ru/rosatom/about' },
  { id: 'vsesibir', name: 'Всесибирская открытая олимпиада', domains: ['nsu.ru'], query: 'from:nsu.ru {Всесибирская Всесибирской}', identity: /всесибирск[а-я]+\s+открыт[а-я]+\s+олимпиад/, source: 'https://education.nsu.ru/nsu-for-pupils' },
  ...innopolisProfiles.map(([id, name, page, subject]) => ({
    id: `innopolis-${id}`,
    name: `Иннополис Open · ${name}`,
    domains: ['innopolis.ru', 'innopolis.university'],
    query: '{from:innopolis.ru from:innopolis.university} {олимпиада olympiad "Innopolis Open" "Иннополис Опен"}',
    identity: new RegExp(`(?:innopolis open|иннополис(?: open| опен|а))[^\\n]{0,35}(?:${subject})(?![а-яa-z])`),
    source: `https://dovuz.innopolis.university/innopolis-open/${page}`,
  })),
] as const
export type EvidencePhase = 'account-created' | 'submitted' | 'waiting-round' | 'round-submitted' | 'admitted' | 'results'
export type TrackingEvidence = {
  messageId: string
  receivedAt: string
  phase: EvidencePhase
  season: string
  opportunityId?: string
  source?: string
  cabinetUrl?: string
  participantCode?: string
  details?: string
  portalName?: string
}
export function providerForEvidence(evidence: TrackingEvidence) {
  // Old local HSE confirmations predate opportunityId; preserve them without accepting other IDs.
  const id = evidence.opportunityId || (evidence.source === 'gmail-hse' || !evidence.source ? 'hse' : undefined)
  return trackingProviders.find(p => p.id === id && (!evidence.source || evidence.source === `gmail-${p.id}` || evidence.source === `extension-${p.id}` || evidence.source === `tracker-${p.id}`))
}
export const evidenceLabels: Record<EvidencePhase, string> = { 'account-created': 'Личный кабинет создан', submitted: 'Заявка подана', 'waiting-round': 'Регистрация подтверждена', 'round-submitted': 'Работа отправлена', admitted: 'Допуск к туру подтверждён', results: 'Результаты опубликованы' }

export function isTrackingEvidence(value: unknown): value is TrackingEvidence {
  if (!value || typeof value !== 'object') return false
  const event = value as TrackingEvidence
  if (typeof event.messageId !== 'string' || !event.messageId || event.messageId.length > 200 || typeof event.receivedAt !== 'string' || event.season !== TRACKING_SEASON || !Object.hasOwn(evidenceLabels, event.phase)) return false
  const time = Date.parse(event.receivedAt)
  const [start, end] = TRACKING_SEASON.split('/')
  return Number.isFinite(time) && time >= Date.parse(`${start}-08-01T00:00:00Z`) && time < Date.parse(`${end}-08-01T00:00:00Z`) && time <= Date.now() && !!providerForEvidence(event)
}
