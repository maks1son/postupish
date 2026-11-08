import { inMailSeason, mentionsOtherSeason, mailBodyText, hasPersonalResults, unconditionalText } from './mail-content.ts'
import { trackingProviders, type EvidencePhase } from '../src/components/product/tracking-providers.ts'
import { recognizeHseMail, type GmailMessage, type MailEvidence } from './hse-mail.ts'
export type OlympiadEvidence = Omit<MailEvidence, 'phase' | 'source'> & { opportunityId: string; phase: EvidencePhase; source: string }
export function recognizeOlympiadMail(message: GmailMessage, season = '2026/2027', onlyProvider?: string): OlympiadEvidence | null {
  const h = message.payload?.headers || []
  const get = (name: string) => h.filter(v => v.name.toLowerCase() === name).map(v => v.value).join('\n')
  const domain = get('from').match(/(?:<|\s|^)[^<>\s]+@([a-z0-9.-]+)(?:>|\s|$)/i)?.[1]?.toLowerCase()
  const auth = h.find(v => v.name.toLowerCase() === 'authentication-results' && /^mx\.google\.com\s*;/i.test(v.value))?.value || ''
  const authDomain = auth.match(/header\.from=([^;\s]+)/i)?.[1]?.toLowerCase()
  const matchesDomain = (value: string | undefined, root: string) => !!value && (value === root || value.endsWith(`.${root}`))
  if (!domain || !authDomain || !/dmarc=pass\b/i.test(auth)) return null
  const subject = get('subject').replace(/[\r\n]/g,' ').slice(0,200)
  const body = mailBodyText(message.payload).normalize('NFKC').toLowerCase().replace(/ё/g,'е')
  const text = `${subject.toLowerCase().replace(/ё/g,'е')}\n${body}`
  const matchingProviders = trackingProviders.filter(p => p.domains.some(root => matchesDomain(domain, root) && matchesDomain(authDomain, root)) && p.identity.test(text))
  const [provider] = matchingProviders
  if (matchingProviders.length !== 1 || !provider || (onlyProvider && provider.id !== onlyProvider)) return null
  if (provider.id === 'lomonosov' && !(domain === 'olymp.msu.ru' && /https?:\/\/olymp\.msu\.ru\//.test(body)) && !/олимпиад[^\n]{0,45}ломоносов/.test(text)) return null
  if (provider.id === 'nto' && /талант\s+нто/.test(text) && !/национальн(?:ая|ой|ую)\s+технологическ(?:ая|ой|ую)\s+олимпиад/.test(text)) return null
  const date = new Date(Number(message.internalDate))
  if (!inMailSeason(message.internalDate, season) || mentionsOtherSeason(text, season)) return null
  if (provider.id === 'hse') { const evidence = recognizeHseMail(message, season); if (evidence) return { ...evidence, opportunityId: 'hse' } }
  const statements = unconditionalText(body)
  if (provider.id === 'mission' && /(?:подготовку|подготовительные курсы|вебинар|интенсив)/i.test(subject)) return null
  if (/не\s+(?:зарегистрирован|подана|принята|допущен)|заявк[аи]\s+(?:отклонена|отменена)|регистраци[яи]\s+(?:отменена|отклонена)|отказ\s+в\s+допуске/.test(statements)) return null
  // Instructions, invitations, credential reset, newsletters and general result announcements are not personal evidence.
  let phase: EvidencePhase | undefined
  if (hasPersonalResults(statements)) phase = 'results'
  else if (/(?:^|\n)\s*вы\s+(?:успешно\s+)?допущены\s+к\s+(?:участию\s+в\s+)?(?:заключительному|финальному|второму|следующему)\s+(?:этапу|туру)/.test(statements)) phase = 'admitted'
  else if (/(?:ваша\s+(?:работа|решение)\s+(?:успешно\s+)?(?:отправлена|принята)|вы\s+успешно\s+отправили\s+(?:работу|решение))/.test(statements)) phase = 'round-submitted'
  else if (provider.id === 'lomonosov' && domain === 'olymp.msu.ru' && /вы\s+успешно\s+подали\s+заявку\s+на\s+участие\s+в\s+мероприятии/.test(statements) && /вашей\s+заявке\s+присвоен\s+уникальный\s+номер/.test(statements) && /https?:\/\/olymp\.msu\.ru\//.test(statements)) phase = 'submitted'
  else if (/(?:^|\n)\s*вы\s+(?:успешно\s+)?зарегистрированы\s+на\s+(?:(?:всероссийскую|политехническую|национальную\s+технологическую)\s+)?олимпиаду/.test(statements) && !/если\s+вы\s+(?:успешно\s+)?зарегистрированы/.test(statements)) phase = 'waiting-round'
  else if (/ваша\s+заявка\s+на\s+участие\s+в\s+олимпиаде[^\n]{0,120}(?:принята|зарегистрирована)/.test(statements)) phase = 'submitted'
  else if (provider.id === 'spbu' && /(?:^|\n)\s*вы\s+зарегистрировались\s+в\s+личном\s+кабинете\s+участника\s+олимпиады\s+школьников\s+спбгу/.test(statements)) phase = 'account-created'
  else if (provider.id.startsWith('innopolis-') && /(?:^|\n)\s*(?:you (?:are|have been) (?:successfully )?registered for (?:the )?innopolis open|your registration for (?:the )?innopolis open[^\n]{0,90} (?:is|has been) confirmed)(?:[\s.:,]|$)/.test(statements)) phase = 'waiting-round'
  else if (provider.id === 'izumrud' && /^заявка на участие (?:в )?олимпиад[еы]\s+[«"]изумруд[»"]\s+одобрена[.!]?$/i.test(subject.trim())) phase = 'submitted'
  if (!phase) return null
  return { messageId: message.id, receivedAt: date.toISOString(), phase, subject, source: `gmail-${provider.id}`, opportunityId: provider.id, season }
}
