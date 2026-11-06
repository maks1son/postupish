import { inMailSeason, mentionsOtherSeason, mailBodyText, hasPersonalResults, unconditionalText } from './mail-content.ts'
export type GmailMessage = { id: string; internalDate: string; payload?: { mimeType?: string; headers?: { name: string; value: string }[]; body?: { data?: string }; parts?: GmailMessage['payload'][] } }
export type MailEvidence = { messageId: string; receivedAt: string; phase: 'waiting-round' | 'results'; subject: string; profile?: string; source: 'gmail-hse'; season: string }
// Deliberately narrow: account creation, reminders and generic announcements are not evidence of registration.
export function recognizeHseMail(message: GmailMessage, season = '2026/2027'): MailEvidence | null {
  const headers = message.payload?.headers || []
  const get = (name: string) => headers.filter(h => h.name.toLowerCase() === name).map(h => h.value).join('\n')
  const from = get('from')
  if (!/(?:<|\s|^)[^<>\s]+@(?:[a-z0-9-]+\.)*hse\.ru(?:>|\s|$)/i.test(from)) return null
  const auth = headers.find(h => h.name.toLowerCase() === 'authentication-results' && /^mx\.google\.com\s*;/i.test(h.value))?.value || ''
  if (!/dmarc=pass\b/i.test(auth) || !/header\.from=(?:[a-z0-9-]+\.)*hse\.ru(?:[;\s]|$)/i.test(auth)) return null
  const subject = get('subject').replace(/[\r\n]/g, ' ').slice(0, 200)
  const body = mailBodyText(message.payload, false).normalize('NFKC').toLowerCase().replace(/ё/g, 'е')
  const text = `${subject.toLowerCase()}\n${body}`
  const date = new Date(Number(message.internalDate))
  if (!inMailSeason(message.internalDate, season) || mentionsOtherSeason(text, season)) return null
  if (!/высш(?:ая|ей|ую)\s+проб[аыуе]/.test(text)) return null
  const statements = unconditionalText(body)
  if (/не\s+(?:зарегистрирован|завершена|подтверждена)|регистраци[яи]\s+(?:отменена|отклонена)|ошибка\s+регистрации/.test(statements)) return null
  const profile = text.match(/(?:профиль|предмет)\s*[:—-]\s*([^\n.]{2,70})/)?.[1]?.trim()
  const numberedConfirmation = /(?:вы\s+успешно\s+зарегистрированы|ваша\s+регистрация\s+(?:успешно\s+)?(?:завершена|подтверждена))/.test(statements)
    && /регистрационн(?:ый|ого)\s+номер\s*[:№#-]?\s*[a-zа-я0-9][a-zа-я0-9/-]{2,}/i.test(statements)
  // HSE also sends a direct confirmation naming the olympiad without a number on the same line.
  const namedConfirmation = /(?:^|\n)\s*вы\s+зарегистрированы\s+на\s+всероссийскую\s+олимпиаду\s+школьников\s+[«"“]?высшая\s+проба[»"”]?\s*[.!\r\n]/.test(statements)
  const registration = numberedConfirmation || namedConfirmation
  const personalResults = hasPersonalResults(body)
  if (!registration && !personalResults) return null
  return { messageId: message.id, receivedAt: date.toISOString(), phase: personalResults ? 'results' : 'waiting-round', subject, ...(profile ? { profile } : {}), source: 'gmail-hse', season }
}
