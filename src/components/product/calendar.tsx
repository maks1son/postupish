import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { calendarDay, registrationWindows, schedules, type Stage } from './season-data'
import '@/styles/calendar.css'

const day = 86400000
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const labels: Record<Stage['kind'], string> = {
  registration: 'Регистрация', round: 'Отбор и туры', final: 'Финалы', results: 'Результаты',
}
const parseDate = (date: string) => Date.parse(date + 'T00:00:00Z')
const monthFormat = new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('ru', { dateStyle: 'full', timeZone: 'UTC' })
const events = opportunities.flatMap(item => {
  const stages = schedules[item.id] ?? []
  const extra = registrationWindows.filter(window => window.id === item.id && !stages.some(stage =>
    stage.kind === 'registration' && stage.start === window.start && stage.end === window.end
  )).map(window => ({ ...window, id: 'window', title: window.label, kind: 'registration' as const, dateLabel: '' }))
  return [...stages, ...extra].flatMap(stage => {
    const first = stage.start ?? stage.end
    const last = stage.end ?? stage.start
    if (!first || !last) return []
    return [{
      key: item.id + ':' + stage.id,
      id: item.id, title: item.title, stage: stage.title, kind: stage.kind,
      start: parseDate(first), end: parseDate(last),
      deadline: Boolean(stage.end && stage.kind !== 'results'),
    }]
  })
}).sort((a, b) => a.start - b.start || b.end - a.end)

const periodColors = ['#176c65', '#954221', '#375ba6', '#98345c', '#686016', '#2e6b32']
const eventColor = (key: string) => periodColors[events.findIndex(event => event.key === key) % periodColors.length]

export default function Calendar({ trackedIds, onOpen }: { trackedIds: string[]; onOpen: (id: string) => void }) {
  const today = calendarDay(new Date())
  const current = new Date(today)
  const [month, setMonth] = useState(() => Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1))
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [previewEvent, setPreviewEvent] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null)
  const [trackedOnly, setTrackedOnly] = useState(false)
  const date = new Date(month)
  const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  const firstWeek = month - ((date.getUTCDay() + 6) % 7) * day
  const weeks = Math.ceil((nextMonth - firstWeek) / (7 * day))
  const visible = events.filter(event => event.end >= month && event.start < nextMonth && (!trackedOnly || trackedIds.includes(event.id)))
  const activeDay = selectedDay !== null && selectedDay >= month && selectedDay < nextMonth ? selectedDay : null
  const agenda = activeDay === null ? visible : visible.filter(event => event.start <= activeDay && event.end >= activeDay)
  const highlighted = agenda.find(event => event.key === selectedEvent)
  const focusedPeriod = agenda.find(event => event.key === previewEvent) ?? highlighted
  const agendaTitle = activeDay === null ? 'События месяца' : fullDate.format(activeDay)
  const moveMonth = (step: number) => { setSelectedDay(null); setMonth(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1)) }
  return (
    <section className="cal-page">
      <header className="cal-heading">
        <div><h1>Календарь</h1><p>Регистрация, туры, дедлайны и результаты</p></div>
        <div className="cal-filter" role="group" aria-label="События">
          <button aria-pressed={!trackedOnly} onClick={() => setTrackedOnly(false)}>Все события</button>
          <button aria-pressed={trackedOnly} onClick={() => setTrackedOnly(true)}>Отслеживаю</button>
        </div>
      </header>
      <div className="cal-sheet">
        <div className="cal-toolbar">
          <h2 aria-live="polite">{monthFormat.format(month).replace(/ г\.$/, '')}</h2>
          <div className="cal-controls">
            <button onClick={() => setMonth(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1))}>Сегодня</button>
            <button aria-label="Предыдущий месяц" onClick={() => moveMonth(-1)}><ChevronLeft size={19} /></button>
            <button aria-label="Следующий месяц" onClick={() => moveMonth(1)}><ChevronRight size={19} /></button>
          </div>
        </div>
        <div className="cal-scroll" tabIndex={0} aria-label="Сетка календаря">
          <div className="cal-grid">
            <div className="cal-weekdays">{weekdays.map(name => <span key={name}>{name}</span>)}</div>
            {Array.from({ length: weeks }, (_, index) => {
              const start = firstWeek + index * 7 * day
              return (
                <div className="cal-week" key={start}>
                  {weekdays.map((name, column) => {
                    const value = start + column * day
                    const number = new Date(value).getUTCDate()
                    if (value < month || value >= nextMonth) {
                      return <div key={name} className="cal-cell" data-outside="true"><time>{number}</time></div>
                    }
                    const dayEvents = visible.filter(event => event.start <= value && event.end >= value)
                    const hasDeadline = dayEvents.some(event => event.deadline && event.end === value)
                    const deadline = dayEvents.find(event => event.deadline && event.end === value)
                    const inPeriod = focusedPeriod && focusedPeriod.start <= value && focusedPeriod.end >= value
                    const color = inPeriod ? eventColor(focusedPeriod.key) : dayEvents.length ? eventColor((deadline ?? dayEvents[0]).key) : undefined
                    return (
                      <button key={name} className="cal-cell" data-today={value === today}
                        data-deadline={hasDeadline} data-period={Boolean(inPeriod)}
                        style={{ '--tag-color': color } as CSSProperties}
                        aria-pressed={activeDay === value}
                        aria-label={fullDate.format(value) + (hasDeadline ? ', есть дедлайн' : dayEvents.length ? ', есть события' : '')}
                        onClick={() => { setSelectedEvent(null); setSelectedDay(activeDay === value ? null : value) }}>
                        <time aria-current={value === today ? 'date' : undefined}>{number}</time>
                        {dayEvents.length > 1 && <span className="cal-overlap" aria-hidden="true">+{dayEvents.length - 1}</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
        <div className="cal-legend">
          <span><b className="cal-deadline-example" aria-hidden="true">24</b>Дедлайн</span>
          <span>Выбери событие ниже, чтобы увидеть весь период</span>
        </div>
      </div>
      <section className="cal-agenda" aria-label={agendaTitle}>
        <div className="cal-agenda-heading">
          <h2 aria-live="polite">{agendaTitle}</h2>
          {activeDay !== null && <button className="cal-clear-day" onClick={() => setSelectedDay(null)}>Весь месяц</button>}
        </div>
        {agenda.map(event => (
          <div className="cal-agenda-row" key={event.key} style={{ '--tag-color': eventColor(event.key) } as CSSProperties}>
            <button className="cal-agenda-event" aria-pressed={highlighted?.key === event.key}
              onPointerEnter={eventPointer => { if (eventPointer.pointerType === 'mouse') setPreviewEvent(event.key) }}
              onPointerLeave={() => setPreviewEvent(null)}
              onClick={() => { setPreviewEvent(null); setSelectedEvent(highlighted?.key === event.key ? null : event.key) }}>
              <small>{event.stage || labels[event.kind]}</small>
              <strong>{event.title}</strong>
              <span>{shortDate.format(event.start)}{event.end !== event.start && ' — ' + shortDate.format(event.end)}</span>
            </button>
            <button className="cal-open-event" aria-label={'Открыть ' + event.title} onClick={() => onOpen(event.id)}><ArrowUpRight size={17} /></button>
          </div>
        ))}
        {!agenda.length && <p className="cal-empty">На выбранные даты событий нет.</p>}
      </section>
    </section>
  )
}
