import type { Opportunity } from './opportunities-data.ts'
import { calendarDay, schedules, type Stage } from './season-data.ts'

const day = 86400000
const dateValue = (value: string) => Date.parse(`${value}T00:00:00Z`)
const format = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
export function stageHasEnded(stage: Stage, now = new Date()) {
  if (stage.closesAt) return now.getTime() >= Date.parse(stage.closesAt)
  const last = stage.end || stage.start
  return last ? dateValue(last) < calendarDay(now) : false
}
export function nextScheduledStage(id: string, now = new Date(), includeRegistration = false) {
  return (schedules[id] || []).filter(stage => (includeRegistration || stage.kind !== 'registration') && (stage.start || stage.end) && !stageHasEnded(stage, now))
    .sort((a, b) => (a.start || a.end || '').localeCompare(b.start || b.end || ''))[0]
}
export function opportunityTiming(item: Opportunity, now = new Date()) {
  const today = calendarDay(now)
  const stages = (schedules[item.id] || []).filter(stage => stage.start || stage.end)
  const upcoming = stages.filter(stage => !stageHasEnded(stage, now)).map(stage => {
    const running = !!stage.start && dateValue(stage.start) < today
    const date = running ? stage.end || stage.start! : stage.start || stage.end!
    return { stage, date, running }
  }).sort((a, b) => a.date.localeCompare(b.date))[0]
  if (upcoming) {
    const { stage, date, running } = upcoming
    return {
      rank: 0, value: dateValue(date), date,
      label: stage.kind === 'registration' ? stage.dateLabel : `${running ? 'до ' : ''}${format.format(dateValue(date))}`,
      status: /предварительно/.test(stage.title) ? 'Предварительная дата' : stage.kind === 'registration' ? 'Регистрация' : running ? 'Этап идёт' : stage.title,
    }
  }
  if (stages.length || (item.date && dateValue(item.date) < today)) {
    return { rank: 2, value: -(dateValue(item.date || stages[stages.length - 1].end || stages[stages.length - 1].start!) + day), date: undefined, label: 'Ждём новые даты', status: 'Известные даты прошли' }
  }
  return { rank: item.date ? 0 : 1, value: item.date ? dateValue(item.date) : 0, date: item.date, label: item.dateLabel, status: item.date ? 'По календарю' : 'Срок уточняется' }
}
export function compareUpcoming(a: Opportunity, b: Opportunity, now = new Date()) {
  const first = opportunityTiming(a, now), second = opportunityTiming(b, now)
  return first.rank - second.rank || first.value - second.value || a.title.localeCompare(b.title, 'ru')
}
