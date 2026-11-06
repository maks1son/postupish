import { newOlympiadSchedules, newRegistrationWindows } from './olympiad-catalog.ts'

import { opportunities } from './opportunities-data.ts'
import type { TrackingEvidence } from './tracking-providers'

export type Stage = { id: string; title: string; start?: string; end?: string; closesAt?: string; dateLabel: string; kind: 'registration' | 'round' | 'results' | 'final' }
export type StageState = 'active' | 'done'
export type ParticipationStatus = 'planned' | 'registered' | 'active' | 'waiting' | 'finished'
export type Participation = { id: string; status: ParticipationStatus; stages: Record<string, StageState>; syncEvidence?: TrackingEvidence; applicationPhase?: 'documents' | 'registration' | 'waiting-round' | 'round' | 'waiting-results' | 'results' | 'finished' }
export const participationLabels: Record<ParticipationStatus, string> = { planned: 'Планирую', registered: 'Заявка подана', active: 'Участвую', waiting: 'Жду результат', finished: 'Завершено' }
export const schedules: Record<string, Stage[]> = {
  ...newOlympiadSchedules,
  hse: [
    { id: 'registration', title: 'Регистрация', end: '2026-09-22', dateLabel: 'До 22 сентября', kind: 'registration' },
    { id: 'round-one', title: 'Первый тур', start: '2026-09-25', end: '2026-10-11', dateLabel: '25 сент. — 11 окт.', kind: 'round' },
    { id: 'round-two', title: 'Второй тур', start: '2026-11-13', end: '2026-11-22', dateLabel: '13–22 ноября', kind: 'round' },
    { id: 'final', title: 'Финал', start: '2027-02-05', end: '2027-02-15', dateLabel: '5–15 февраля 2027', kind: 'final' },
  ],
  'hse-code': [{ id: 'registration', title: 'Регистрация', end: '2026-11-02', dateLabel: 'До 2 ноября', kind: 'registration' }],
  spbu: [
    { id: 'registration', title: 'Регистрация', start: '2026-10-10', end: '2026-12-01', dateLabel: 'До 1 декабря', kind: 'registration' },
    { id: 'qualifying', title: 'Отборочный этап', start: '2026-10-20', end: '2026-12-01', dateLabel: '20 окт. — 1 дек.', kind: 'round' },
    { id: 'results', title: 'Результаты отбора', start: '2026-12-25', dateLabel: '25 декабря', kind: 'results' },
    { id: 'final', title: 'Финал', end: '2027-03-09', dateLabel: 'Январь — 9 марта 2027', kind: 'final' },
  ],
  lomonosov: [
    { id: 'registration', title: 'Регистрация', dateLabel: 'По направлению', kind: 'registration' },
    { id: 'qualifying', title: 'Отборочный этап', dateLabel: 'Октябрь — декабрь', kind: 'round' },
    { id: 'final', title: 'Финал', dateLabel: 'Февраль — апрель 2027', kind: 'final' },
  ],
}
export type RegistrationWindow = { id: string; start?: string; end: string; closesAt?: string; label: string }
export const registrationWindows: RegistrationWindow[] = [
  ...newRegistrationWindows,
  { id: 'hse-code', end: '2026-11-02', label: 'Промышленное программирование' },
  { id: 'spbu', start: '2026-10-10', end: '2026-12-01', label: 'Регистрация на отборочный этап' },
  { id: 'constellation', end: '2026-11-25', label: 'Заявка с видеозаписью' },
  { id: 'talent', end: '2027-04-15', label: 'Загрузка достижений' },
]
// Date-only arithmetic: no invented hour or organizer timezone.
export function calendarDay(date: Date) { return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) }
export function daysUntil(date: string, now = new Date()) { return Math.round((Date.parse(`${date}T00:00:00Z`) - calendarDay(now)) / 86400000) }
export function dayWord(value: number) { const n = Math.abs(value) % 100; return n >= 11 && n <= 14 ? 'дней' : n % 10 === 1 ? 'день' : n % 10 >= 2 && n % 10 <= 4 ? 'дня' : 'дней' }
export function openRegistrations(now: Date) {
  return registrationWindows.filter(w => (w.closesAt ? now.getTime() < Date.parse(w.closesAt) : daysUntil(w.end, now) >= 0) && (!w.start || daysUntil(w.start, now) <= 0)).sort((a, b) => a.end.localeCompare(b.end))
}
export function nextCalendarEvents(ids: string[], now: Date, completed: Record<string, string[]> = {}) {
  const all = Object.entries(schedules).flatMap(([id, stages]) => stages.flatMap(stage => {
    if (stage.kind === 'registration' || completed[id]?.includes(stage.id)) return []
    if (stage.closesAt && Date.parse(stage.closesAt) <= now.getTime()) return []
    const date = stage.start && daysUntil(stage.start, now) >= 0 ? stage.start : stage.end && daysUntil(stage.end, now) >= 0 ? stage.end : undefined
    if (!date) return []
    return [{ id, stage, date, closing: date === stage.end && date !== stage.start }]
  })).sort((a, b) => a.date.localeCompare(b.date))
  const personal = all.filter(event => ids.includes(event.id))
  return personal.length ? personal.filter((event, index) => personal.findIndex(candidate => candidate.id === event.id) === index) : all.slice(0, 1)
}
export function nextCalendarEvent(ids: string[], now: Date, completed: Record<string, string[]> = {}) {
  return nextCalendarEvents(ids, now, completed)[0]
}
export function readParticipation(): Participation[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('postupish.participation.v1') || '[]')
    if (!Array.isArray(value)) return []
    return value.filter((p): p is Participation => p && typeof p.id === 'string' && opportunities.some(o => o.id === p.id && o.category === 'Олимпиады') && typeof p.status === 'string' && Object.hasOwn(participationLabels, p.status) && p.stages && typeof p.stages === 'object' && !Array.isArray(p.stages)).filter((p, index, entries) => entries.findIndex(candidate => candidate.id === p.id) === index).map(p => ({ ...p, stages: Object.fromEntries(Object.entries(p.stages).filter(([stage, state]) => schedules[p.id]?.some(s => s.id === stage) && (state === 'active' || state === 'done'))) }))
  } catch { return [] }
}
