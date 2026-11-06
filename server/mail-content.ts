import type { GmailMessage } from './hse-mail.ts'

export function seasonWindow(season: string) {
  const match = /^(20\d{2})\/(20\d{2})$/.exec(season)
  if (!match || Number(match[2]) !== Number(match[1]) + 1) return null
  return { start: Date.parse(`${match[1]}-08-01T00:00:00Z`), end: Date.parse(`${match[2]}-08-01T00:00:00Z`) }
}
export function inMailSeason(timestamp: string, season: string, now = Date.now()) {
  const window = seasonWindow(season), value = Number(timestamp)
  return !!window && Number.isFinite(value) && value >= window.start && value < window.end && value <= now
}
export function mentionsOtherSeason(text: string, season: string) {
  const years = [...text.matchAll(/\b(20\d{2})\s*[\/–-]\s*(20\d{2}|\d{2})\b/g)]
    .map(m => [m[1], m[2].length === 2 ? m[1].slice(0,2) + m[2] : m[2]])
    .filter(([start, end]) => Number(end) === Number(start) + 1)
    .map(([start, end]) => `${start}/${end}`)
  return years.length > 0 && !years.includes(season)
}
export function unquotedText(text: string) {
  return text.split(/(?:^|\n)(?:-{2,}\s*(?:Forwarded message|Original Message|Пересылаемое сообщение|Исходное сообщение)|On .+wrote:)/i)[0]
    .split('\n').filter(line => !/^\s*>/.test(line)).join('\n').slice(0, 300000)
}
export function mailBodyText(part: GmailMessage['payload'], html = true, depth = 0): string {
  if (!part || depth > 15 || part.mimeType === 'message/rfc822') return ''
  const raw = part.body?.data && (part.mimeType === 'text/plain' || (html && part.mimeType === 'text/html')) ? Buffer.from(part.body.data, 'base64url').toString('utf8').slice(0, 300000) : ''
  const plain = part.mimeType === 'text/html' ? raw
    .replace(/<(script|style|blockquote)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(?:br|\/p|\/div|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&quot;/gi, '"').replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ' ') : raw
  return unquotedText([plain, ...(part.parts || []).map(child => mailBodyText(child, html, depth + 1))].join('\n'))
}
// Filter the assertion's sentence, not the entire email: a help footer may say
// "Если вы не регистрировались..." after a perfectly valid account confirmation.
export function unconditionalText(body: string) {
  return body.split(/(?<=[.!?;])\s+|\n\s*\n/)
    .filter(sentence => !/(?:^|[\s,])(?:если|когда|после того как|как только)\s+/.test(sentence))
    .join('\n')
}
export function hasPersonalResults(body: string) {
  return /(?:^|\n)\s*(?:ваши\s+результаты|результаты\s+вашей\s+работы)\s+(?:уже\s+)?(?:опубликованы|доступны)(?=[\s.!,:;]|$)/.test(unconditionalText(body))
}
