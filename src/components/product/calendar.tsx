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
      id: item.id, mark: item.mark, title: item.title, stage: stage.title, dateLabel: stage.dateLabel, kind: stage.kind,
      start: parseDate(first), end: parseDate(last),
      deadline: Boolean(stage.end && stage.kind !== 'results'),
    }]
  })
}).sort((a, b) => a.start - b.start || b.end - a.end)

const periodColors = ['#176c65', '#954221', '#375ba6', '#98345c', '#686016', '#2e6b32']
const eventColor = (key: string) => periodColors[Array.from(key.split(':')[0]).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % periodColors.length]

export default function Calendar({ trackedIds, onOpen }: { trackedIds: string[]; onOpen: (id: string) => void }) {
  const today = calendarDay(new Date())
  const current = new Date(today)
  const [month, setMonth] = useState(() => Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1))
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [previewEvent, setPreviewEvent] = useState<string | null>(null)
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null)
  const [trackedOnly, setTrackedOnly] = useState(() => trackedIds.length > 0)
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const date = new Date(month)
  const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  const firstWeek = month - ((date.getUTCDay() + 6) % 7) * day
  const weeks = Math.ceil((nextMonth - firstWeek) / (7 * day))
  const visible = events.filter(event => event.end >= month && event.start < nextMonth && (!trackedOnly || trackedIds.includes(event.id)) && `${event.title} ${event.stage}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')))
  const activeDay = selectedDay !== null && selectedDay >= month && selectedDay < nextMonth ? selectedDay : null
  const agenda = activeDay === null ? visible : visible.filter(event => event.start <= activeDay && event.end >= activeDay)
  const highlighted = agenda.find(event => event.key === selectedEvent)
  const focusedPeriod = agenda.find(event => event.key === previewEvent) ?? highlighted
  const agendaTitle = activeDay === null ? 'События месяца' : fullDate.format(activeDay)
  const moveMonth = (step: number) => { setSelectedDay(null); setShowAll(false); setMonth(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1)) }
  return (
    <section className="cal-page">
      <header className="cal-heading">
        <div><h1>Календарь</h1><p>Регистрация, туры, дедлайны и результаты</p></div>
        <div className="cal-filter" role="group" aria-label="События">
          <button aria-pressed={!trackedOnly} onClick={() => { setTrackedOnly(false); setShowAll(false) }}>Все события</button>
          <button aria-pressed={trackedOnly} onClick={() => { setTrackedOnly(true); setShowAll(false) }}>Отслеживаю</button>
        </div>
      </header>
      <div className="cal-sheet">
        <div className="cal-toolbar">
          <h2 aria-live="polite">{monthFormat.format(month).replace(/ г\.$/, '')}</h2>
          <div className="cal-controls">
            <button onClick={() => { setMonth(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1)); setSelectedDay(today); setShowAll(false) }}>Сегодня</button>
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
                    return (
                      <button key={name} className="cal-cell" data-today={value === today}
                        data-deadline={hasDeadline}
                        style={focusedPeriod && dayEvents.includes(focusedPeriod)
                          ? { '--period-ink': eventColor(focusedPeriod.key) } as CSSProperties
                          : undefined}
                        aria-pressed={activeDay === value}
                        data-period={!!focusedPeriod && dayEvents.includes(focusedPeriod)}
                        aria-label={fullDate.format(value) + (hasDeadline ? ', есть дедлайн' : dayEvents.length ? ', есть события' : '')}
                        onClick={() => { setSelectedEvent(null); setShowAll(false); setSelectedDay(activeDay === value ? null : value) }}>
                        <time aria-current={value === today ? 'date' : undefined}>{number}</time>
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
          <span>Выбери событие ниже, чтобы увидеть его период</span>
        </div>
      </div>
      <section className="cal-agenda" aria-label={agendaTitle}>
        <div className="cal-agenda-heading">
          <h2 aria-live="polite">{agendaTitle} <span className="cal-count">{agenda.length || ''}</span></h2>
          {activeDay !== null && <button className="cal-clear-day" onClick={() => setSelectedDay(null)}>Весь месяц</button>}
        </div>
        <input className="cal-search" aria-label="Поиск событий календаря" placeholder="Найти олимпиаду или этап" value={query} onChange={event => { setQuery(event.target.value); setShowAll(false) }} />
        {(showAll ? agenda : agenda.slice(0, 8)).map(event => (
          <div className="cal-agenda-row" key={event.key} style={{ '--tag-color': eventColor(event.key) } as CSSProperties}>
            <button className="cal-agenda-event" aria-pressed={highlighted?.key === event.key}
              onPointerEnter={eventPointer => { if (eventPointer.pointerType === 'mouse') setPreviewEvent(event.key) }}
              onPointerLeave={() => setPreviewEvent(null)}
              onFocus={() => setPreviewEvent(event.key)} onBlur={() => setPreviewEvent(null)}
              onClick={() => { setPreviewEvent(null); setSelectedEvent(highlighted?.key === event.key ? null : event.key) }}>
              <small><b className="cal-period-key">{event.mark}</b> {event.stage || labels[event.kind]}</small>
              <strong>{event.title}</strong>
              <span>{event.dateLabel || (shortDate.format(event.start) + (event.end !== event.start ? ' — ' + shortDate.format(event.end) : ''))}</span>
            </button>
            <button className="cal-open-event" aria-label={'Открыть ' + event.title} onClick={() => onOpen(event.id)}><ArrowUpRight size={17} /></button>
          </div>
        ))}
        {agenda.length > 8 && <button className="cal-more" onClick={() => setShowAll(!showAll)}>{showAll ? 'Свернуть список' : `Ещё ${agenda.length - 8} событий`}</button>}
        {!agenda.length && <p className="cal-empty">На выбранные даты событий нет.</p>}
      </section>
    </section>
  )
}
