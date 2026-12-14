import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { calendarDay, type Participation, type Stage } from './season-data'
import { applicationState, seasonTiming, stageHandled } from './season-status'
import { eligibility, eligibilityById } from './season-eligibility'
import type { SeasonAudience } from './season-audience'
import '@/styles/one-deadlines.css'
import { getEntryPhase } from './application-phase'
import { verifiedTracking } from './tracking-state'
import { shiftedCutoff, useMinuteClock } from './desk-clock'
import { LiveObject } from './orbit/live-object'

const day = 86400000
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const kinds = [
  ['registration', 'Подача'], ['round', 'Туры'], ['final', 'Финалы'], ['results', 'Итоги'],
] as const
const ranges = [{ count: 1, label: '1 месяц' }, { count: 3, label: '3 месяца' }, { count: 12, label: 'Год' }]
const parseDate = (date: string) => Date.parse(date + 'T00:00:00Z')
const isoDate = (value: number) => new Date(value).toISOString().slice(0, 10)
const monthFormat = new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('ru', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dateHeading = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('ru', { dateStyle: 'full', timeZone: 'UTC' })
const events = opportunities.flatMap(item => {
  // Use exactly the same stages and registration windows as the season cards.
  return seasonTiming(item.id).stages.flatMap(stage => {
    const first = stage.start ?? stage.end
    const last = stage.end ?? stage.start
    if (!first || !last) return []
    return [{
      key: item.id + ':' + stage.id,
      id: item.id, source: item.source, sourceKind: item.sourceKind, title: item.title, stage, kind: stage.kind,
      start: parseDate(first), end: parseDate(last),
      deadline: Boolean(stage.end && stage.kind !== 'results'),
      shift: stage.end && stage.kind !== 'results' ? shiftedCutoff(parseDate(stage.end), stage.closesAt) : undefined,
      search: [item.title, item.organizer, stage.title, ...item.tags].join(' ').toLocaleLowerCase('ru'),
    }]
  })
}).sort((a, b) => a.start - b.start || b.end - a.end)

type CalendarEvent = (typeof events)[number]
type CalendarProps = {
  grade?: string
  audience?: SeasonAudience
  onBack?: () => void
  backLabel?: string
  trackedIds: string[]
  participation?: Participation[]
  onOpen: (id: string) => void
  initialDate?: string
  initialOpportunityId?: string
  initialTracked?: boolean
}

function offsetMonth(value: number, offset: number) {
  const date = new Date(value)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)
}

function moveWithinMonth(value: number, month: number) {
  const sameDate = month + (new Date(value).getUTCDate() - 1) * day
  return Math.min(sameDate, offsetMonth(month, 1) - day)
}

function monthLabel(value: number, short = false) {
  return (short ? shortMonth : monthFormat).format(value).replace(/ г\.$/, '')
}

function shortDuration(event: CalendarEvent) {
  if (!event.stage.start || (event.kind !== 'round' && event.kind !== 'final')) return 0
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
  if (shortDuration(event) === 1) return 'Только в этот день'
  if (event.deadline && date === event.end) return 'Последний день'
  if (date === event.start && event.stage.start && event.end > event.start) return 'Начало'
  if (shortDuration(event) > 1 && date > event.start && date < event.end) {
    return 'День ' + ((date - event.start) / day + 1) + ' из ' + shortDuration(event)
  }
  return ''
}

function eventStatus(event: CalendarEvent, entry: Participation | undefined, now: Date, today: number) {
  if (entry?.status === 'finished') {
    const phase = getEntryPhase(entry)
    if (phase.evidence?.phase === 'results') return phase.label + ' · ' + phase.origin
    return entry.applicationPhase === 'results' ? 'Итоги объявлены · твоя отметка' : 'Участие завершено · твоя отметка'
  }
  if (event.kind === 'registration') {
    const state = applicationState(entry)
    if (state === 'manual') return 'Заявка подана · твоя отметка'
    if (state === 'submitted') return 'Заявка подана · ждём подтверждения'
    if (state === 'confirmed') return 'Регистрация подтверждена'
  }
  if (entry && stageHandled(event.id, entry, event.stage)) {
    if (event.kind === 'round' && verifiedTracking(entry).evidence?.phase === 'round-submitted') return 'Работа отправлена'
    if (event.kind === 'round' && (entry.applicationPhase === 'round' || entry.submittedRound === event.stage.id)) return 'Работа сдана · твоя отметка'
    return 'Этап пройден · твоя отметка'
  }
  if (event.stage.closesAt ? now.getTime() >= Date.parse(event.stage.closesAt) : event.end < today) {
    return event.kind === 'registration' ? 'Приём заявок завершён' : 'Этап завершён'
  }
  return ''
}

const msk = new Intl.DateTimeFormat('ru', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit' })

// Give one common deadline the headline, without applying it to unrelated rounds.
function groupLimit(group: CalendarEvent[], date: number, labels: Map<string, string>) {
  const active = group.filter(e => !labels.get(e.key))
  if (!active.length || active.some(e => !e.deadline || e.end !== date)) return undefined
  const closesAt = active[0].stage.closesAt
  if (active.some(e => e.stage.closesAt !== closesAt)) return undefined
  return closesAt && Number.isFinite(Date.parse(closesAt))
    ? { text: 'до ' + msk.format(Date.parse(closesAt)) + ' МСК', closesAt, shift: active[0].shift }
    : { text: 'Последний день', closesAt: undefined }
}

function stageWindow(event: CalendarEvent, commonClose?: string) {
  const label = event.stage.dateLabel
  if (!label) return shortDate.format(event.start) + (event.end !== event.start ? ' — ' + shortDate.format(event.end) : '')
  if (commonClose && event.stage.closesAt === commonClose) {
    const hour = msk.format(Date.parse(commonClose)) + ' МСК'
    return label.replace(', до ' + hour, '').replace(', ' + hour, '')
  }
  return label
}

export default function Calendar({ grade, audience, onBack, backLabel, trackedIds, participation = [], onOpen, initialDate, initialOpportunityId, initialTracked = false }: CalendarProps) {
  const now = useMinuteClock()
  const today = calendarDay(now)
  const parsed = initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? parseDate(initialDate) : NaN
  const initialDay = Number.isFinite(parsed) && isoDate(parsed) === initialDate ? parsed : today
  const saved = history.state?.calendar
  const [month, setMonth] = useState<number>(() => offsetMonth(Number.isFinite(saved?.month) ? saved.month : initialDay, 0))
  const [range, setRange] = useState<number>(() => ranges.some(r => r.count === saved?.range) ? saved.range : 1)
  const [selectedDay, setSelectedDay] = useState<number>(() => Number.isFinite(saved?.selectedDay) ? saved.selectedDay : initialDay)
  const [query, setQuery] = useState<string>(() => typeof saved?.query === 'string' ? saved.query : '')
  const [kind, setKind] = useState<Stage['kind'] | ''>(() => kinds.some(([id]) => id === saved?.kind) ? saved.kind : '')
  const [searchOpen, setSearchOpen] = useState(!!query)
  const [linkedId, setLinkedId] = useState<string | undefined>(() => typeof saved?.linkedId === 'string' ? saved.linkedId : undefined)
  const search = useRef<HTMLInputElement>(null)
  const months = useRef<HTMLDivElement>(null)
  const agendaHeading = useRef<HTMLHeadingElement>(null)
  const panel = useRef<HTMLElement>(null)
  const startView = useRef({ hasState: !!saved, scroll: saved?.agendaScroll || 0 })
  const end = offsetMonth(month, range)
  const activeDay = selectedDay >= month && selectedDay < end ? selectedDay : month
  const chosenId = linkedId ?? (activeDay === initialDay ? initialOpportunityId : undefined)
  const entries = new Map(participation.map(entry => [entry.id, entry]))
  const tracked = new Set(trackedIds)
  const chosenTiming = chosenId ? seasonTiming(audience?.get(chosenId) ?? chosenId, entries.get(chosenId), now, grade) : undefined
  const chosenDate = isoDate(activeDay)
  const chosenKind = chosenTiming?.today?.date === chosenDate
    ? chosenTiming?.today?.kind : chosenTiming?.milestones.find(m => m.date === chosenDate)?.kind
  const normalized = query.trim().toLocaleLowerCase('ru')
  // Keep the public calendar complete. My dates must match Overview and Applications.
  const assessments = useMemo(() => new Map(events.map(event => {
    const scoped = audience?.get(event.id)
    return [event, scoped ? eligibility(scoped, grade, event.stage) : eligibilityById(event.id, grade, event.stage)] as const
  })), [audience, grade])
  const relevant = (event: CalendarEvent) => !grade || assessments.get(event)?.fits === true
  const [trackedOnly, setTrackedOnly] = useState<boolean>(() => {
    if (typeof saved?.trackedOnly === 'boolean') return saved.trackedOnly
    // A student's own deadline should open among their other dates. Never
    // hide the target of an exploratory visit or a possible exception.
    if (!initialOpportunityId || !history.state?.fromSection) return initialTracked
    return tracked.has(initialOpportunityId) && events.some(event =>
      event.id === initialOpportunityId && event.start <= initialDay && event.end >= initialDay && assessments.get(event)?.fits === true)
  })
  const requiresCheck = (event: CalendarEvent) =>
    !relevant(event) || (trackedOnly && !grade) || assessments.get(event)?.requiresAdmission
  const inSearch = (event: CalendarEvent) => (!kind || event.kind === kind) && event.search.includes(normalized)
  const filtered = events.filter(event => (!trackedOnly || (tracked.has(event.id) && relevant(event))) && inSearch(event))
  const visible = filtered.filter(event => event.end >= month && event.start < end)
  const statusOf = (event: CalendarEvent) => eventStatus(event, relevant(event) ? entries.get(event.id) : undefined, now, today)
  // A date can be public and important without being this student's task.
  // Never paint a conditional invite as a personal last chance.
  const labelsByEvent = new Map(visible.map(event => [event.key, statusOf(event) || (requiresCheck(event) ? 'verify' : '')]))

  // A local midnight must neither hide an open deadline nor move the official
  // date. Look beyond the current month; a cutoff can cross its boundary too.
  const bridges = new Map<string, CalendarEvent[]>()
  if (activeDay === today) {
    const dueHere = filtered.filter(event => event.shift?.localDay === today && !requiresCheck(event) && !statusOf(event))
      .sort((a, b) => (a.shift?.at ?? 0) - (b.shift?.at ?? 0) || Number(tracked.has(b.id)) - Number(tracked.has(a.id)))
    for (const event of dueHere) {
      const group = bridges.get(event.id)
      if (!group) bridges.set(event.id, [event])
      else if (group[0].shift?.at === event.shift?.at) group.push(event)
    }
  }
  function eventCondition(e: CalendarEvent) {
    const fit = assessments.get(e)!
    if (!relevant(e)) return fit.label + '. ' + fit.reason
    if (fit.requiresAdmission && !statusOf(e)) return 'Проверь допуск к этому этапу.'
    return grade && fit.reason && !fit.requiresAdmission ? fit.label + '. ' + fit.reason : ''
  }
  const priorityOn = (event: CalendarEvent, date: number) => labelsByEvent.get(event.key) ? 4
    : event.shift?.localDay === today && date === today ? 0 : eventPriority(event, date)
  const orderOn = (a: CalendarEvent, b: CalendarEvent) => {
    if (chosenId) {
      if (a.id === chosenId && b.id === chosenId && a.kind !== b.kind) {
        const byStage = Number(b.kind === chosenKind) - Number(a.kind === chosenKind)
        if (byStage) return byStage
      }
      if (a.id !== b.id && (a.id === chosenId || b.id === chosenId)) return a.id === chosenId ? -1 : 1
    }
    const byPriority = priorityOn(a, activeDay) - priorityOn(b, activeDay)
    const byTime = (a.stage.closesAt ? Date.parse(a.stage.closesAt) : Infinity) - (b.stage.closesAt ? Date.parse(b.stage.closesAt) : Infinity)
    return byPriority || byTime || Number(tracked.has(b.id)) - Number(tracked.has(a.id)) || a.end - b.end
  }

  // A single title per opportunity, but never merge its registration and actual round.
  const groups = new Map<string, CalendarEvent[]>()
  for (const event of visible.filter(e => e.start <= activeDay && e.end >= activeDay).sort(orderOn)) {
    const group = groups.get(event.id)
    if (group) group.push(event)
    else groups.set(event.id, [event])
  }
  // Personal marks are not erased by a change of grade. Let the student
  // inspect a saved exception in the public view without turning it into a task.
  const exceptions = trackedOnly && grade ? [...new Set(events.filter(e =>
    e.start <= activeDay && e.end >= activeDay && tracked.has(e.id) && !groups.has(e.id) &&
    !relevant(e) && inSearch(e)).map(e => e.id))] : []
  const agenda = [...groups.values()]
  // Keep the destination of a deep link first, even on a day with shifted cutoffs.
  const detached = [...bridges.values()].filter(group => !groups.has(group[0].id))
  if (detached.length) agenda.splice(chosenId && groups.has(chosenId) ? 1 : 0, 0, ...detached)
  const nearest = filtered.find(e => e.start > activeDay)?.start
    ?? filtered.reduce<number | undefined>((latest, event) => latest === undefined || event.end > latest ? event.end : latest, undefined)
  const markers = new Map<number, CalendarEvent[]>()
  for (const event of visible) {
    const duration = shortDuration(event)
    const dates = duration ? Array.from({ length: duration }, (_, i) => event.start + i * day)
      : event.deadline && event.end !== event.start ? [event.start, event.end] : [event.start]
    for (const date of dates) {
      if (date >= month && date < end) markers.set(date, [...(markers.get(date) ?? []), event])
    }
  }

  useEffect(() => {
    history.replaceState({ ...history.state, calendar: { month, range, selectedDay, trackedOnly, query, kind, linkedId } }, '')
  }, [month, range, selectedDay, trackedOnly, query, kind, linkedId])
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [activeDay, trackedOnly, query, kind])
  useEffect(() => {
    const agenda = panel.current
    if (!agenda) return
    // The agenda scrolls independently on a wide screen. A trip via the
    // sidebar or a reload should preserve it just like opening a card does.
    const remember = () => {
      const state = history.state?.calendar
      if (!state || !agenda.isConnected || state.agendaScroll === agenda.scrollTop) return
      history.replaceState({ ...history.state, calendar: { ...state, agendaScroll: agenda.scrollTop } }, '')
    }
    const leave = (event: Event) => {
      if (event.target instanceof Node && !agenda.contains(event.target)) remember()
    }
    agenda.addEventListener('scrollend', remember)
    window.addEventListener('pagehide', remember)
    document.addEventListener('click', leave, true)
    return () => {
      agenda.removeEventListener('scrollend', remember)
      window.removeEventListener('pagehide', remember)
      document.removeEventListener('click', leave, true)
    }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (startView.current.hasState) {
        if (panel.current) panel.current.scrollTop = startView.current.scroll
      } else if (initialOpportunityId) {
        agendaHeading.current?.focus({ preventScroll: true })
        if (panel.current && getComputedStyle(panel.current).position === 'static') {
          panel.current.scrollIntoView({ block: 'start', behavior: 'instant' })
        }
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [initialOpportunityId])

  function showDetails(id: string) {
    history.replaceState({ ...history.state, calendar: { ...history.state?.calendar, agendaScroll: panel.current?.scrollTop } }, '')
    onOpen(id)
  }
  function changeMonth(value: number) {
    if (!Number.isFinite(value)) return
    setLinkedId(undefined)
    setMonth(value)
    setSelectedDay(moveWithinMonth(activeDay, value))
  }
  function focusDate() {
    const button = months.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }
  function backToGrid() {
    const button = months.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    button?.focus({ preventScroll: true })
    if (range === 1) window.scrollTo({ top: 0, behavior: 'instant' })
    else button?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
  function openDay(value: number, mode: 'agenda' | 'keyboard' | 'stay' = 'agenda', id?: string) {
    setLinkedId(id)
    if (value < month || value >= end) setMonth(offsetMonth(value, 0))
    setSelectedDay(value)
    if (mode === 'keyboard') requestAnimationFrame(focusDate)
    const stacked = panel.current && getComputedStyle(panel.current).position === 'static'
    if (mode === 'agenda' && (stacked || id)) requestAnimationFrame(() => {
      agendaHeading.current?.focus({ preventScroll: true })
      if (stacked) panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }
  function moveDay(e: KeyboardEvent<HTMLButtonElement>, value: number) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const start = (new Date(value).getUTCDay() + 6) % 7
    const moves: Record<string, number> = {
      ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7, Home: -start, End: 6 - start,
    }
    const target = e.key === 'PageDown' || e.key === 'PageUp'
      ? moveWithinMonth(value, offsetMonth(value, e.key === 'PageDown' ? 1 : -1))
      : Object.hasOwn(moves, e.key) ? value + moves[e.key] * day : undefined
    if (target !== undefined) { e.preventDefault(); openDay(target, 'keyboard') }
  }
  function reset() { setTrackedOnly(false); setQuery(''); setKind('') }
  function deadlineLink(group: CalendarEvent[], standalone: boolean) {
    const event = group[0]
    const shift = event.shift
    if (!shift) return null
    const official = dateHeading.format(event.end) + ', ' + msk.format(shift.at) + ' МСК'
    const stages = group.map(e => e.stage.title).join(' · ')
    return <button type="button" className="season-cal-bridge" key={event.id} data-standalone={standalone || undefined}
      aria-label={event.title + '. ' + stages + '. У тебя: ' + shift.label + '. К сроку ' + official}
      onClick={() => openDay(event.end, 'agenda', event.id)}>
      {standalone && <><strong className="orbit-subhead">{event.title}</strong><span>{stages}</span></>}
      <time className="orbit-time" dateTime={event.stage.closesAt}>У тебя: {shift.label}</time>
      <span className="season-cal-jump orbit-time">{official} <ArrowRight size={16} aria-hidden="true" /></span>
    </button>
  }

  const returnButton = onBack && backLabel && <button type="button" className="orb-desk-link one-calendar-back"
    onClick={onBack}><ArrowLeft size={16} aria-hidden />{backLabel}</button>
  const linked = !linkedId && chosenId === agenda[0]?.[0].id && chosenId && groups.has(chosenId)
  return <section className="orbit-page season-cal-page">
    <div className="season-cal-face">
      <header className="orb-desk-head">
        <div className="orb-desk-titles">
          {!linked && returnButton}
          <h1 className="orbit-title">Календарь</h1>
          <div className="season-cal-controls">
            <button type="button" className="orbit-icon" aria-label="Предыдущий период" onClick={() => changeMonth(offsetMonth(month, -range))}><ChevronLeft size={22} /></button>
            <label className="season-cal-month-picker">
              <strong aria-live="polite">
                <span className="season-cal-long">{monthLabel(month)}{range > 1 && <span> — {monthLabel(offsetMonth(end, -1))}</span>}</span>
                <span className="season-cal-brief">{monthLabel(month, true)}</span>
              </strong>
              <ChevronDown size={16} aria-hidden="true" />
              <input type="month" aria-label="Начальный месяц" value={isoDate(month).slice(0, 7)}
                onChange={event => changeMonth(parseDate(event.target.value + '-01'))} />
            </label>
            <button type="button" className="orbit-icon" aria-label="Следующий период" onClick={() => changeMonth(offsetMonth(month, range))}><ChevronRight size={22} /></button>
          </div>
        </div>
        <div className="orb-desk-object">
          <LiveObject kind="calendar" value={new Date(month).getUTCFullYear() * 12 + new Date(month).getUTCMonth()}
            count={agenda.length} revision={activeDay} />
        </div>
      </header>
      <div className="orb-desk-tools season-cal-toolbar" data-search={searchOpen || undefined}>
        <div className="orb-desk-tabs season-cal-filter" role="group" aria-label="События">
          <button type="button" aria-label="Все события" aria-pressed={!trackedOnly} onClick={() => setTrackedOnly(false)}>Все<span className="season-cal-wide"> события</span></button>
          <button type="button" aria-pressed={trackedOnly} onClick={() => setTrackedOnly(true)}>Отслеживаю</button>
        </div>
        <button type="button" className="season-cal-today orb-desk-link" onClick={() => { setMonth(offsetMonth(today, 0)); openDay(today) }}>Сегодня</button>
        <button type="button" className="orbit-icon season-cal-find" aria-label={searchOpen ? 'Закрыть поиск' : 'Поиск по календарю'}
          aria-expanded={searchOpen} aria-controls="season-cal-search" onClick={() => {
            if (searchOpen) setQuery('')
            else requestAnimationFrame(() => search.current?.focus())
            setSearchOpen(!searchOpen)
          }}>{searchOpen ? <X size={20} /> : <Search size={19} />}</button>
        <label id="season-cal-search" className="orb-desk-search">
          <Search size={17} aria-hidden="true" />
          <input ref={search} className="season-cal-search" type="search" aria-label="Поиск событий календаря" placeholder="Поиск событий"
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      </div>
      <div className="orb-desk-tabs season-cal-periods" role="group" aria-label="Период календаря">
        {ranges.map(({ count, label }) => <button type="button" key={count} aria-pressed={range === count} onClick={() => {
          if (activeDay >= offsetMonth(month, count)) setMonth(offsetMonth(activeDay, 0))
          setRange(count)
        }}>{label}</button>)}
      </div>
    </div>

    <div className="season-cal-layout" data-range={range}>
      <div className="season-cal-sheet">
        <div className="season-cal-legend" role="group" aria-label="Фильтр по этапу">
          {kinds.map(([id, title]) => <button key={id} type="button" aria-pressed={kind === id}
            data-kind={id} onClick={() => setKind(kind === id ? '' : id)}>
            <i aria-hidden="true" />{title}{kind === id && <X className="season-cal-clear" size={13} aria-hidden="true" />}
          </button>)}
          <span className="season-cal-key-deadline">Срок</span>
        </div>
        <div className="season-cal-months" ref={months}>
          {Array.from({ length: range }, (_, offset) => {
            const start = offsetMonth(month, offset)
            const next = offsetMonth(start, 1)
            const padding = (new Date(start).getUTCDay() + 6) % 7
            const days = (next - start) / day
            const cells = Math.ceil((padding + days) / 7) * 7
            return <section className="season-cal-month" key={start} aria-label={monthLabel(start)}>
              {range > 1 && <h2 className="orbit-subhead">{monthLabel(start)}</h2>}
              <div className="season-cal-weekdays" aria-hidden="true">{weekdays.map(name => <span key={name}>{name}</span>)}</div>
              <div className="season-cal-grid">
                {Array.from({ length: cells }, (_, i) => {
                  const number = i - padding + 1
                  const value = start + (number - 1) * day
                  if (number < 1 || number > days) return <span key={i} className="season-cal-cell season-cal-outside" aria-hidden="true">
                    <time>{new Date(value).getUTCDate()}</time>
                  </span>
                  const list = markers.get(value) ?? []
                  const marks = kinds.flatMap(([id, title]) => {
                    const count = list.filter(e => e.kind === id).length
                    return count ? [{ id, title, count }] : []
                  })
                  const deadline = list.some(event => event.deadline && event.end === value && !labelsByEvent.get(event.key))
                  const summary = marks.map(m => m.title + ': ' + m.count).join(', ')
                  return <button type="button" key={i} className="season-cal-cell" aria-current={value === today ? 'date' : undefined}
                    aria-pressed={value === activeDay} tabIndex={value === activeDay ? 0 : -1} aria-controls="calendar-day"
                    data-deadline={deadline || undefined} aria-label={[fullDate.format(value), summary, deadline && 'есть срок'].filter(Boolean).join(', ')}
                    title={list.slice(0, 4).map(e => e.title + ': ' + e.stage.title).join('\n') + (list.length > 4 ? '\nЕщё ' + (list.length - 4) : '')}
                    onKeyDown={e => moveDay(e, value)} onClick={() => openDay(value)}>
                    <time dateTime={isoDate(value)}>{number}</time>
                    <span className="season-cal-marks" aria-hidden="true">
                      {marks.map(m => <span key={m.id} data-kind={m.id}><i /><b>{m.count}</b></span>)}
                    </span>
                  </button>
                })}
              </div>
            </section>
          })}
        </div>
      </div>
      <section ref={panel} className="season-cal-agenda" id="calendar-day" aria-labelledby="calendar-day-heading">
        <header className="season-cal-day">
          <h2 className="orbit-heading" id="calendar-day-heading" ref={agendaHeading} tabIndex={-1} aria-live="polite">{dateHeading.format(activeDay)}</h2>
          <button type="button" className="orbit-icon" aria-label="Предыдущий день" onClick={() => openDay(activeDay - day, 'stay')}><ChevronLeft size={19} /></button>
          <button type="button" className="orbit-icon" aria-label="Следующий день" onClick={() => openDay(activeDay + day, 'stay')}><ChevronRight size={19} /></button>
          <button type="button" className="orbit-icon season-cal-up" aria-label="К сетке календаря" onClick={backToGrid}><ArrowUp size={18} /></button>
        </header>
        {trackedOnly && !grade && <p className="one-condition one-calendar-note">Укажи класс в профиле, чтобы проверить условия.</p>}
        {agenda.map((group, index) => {
          const event = group[0]
          if (!groups.has(event.id)) return deadlineLink(group, true)
          const priority = priorityOn(event, activeDay)
          const bridge = bridges.get(event.id)
          const limit = groupLimit(group, activeDay, labelsByEvent)
          const note = eventCondition(event)
          const sharedNote = group.length > 1 && note && group.every(e => eventCondition(e) === note) ? note : ''
          const ongoing = priority === 3 && index > 0 && priorityOn(agenda[index - 1][0], activeDay) < 3
          return <article className="season-cal-event" key={event.id} data-opportunity={event.id} data-urgent={priority === 0} data-selected={event.id === chosenId || undefined}>
            {index === 0 && linked && (returnButton || <p className="season-cal-group-label">Выбранное событие</p>)}
            {ongoing && <p className="season-cal-group-label">Продолжаются в этот день</p>}
            <div className="season-cal-event-top">
              <h3 className="orbit-subhead">{event.title}</h3>
              {limit && <time className="orbit-time" dateTime={limit.closesAt ?? isoDate(activeDay)}>{limit.text}</time>}
              {limit?.shift && <span className="season-cal-local orbit-time">У тебя: {limit.shift.label}</span>}
            </div>
            {sharedNote && <p className="one-condition">{sharedNote}</p>}
            {bridge && deadlineLink(bridge, false)}
            {group.map(e => {
              const status = statusOf(e)
              const caption = status || (limit || requiresCheck(e) ? '' : stageLabel(e, activeDay))
              const extra = sharedNote ? '' : eventCondition(e)
              return <div key={e.key} className="season-cal-stage" data-kind={e.kind} data-due={!limit && priorityOn(e, activeDay) === 0 || undefined}>
                <i aria-hidden="true" />
                <div>
                  <strong>{e.stage.title}</strong>
                  <p className="orbit-time">{stageWindow(e, limit?.closesAt ?? bridge?.[0].stage.closesAt)}</p>
                  {!limit && !status && !requiresCheck(e) && e.shift && e.end === activeDay && <p className="orbit-time">У тебя: {e.shift.label}</p>}
                  {caption && <p>{caption}</p>}
                  {extra && <p className="one-condition">{extra}</p>}
                </div>
              </div>
            })}
            <div className="season-cal-event-links">
              <button type="button" className="orb-desk-link" data-return="detail" onClick={() => showDetails(event.id)}>Подробнее <ArrowRight size={15} aria-hidden="true" /></button>
              <a className="orb-desk-link" href={event.source} target="_blank" rel="noreferrer">
                {event.sourceKind === 'directory' ? 'Перечень' : 'Сайт организатора'} <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </article>
        })}
        {exceptions.length > 0 && <div className="one-calendar-note">
          <p className="one-condition">Сверь класс для отмеченных событий · {exceptions.length}</p>
          <button type="button" className="orb-desk-link" onClick={() => {
            setTrackedOnly(false)
            const firstId = chosenId && exceptions.includes(chosenId) ? chosenId : exceptions[0]
            openDay(activeDay, 'agenda', firstId)
          }}>Проверить в общем календаре <ArrowRight size={15} aria-hidden /></button>
        </div>}
        {!agenda.length && !exceptions.length && <div className="orb-desk-empty">
          <p className="orbit-meta">{trackedOnly && !tracked.size ? 'Пока нет отслеживаемых событий.' :
            trackedOnly && grade ? 'Для твоего класса на этот день нет подтверждённых дат.' : 'На этот день событий нет.'}</p>
          {nearest !== undefined && <button type="button" className="orb-desk-link" onClick={() => openDay(nearest, 'stay')}>
            К событиям {dateHeading.format(nearest)} <ArrowRight size={16} />
          </button>}
          {(normalized || trackedOnly || kind) && <button type="button" className="orb-desk-link" onClick={reset}>Сбросить фильтры</button>}
        </div>}
      </section>
    </div>
  </section>
}
