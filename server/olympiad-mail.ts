import { trackingProviders, type EvidencePhase } from '../src/components/product/tracking-providers.ts'
import { recognizeHseMail, type GmailMessage, type MailEvidence } from './hse-mail.ts'
export type OlympiadEvidence = Omit<MailEvidence, 'phase' | 'source'> & { opportunityId: string; phase: EvidencePhase; source: string }
function partText(part: GmailMessage['payload']): string {
  if (!part) return ''
  const raw = part.body?.data && ['text/plain', 'text/html'].includes(part.mimeType || '') ? Buffer.from(part.body.data, 'base64url').toString('utf8').slice(0,300000) : ''
  const plain = part.mimeType === 'text/html' ? raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<(?:br|\/p|\/div|\/tr)\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&quot;/gi,'"').replace(/&amp;/gi,'&').replace(/&#(\d+);/g,(_, n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ' ') : raw
  return [plain,...(part.parts || []).map(partText)].join('\n')
}
export function recognizeOlympiadMail(message: GmailMessage, season = '2026/2027', onlyProvider?: string): OlympiadEvidence | null {
  const h = message.payload?.headers || []
  const get = (name: string) => h.filter(v => v.name.toLowerCase() === name).map(v => v.value).join('\n')
  const domain = get('from').match(/(?:<|\s|^)[^<>\s]+@([a-z0-9.-]+)(?:>|\s|$)/i)?.[1]?.toLowerCase()
  const auth = h.find(v => v.name.toLowerCase() === 'authentication-results' && /^mx\.google\.com\s*;/i.test(v.value))?.value || ''
  const authDomain = auth.match(/header\.from=([^;\s]+)/i)?.[1]?.toLowerCase()
  const matchesDomain = (value: string | undefined, root: string) => !!value && (value === root || value.endsWith(`.${root}`))
  if (!domain || !authDomain || !/dmarc=pass\b/i.test(auth)) return null
  const subject = get('subject').replace(/[\r\n]/g,' ').slice(0,200)
  const body = partText(message.payload).normalize('NFKC').toLowerCase().replace(/ё/g,'е')
  const text = `${subject.toLowerCase().replace(/ё/g,'е')}\n${body}`
  const provider = trackingProviders.find(p => (!onlyProvider || p.id === onlyProvider) && p.domains.some(root => matchesDomain(domain, root) && matchesDomain(authDomain, root)) && p.identity.test(text))
  if (!provider) return null
  if (provider.id === 'lomonosov' && !(domain === 'olymp.msu.ru' && /https?:\/\/olymp\.msu\.ru\//.test(body)) && !/олимпиад[^\n]{0,45}ломоносов/.test(text)) return null
  if (provider.id === 'nto' && /талант\s+нто/.test(text) && !/национальн(?:ая|ой|ую)\s+технологическ(?:ая|ой|ую)\s+олимпиад/.test(text)) return null
  const date = new Date(Number(message.internalDate))
  if (!Number.isFinite(date.getTime()) || date < new Date(`${season.slice(0,4)}-08-01T00:00:00Z`) || date > new Date()) return null
  // Explicitly dated notices for other academic years cannot change this season's status.
  const years = [...text.matchAll(/\b(20\d{2})\s*[\/–-]\s*(20\d{2}|\d{2})\b/g)].map(m => `${m[1]}/${m[2].length === 2 ? m[1].slice(0,2)+m[2] : m[2]}`)
  if (years.length && !years.includes(season)) return null
  if (provider.id === 'hse') { const evidence = recognizeHseMail(message, season); if (evidence) return { ...evidence, opportunityId: 'hse' } }
  if (/не\s+(?:зарегистрирован|подана|принята|допущен)|заявк[аи]\s+(?:отклонена|отменена)|регистраци[яи]\s+(?:отменена|отклонена)|отказ\s+в\s+допуске/.test(text)) return null
  // Instructions, invitations, credential reset, newsletters and general result announcements are not personal evidence.
  let phase: EvidencePhase | undefined
  if (/(?:ваши\s+результаты|результаты\s+вашей\s+работы)\s+(?:опубликованы|доступны)/.test(body)) phase = 'results'
  else if (/(?:^|\n)\s*вы\s+(?:успешно\s+)?допущены\s+к\s+(?:участию\s+в\s+)?(?:заключительному|финальному|второму|следующему)\s+(?:этапу|туру)/.test(body)) phase = 'admitted'
  else if (/(?:ваша\s+(?:работа|решение)\s+(?:успешно\s+)?(?:отправлена|принята)|вы\s+успешно\s+отправили\s+(?:работу|решение))/.test(body)) phase = 'round-submitted'
  else if (provider.id === 'lomonosov' && domain === 'olymp.msu.ru' && /вы\s+успешно\s+подали\s+заявку\s+на\s+участие\s+в\s+мероприятии/.test(body) && /вашей\s+заявке\s+присвоен\s+уникальный\s+номер/.test(body) && /https?:\/\/olymp\.msu\.ru\//.test(body)) phase = 'submitted'
  else if (/(?:^|\n)\s*вы\s+(?:успешно\s+)?зарегистрированы\s+на\s+(?:(?:всероссийскую|политехническую|национальную\s+технологическую)\s+)?олимпиаду/.test(body) && !/если\s+вы\s+(?:успешно\s+)?зарегистрированы/.test(body)) phase = 'waiting-round'
  else if (/ваша\s+заявка\s+на\s+участие\s+в\s+олимпиаде[^\n]{0,120}(?:принята|зарегистрирована)/.test(body)) phase = 'submitted'
  else if (provider.id === 'spbu' && /(?:^|\n)\s*вы\s+зарегистрировались\s+в\s+личном\s+кабинете\s+участника\s+олимпиады\s+школьников\s+спбгу/.test(body)) phase = 'account-created'
  if (!phase) return null
  return { messageId: message.id, receivedAt: date.toISOString(), phase, subject, source: `gmail-${provider.id}`, opportunityId: provider.id, season }
}
