export const TRACKING_SEASON = '2026/2027'
export const trackingProviders = [
  { id: 'hse', name: 'Высшая проба', domains: ['hse.ru'], query: 'from:(hse.ru) "Высшая проба"', identity: /высш(?:ая|ей|ую)\s+проб[аыуе]/, source: 'https://olymp.hse.ru/mmo/instr-reg' },
  { id: 'spbu', name: 'Олимпиада СПбГУ', domains: ['spbu.ru'], query: 'from:(spbu.ru) олимпиада', identity: /олимпиад[а-я\s«»"-]{0,50}спбгу|олимпиад[а-я\s«»"-]{0,50}санкт-петербургского\s+государственного/, source: 'https://sch-olymp.spbu.ru/' },
  { id: 'lomonosov', name: 'Ломоносов', domains: ['msu.ru'], query: 'from:(msu.ru) {Ломоносов "olymp.msu.ru"}', identity: /ломоносов|https?:\/\/olymp\.msu\.ru\//, source: 'https://olymp.msu.ru/rus/page/main/29/page/kak-zaregistrirovatsya-na-sajte' },
  { id: 'nto', name: 'НТО', domains: ['ntcontest.ru', 'kruzhok.org'], query: '{from:ntcontest.ru from:kruzhok.org} {НТО "Национальная технологическая"}', identity: /национальн(?:ая|ой|ую)\s+технологическ(?:ая|ой|ую)\s+олимпиад|(?:^|[\s«"])нто(?:[\s»".,]|$)/, source: 'https://ntcontest.ru/participants/faq/' },
  { id: 'polytech', name: 'Политехническая', domains: ['spbstu.ru'], query: 'from:(spbstu.ru) олимпиада', identity: /политехническ(?:ая|ой|ую)\s+олимпиад/, source: 'https://olymp.spbstu.ru/' },
] as const
export type EvidencePhase = 'account-created' | 'submitted' | 'waiting-round' | 'round-submitted' | 'admitted' | 'results'
export type TrackingEvidence = { messageId: string; receivedAt: string; phase: EvidencePhase; season: string; opportunityId?: string; source?: string }
export function providerForEvidence(evidence: TrackingEvidence) {
  // Old local HSE confirmations predate opportunityId; preserve them without accepting other IDs.
  const id = evidence.opportunityId || (evidence.source === 'gmail-hse' || !evidence.source ? 'hse' : undefined)
  return trackingProviders.find(p => p.id === id && (!evidence.source || evidence.source === `gmail-${p.id}`))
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
