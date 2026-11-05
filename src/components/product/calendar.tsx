import { useState } from 'react'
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

export default function Calendar({ trackedIds, onOpen }: { trackedIds: string[]; onOpen: (id: string) => void }) {
  const today = calendarDay(new Date())
  const current = new Date(today)
  const [month, setMonth] = useState(() => Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1))
  const [trackedOnly, setTrackedOnly] = useState(false)
  const date = new Date(month)
  const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  const firstWeek = month - ((date.getUTCDay() + 6) % 7) * day
  const weeks = Math.ceil((nextMonth - firstWeek) / (7 * day))
  const visible = events.filter(event => event.end >= month && event.start < nextMonth && (!trackedOnly || trackedIds.includes(event.id)))
  const moveMonth = (step: number) => setMonth(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1))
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
              const end = start + 6 * day
              const laneEnds: number[] = []
              const weekEvents = visible.filter(event => event.start <= end && event.end >= start).map(event => {
                const from = Math.max(event.start, start)
                const free = laneEnds.findIndex(last => last < from)
                const lane = free < 0 ? laneEnds.length : free
                laneEnds[lane] = event.end
                return { ...event, lane }
              })
              return (
                <div className="cal-week" key={start}>
                  {weekdays.map((name, column) => {
                    const value = start + column * day
                    const outside = value < month || value >= nextMonth
                    return (
                      <div key={name} className="cal-cell" data-outside={outside} data-today={value === today}>
                        <time aria-label={fullDate.format(value)} aria-current={value === today ? 'date' : undefined}>{new Date(value).getUTCDate()}</time>
                        {!outside && weekEvents.filter(event => event.start <= value && event.end >= value).map(event => {
                          const starts = value === event.start && event.start !== event.end
                          const closes = event.deadline && value === event.end
                          const showLabel = starts || closes || event.start === event.end
                          const marker = closes ? 'Дедлайн' : starts ? 'Начало' : ''
                          const description = [fullDate.format(value), event.title, event.stage, marker].filter(Boolean).join(' · ')
                          return (
                            <button key={event.key} className={'cal-event cal-' + event.kind}
                              style={{ gridRow: event.lane + 2 }}
                              data-start={starts} data-deadline={closes} data-quiet={!showLabel}
                              title={description} aria-label={description} onClick={() => onOpen(event.id)}>
                              {showLabel && <span>{event.id === 'spbu' ? 'СПбГУ' : event.title}</span>}
                              {marker && <i className={closes ? 'cal-deadline' : 'cal-start'} aria-hidden="true" />}
                            </button>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
        <div className="cal-legend">
          {Object.entries(labels).map(([kind, label]) => <span key={kind} className={'cal-' + kind}><i />{label}</span>)}
          <span><i className="cal-start" />Начало периода</span>
          <span><i className="cal-deadline" />Дедлайн</span>
        </div>
      </div>
      {visible.length ? <section className="cal-agenda" aria-label="События месяца">
        <h2>События месяца</h2>
        {visible.map(event => <button key={event.key} onClick={() => onOpen(event.id)}>
          <span className={'cal-agenda-dot cal-' + event.kind} />
          <span><strong>{event.title}</strong><small>{event.stage}{event.deadline ? ' · дедлайн ' + new Date(event.end).toLocaleDateString('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : ' · ' + new Date(event.start).toLocaleDateString('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' })}</small></span>
          <ArrowUpRight size={17} />
        </button>)}
      </section> : <p className="cal-empty">{trackedOnly ? 'В этом месяце нет дат по отслеживаемым событиям.' : 'На этот месяц пока нет подтверждённых дат в каталоге.'}</p>}
    </section>
  )
}
