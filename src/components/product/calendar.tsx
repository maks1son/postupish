import { useRef, useState, type CSSProperties } from 'react'
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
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
const dateHeading = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' })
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
      id: item.id, source: item.source, sourceKind: item.sourceKind, mark: item.mark, title: item.title, stage: stage.title, dateLabel: stage.dateLabel, kind: stage.kind,
      start: parseDate(first), end: parseDate(last),
      deadline: Boolean(stage.end && stage.kind !== 'results'),
      hasStart: Boolean(stage.start),
      hasEnd: Boolean(stage.end),
    }]
  })
}).sort((a, b) => a.start - b.start || b.end - a.end)

const ranges = [{ count: 1, label: '1 месяц' }, { count: 3, label: '3 месяца' }, { count: 12, label: 'Год' }]
const colors = ['#2854a5', '#166653', '#86580c', '#844079', '#98412e', '#375c75', '#535b20']
const identities: Record<string, { code: string; ink: string }> = {
  hse: { code: 'ВП', ink: colors[0] },
  'hse-code': { code: 'ВП·код', ink: colors[0] },
  spbu: { code: 'СПбГУ', ink: colors[1] },
  lomonosov: { code: 'ЛМ', ink: colors[2] },
}
const shortStage: Record<Stage['kind'], string> = {
  registration: 'старт', round: 'тур', final: 'финал', results: 'итоги',
}

function identity(event: (typeof events)[number]) {
  const hash = Array.from(event.id).reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0)
  return identities[event.id] ?? { code: event.mark, ink: colors[hash % colors.length] }
}

function offsetMonth(value: number, offset: number) {
  const date = new Date(value)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)
}

function monthLabel(value: number) {
  return monthFormat.format(value).replace(/ г\.$/, '')
}

type CalendarEvent = (typeof events)[number]

function shortDuration(event: CalendarEvent) {
  if (!event.hasStart || (event.kind !== 'round' && event.kind !== 'final')) return 0
  const duration = (event.end - event.start) / day + 1
  return duration >= 1 && duration <= 3 ? duration : 0
}

function eventPriority(event: CalendarEvent, date: number) {
  if (event.deadline && date === event.end) return 0
  const duration = shortDuration(event)
  if (duration === 1) return 0
  if (duration > 1) return 1
  if (date === event.start) return 2
  return 3
}

function stageLabel(event: CalendarEvent, date: number) {
  if (shortDuration(event) === 1) return event.kind === 'final' ? 'Финал только в этот день' : 'Тур только в этот день'
  if (event.deadline && date === event.end) {
    if (event.kind === 'registration') return 'Последний день регистрации'
    return 'Последний день этапа'
  }
  if (event.kind === 'registration' && date === event.start && event.hasStart) return 'Начало регистрации'
  if (event.hasStart && event.hasEnd && date > event.start && date < event.end && (event.kind === 'round' || event.kind === 'final')) {
    const position = (date - event.start) / day + 1
    return `День ${position} из ${(event.end - event.start) / day + 1} · ${event.kind === 'final' ? 'финал' : 'тур'}`
  }
  return labels[event.kind]
}

export default function Calendar({ trackedIds, onOpen }: { trackedIds: string[]; onOpen: (id: string) => void }) {
  const today = calendarDay(new Date())
  const [month, setMonth] = useState(() => offsetMonth(today, 0))
  const [range, setRange] = useState(1)
  const [selectedDay, setSelectedDay] = useState(today)
  const [trackedOnly, setTrackedOnly] = useState(false)
  const [query, setQuery] = useState('')
  const agendaHeading = useRef<HTMLHeadingElement>(null)

  function openDay(value: number) {
    setSelectedDay(value)
    if (range !== 1 || window.matchMedia('(max-width: 960px)').matches) {
      requestAnimationFrame(() => agendaHeading.current?.focus())
    }
  }
  const end = offsetMonth(month, range)
  const activeDay = selectedDay >= month && selectedDay < end ? selectedDay : month
  const visible = events.filter(event => event.end >= month && event.start < end &&
    (!trackedOnly || trackedIds.includes(event.id)) &&
    `${event.title} ${event.stage}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')))
  const agenda = visible.filter(event => event.start <= activeDay && event.end >= activeDay)
    .sort((a, b) => eventPriority(a, activeDay) - eventPriority(b, activeDay))
  const markers = new Map<number, typeof events>()
  for (const event of visible) {
    const duration = shortDuration(event)
    const dates = duration
      ? Array.from({ length: duration }, (_, offset) => event.start + offset * day)
      : event.deadline && event.end !== event.start ? [event.start, event.end] : [event.start]
    for (const date of dates) {
      if (date >= month && date < end) markers.set(date, [...(markers.get(date) ?? []), event])
    }
  }
  const limit = range > 2 ? 1 : 2

  return (
    <section className="season-cal-page">
      <header className="season-cal-heading">
        <div><h1>Календарь</h1><p>Регистрация, туры и результаты олимпиад</p></div>
        <div className="season-cal-filter" role="group" aria-label="Период календаря">
          {ranges.map(({ count, label }) => <button key={count} aria-pressed={range === count} onClick={() => setRange(count)}>{label}</button>)}
        </div>
      </header>
      <div className="season-cal-toolbar">
        <div className="season-cal-controls">
          <button aria-label="Предыдущий период" onClick={() => setMonth(offsetMonth(month, -range))}><ChevronLeft size={18} /></button>
          <label className="season-cal-month-picker">
            <strong aria-live="polite">{monthLabel(month)}{range > 1 && ' — ' + monthLabel(offsetMonth(end, -1))}</strong>
            <ChevronDown size={17} aria-hidden="true" />
            <input type="month" aria-label="Начальный месяц" value={new Date(month).toISOString().slice(0, 7)}
              onChange={event => { const value = parseDate(event.target.value + '-01'); if (Number.isFinite(value)) setMonth(value) }} />
          </label>
          <button aria-label="Следующий период" onClick={() => setMonth(offsetMonth(month, range))}><ChevronRight size={18} /></button>
        </div>

      </div>
      <div className="season-cal-layout" data-range={range}>
        <div className="season-cal-months">
          {Array.from({ length: range }, (_, offset) => {
            const start = offsetMonth(month, offset)
            const next = offsetMonth(start, 1)
            const padding = (new Date(start).getUTCDay() + 6) % 7
            const days = (next - start) / day
            const cells = Math.ceil((padding + days) / 7) * 7
            return (
              <section className="season-cal-month" key={start} aria-label={monthLabel(start)}>
                <h2>{monthLabel(start)}</h2>
                <div className="season-cal-weekdays" aria-hidden="true">{weekdays.map(name => <span key={name}>{name}</span>)}</div>
                <div className="season-cal-grid">
                  {Array.from({ length: cells }, (_, i) => {
                    const number = i - padding + 1
                    const value = start + (number - 1) * day
                    if (number < 1 || number > days) return <span key={i} className="season-cal-cell season-cal-outside" aria-hidden="true"><time>{new Date(value).getUTCDate()}</time></span>
                    const entries = (markers.get(value) ?? []).sort((a, b) => eventPriority(a, value) - eventPriority(b, value))
                    return (
                      <button key={i} className="season-cal-cell" aria-current={value === today ? 'date' : undefined}
                        aria-pressed={value === activeDay} aria-controls="calendar-day"
                        aria-label={fullDate.format(value) + entries.map(event => ', ' + event.title + ': ' + stageLabel(event, value)).join('')}
                        onClick={() => openDay(value)}>
                        <time dateTime={new Date(value).toISOString().slice(0, 10)}>{number}</time>
                        {entries.slice(0, limit).map(event => {
                          const { code, ink } = identity(event)
                          const deadline = event.deadline && event.end === value
                          const duration = shortDuration(event)
                          return <span key={event.key} className="season-cal-chip" data-deadline={deadline} data-short={duration > 0} style={{ '--season-cal-ink': ink } as CSSProperties}>
                            <b>{code}</b>{duration > 0 ? <span className="season-cal-duration">{duration} д</span> : <span className="season-cal-chip-stage">{deadline ? ' · до ' + shortDate.format(value) : ' · ' + shortStage[event.kind]}</span>}
                          </span>
                        })}
                        {entries.length > limit && <span className="season-cal-more">+{entries.length - limit}</span>}
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
        <section className="season-cal-agenda" id="calendar-day" aria-labelledby="calendar-day-heading">
          <h2 id="calendar-day-heading" ref={agendaHeading} tabIndex={-1} aria-live="polite">{dateHeading.format(activeDay)}</h2>
          {agenda.map((event, index) => {
            const priority = eventPriority(event, activeDay)
            const duration = shortDuration(event)
            const startsOngoing = priority === 3 && index > 0 && eventPriority(agenda[index - 1], activeDay) < 3
            const { code, ink } = identity(event)
            return (
              <article className="season-cal-event" key={event.key} data-urgent={priority === 0} style={{ '--season-cal-ink': ink } as CSSProperties}>
                {startsOngoing && <h3 className="season-cal-group-label">Продолжаются в этот день</h3>}
                <div className="season-cal-event-title">
                  <b className="season-cal-emblem" aria-hidden="true">{code}</b>
                  <div><h3>{event.title}</h3><p>{event.stage}</p></div>
                </div>
                <span className="season-cal-event-stage">
                  {stageLabel(event, activeDay)}
                  {duration > 0 && <b className="season-cal-duration">{duration === 1 ? '1 день' : `${duration} дня`}</b>}
                </span>
                <p>{event.dateLabel || (shortDate.format(event.start) + (event.end !== event.start ? ' — ' + shortDate.format(event.end) : ''))}</p>
                <div className="season-cal-event-links">
                  <button onClick={() => onOpen(event.id)}>Подробнее</button>
                  <a href={event.source} target="_blank" rel="noreferrer">{event.sourceKind === 'directory' ? 'Карточка олимпиады' : 'Сайт организатора'} <ArrowUpRight size={15} /></a>
                </div>
              </article>
            )
          })}
          {!agenda.length && <p className="season-cal-empty">На этот день нет событий по выбранным фильтрам.</p>}
        </section>
      </div>
      <details className="season-cal-options">
        <summary>Фильтры календаря</summary>
        <div className="season-cal-toolbar">
          <button className="season-cal-today" onClick={() => { setMonth(offsetMonth(today, 0)); setSelectedDay(today) }}>Сегодня</button>
        <div className="season-cal-filter" role="group" aria-label="События">
          <button aria-pressed={!trackedOnly} onClick={() => setTrackedOnly(false)}>Все события</button>
          <button aria-pressed={trackedOnly} onClick={() => setTrackedOnly(true)}>Отслеживаю</button>
        </div>
        <input className="season-cal-search" aria-label="Поиск событий календаря" placeholder="Олимпиада или этап" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
      </details>
    </section>
  )
}
