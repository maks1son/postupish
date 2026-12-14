import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Plus, SlidersHorizontal, X } from 'lucide-react'
import { type Participation } from './season-data'
import { familiesForInterests, seasonFamilies, type SeasonFamilyId } from './season-taxonomy'
import type { SeasonAudience } from './season-audience'
import UniversityDashboard from './university-dashboard'
import { useMinuteClock } from './desk-clock'
import { useOverviewView } from './orbit/personal-view'
import { LiveObject } from './orbit/live-object'
import { dateText, personalDay, startTip, type DayRow } from './orbit/personal-day'
import '@/styles/one-overview.css'

type Props = {
  universityIds: string[]
  onUniversitiesChange: (ids: string[]) => void
  name: string
  grade?: string
  interests: string[]
  savedIds: string[]
  dismissedIds?: string[]
  participation: Participation[]
  subscriptions?: readonly SeasonFamilyId[]
  audience?: SeasonAudience
  onTrack: (id: string) => void
  onUpdate: (id: string, changes: Partial<Participation>) => void
  onRemove: (id: string) => void
  onOpen: (id: string, focus?: readonly SeasonFamilyId[]) => void
  onExplore: () => void
  onEditInterests: () => void
  onProfile?: () => void
  onSeason?: (world?: string, view?: 'urgent' | 'ongoing' | 'schedule') => void
  onCalendar?: (date?: string, event?: string, focus?: readonly SeasonFamilyId[]) => void
  onApplications?: () => void
  isPremium?: boolean
}
type Day = ReturnType<typeof personalDay>
type RowControls = Pick<Props, 'onOpen' | 'onTrack'> & { now: Date }
const currentDate = new Intl.DateTimeFormat('ru-RU', { month: 'long', day: 'numeric' })
const currentWeekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' })
const filters = [['all', 'Все'], ['active', 'В процессе'], ['results', 'Результаты']] as const

function NextAction({ row, now, grade, onOpen, onTrack, onExplore, onCalendar, onEditInterests, onSeason, onProfile, exploring, subject }:
  RowControls & Pick<Props, 'grade' | 'onExplore' | 'onCalendar' | 'onEditInterests' | 'onSeason' | 'onProfile'> & { row?: DayRow; exploring: boolean; subject?: SeasonFamilyId }) {
  if (!row?.step) {
    const first = exploring && !!onSeason
    const action = !grade && onProfile ? { label: 'Указать класс', open: onProfile } :
      first ? { label: 'Весь сезон', open: () => onSeason() } :
        subject && onSeason ? { label: 'К расписанию', open: () => onSeason(subject, 'schedule') } :
          { label: 'Выбрать возможность', open: onExplore }
    return <div className="my-focus">
      <h2 className="orbit-heading">{first ? 'С чего начнём?' : 'Что дальше?'}</h2>
      <p className="orbit-deck">{!grade ? 'Укажи класс в профиле, чтобы видеть подходящие тебе сроки.' :
        first ? 'В сезоне ' + seasonFamilies.length + ' направлений. Выбери свои, чтобы видеть ближайшие сроки.' :
          'Сейчас нет подтверждённых дел. Другие даты можно посмотреть в расписании.'}</p>
      <div className="my-cta">
        <button className="orbit-action" data-day-return="empty" onClick={action.open}>{action.label} <ArrowRight size={18} /></button>
        {first ? <button className="my-link" data-day-return="topics" onClick={onEditInterests}>Выбрать предметы</button> :
          onCalendar && <button className="my-link" data-day-return="calendar" onClick={() => onCalendar()}><CalendarDays size={18} /> Календарь</button>}
      </div>
    </div>
  }
  const { step, item, entry } = row
  const { day, time, localDateTime } = dateText(step, now)
  const tip = startTip(row, grade, now)
  const label = row.submitting ? 'Условия участия' : step.kind === 'results' ? 'Где смотреть итоги' :
    step.kind === 'round' ? 'Условия отбора' : 'Открыть событие'
  const due = row.submitting || step.today
  return <section className="my-focus" aria-labelledby="my-first-action">
    <h2 className="orbit-heading" id="my-first-action">{item.title}</h2>
    <p className="my-focus-caption">{row.caption}</p>
    <div className="my-focus-deadline">
      <time className="orbit-time" dateTime={time && step.closesAt || step.date} data-urgent={row.urgent}>
        {day}{time && (due ? ' до ' : ', ') + time}
      </time>
      {localDateTime && <span className="orbit-meta my-local-time">По местному времени: {localDateTime}</span>}
    </div>
    {tip && <p className="my-focus-tip">{tip}</p>}
    <div className="my-cta">
      <button className="orbit-action" data-day-return="focus" onClick={() => onOpen(item.id, row.familyIds)}>{label} <ArrowRight size={18} /></button>
      {entry && onCalendar
        ? <button className="my-link" data-day-return="calendar" onClick={() => onCalendar(step.date, item.id, row.familyIds)}><CalendarDays size={18} /> В календаре</button>
        : !entry && <button className="my-link" onClick={() => onTrack(item.id)}><Plus size={18} /> Отслеживать</button>}
    </div>
  </section>
}

function Expand({ total, limit, expanded, setExpanded }: { total: number; limit: number; expanded: boolean; setExpanded: (value: boolean) => void }) {
  if (total <= limit) return null
  return <button className="my-link my-expand" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
    {expanded ? 'Свернуть' : 'Ещё ' + (total - limit)} <ChevronDown size={16} aria-hidden="true" />
  </button>
}

function DayList({ viewKey, title, rows, now, onTrack, onOpen, limit = 3, onCalendar, onExplore }: RowControls & {
  viewKey: 'events' | 'registrations' | 'bookmarks' | 'ideas'; title: string; rows: DayRow[]; limit?: number; onCalendar?: () => void; onExplore?: () => void
}) {
  const [expanded, setExpanded] = useOverviewView<boolean>(viewKey, false)
  const action = onCalendar || onExplore
  return <section className="my-list" data-list={viewKey}>
    <header className="my-heading">
      <h2 className="orbit-heading">{title}</h2>
      {action && <button className="orbit-icon" onClick={action} data-day-return={viewKey + ':all'} aria-label={onCalendar ? 'Весь календарь' : 'Все возможности'}>
        {onCalendar ? <CalendarDays size={20} /> : <ArrowUpRight size={20} />}
      </button>}
    </header>
    {rows.slice(0, expanded ? undefined : limit).map(row => {
      const { item, entry, step } = row
      const when = step && dateText(step, now, true)
      return <div className="my-entry" key={item.id}>
        <button className="my-entry-open" data-day-return={viewKey + ':' + item.id} onClick={() => onOpen(item.id, row.familyIds)}>
          <span className="my-copy">
            <strong>{item.title}</strong>
            <small>{row.result ? row.status : row.caption}</small>
          </span>
          {when && <time className="my-time orbit-time" dateTime={when.time && step?.closesAt || step?.date} data-urgent={row.urgent}>
            {when.day}{when.time && <small>{when.time}</small>}
          </time>}
          {entry && <ArrowUpRight size={17} aria-hidden="true" />}
        </button>
        {!entry && row.eligible && item.category !== 'Программы' && <button className="orbit-icon my-add" onClick={() => onTrack(item.id)}
          aria-label={'Отслеживать: ' + item.title} title="Отслеживать"><Plus size={19} /></button>}
      </div>
    })}
    <Expand total={rows.length} limit={limit} expanded={expanded} setExpanded={setExpanded} />
  </section>
}

function Topics({ day, subscriptions, onEditInterests, onSeason }: Pick<Props, 'subscriptions' | 'onEditInterests' | 'onSeason'> & { day: Day }) {
  const { subjects, focus, topicQueue } = day
  const ids = subjects.map(s => s.id)
  const preferred = focus?.familyIds.find(id => subscriptions?.includes(id)) ?? subscriptions?.[0] ?? focus?.familyIds[0] ?? ids[0]
  const [picked, setPicked] = useOverviewView<SeasonFamilyId>('topic', preferred, ids)
  const subject = subjects.find(s => s.id === picked) ?? subjects[0]
  const { id, title } = subject
  const { urgent, ongoing, admission } = useMemo(() => topicQueue(id), [topicQueue, id])
  const subscribed = subscriptions?.includes(id)
  const routes = [['urgent', 'Ближайшие 3 дня', urgent], ['ongoing', 'Ещё идут', ongoing]] as const
  return <section className="my-routes" aria-label="Сроки по направлениям">
    <div className="my-route-scope">
      <div className="my-route-name">
        <strong>{title}</strong>
        {subjects.length > 1 && <>
          <ChevronDown size={16} aria-hidden />
          <select aria-label="Мои направления" value={id} onChange={e => setPicked(e.target.value as SeasonFamilyId)}>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.title}{subscriptions?.includes(s.id) ? ' · отслеживается' : ''}</option>)}
          </select>
        </>}
        {subscribed && <><Check size={16} aria-hidden className="my-route-check" /><span className="orbit-sr">Отслеживается</span></>}
      </div>
      {id === 'economics' && <small>Финграм и предпринимательство</small>}
    </div>
    <div className="my-route-counts" aria-live="polite">
      {routes.map(([view, label, rows]) => !!rows.length && <button className={view === 'urgent' ? 'my-topic' : undefined}
        key={view} data-route={view} data-day-return={'route:' + view}
        aria-label={title + '. ' + label + ': ' + rows.length} onClick={() => onSeason?.(id, view)}>
        <span>{label}</span> · <b>{rows.length}</b><ArrowUpRight size={16} aria-hidden />
      </button>)}
      {!urgent.length && !ongoing.length && <span className="orbit-meta">{admission.length ? 'Ближайшие туры по допуску' : 'Нет ближайших сроков'}</span>}
    </div>
    <button className="my-route-dates" aria-label={'Расписание: ' + title} data-day-return="schedule"
      onClick={() => onSeason?.(id, 'schedule')}>Расписание <ArrowRight size={17} aria-hidden /></button>
    <button className="orbit-icon my-route-settings" title="Настроить интересы" aria-label="Настроить интересы"
      data-day-return="interests" onClick={onEditInterests}><SlidersHorizontal size={17} /></button>
  </section>
}

function TrackedList({ rows, now, onOpen, onExplore, onRemove, onApplications }:
  Pick<Props, 'onRemove' | 'onOpen' | 'onExplore' | 'onApplications'> & { rows: DayRow[]; now: Date }) {
  const [filter, setFilter] = useOverviewView<typeof filters[number][0]>('filter', 'all', filters.map(([id]) => id))
  const [expanded, setExpanded] = useOverviewView<boolean>('tracked', false)
  const [removeId, setRemoveId] = useState('')
  const matches = (row: DayRow, id: typeof filter) => id === 'all' || (id === 'results' ? row.result : !row.result)
  const visible = rows.filter(row => matches(row, filter))
  const removeTrigger = useRef<HTMLButtonElement | null>(null)
  const section = useRef<HTMLElement>(null)
  const cancel = () => { setRemoveId(''); removeTrigger.current?.focus({ preventScroll: true }) }
  return <section className="my-tracked" id="overview-season" aria-label="Мой сезон" ref={section} tabIndex={-1}>
    <header className="my-heading">
      <h2 className="orbit-heading">Мой сезон</h2>
      <button className="my-link" data-day-return="applications" onClick={onApplications || onExplore}>{onApplications ? 'Мои заявки' : 'Все возможности'} <ArrowRight size={17} /></button>
    </header>
    <div className="my-filters" role="group" aria-label="Фильтр участий">
      {filters.map(([id, label]) => <button key={id} aria-pressed={id === filter}
        onClick={() => { setFilter(id); setExpanded(false); setRemoveId('') }}>
        {label} <span>{rows.filter(row => matches(row, id)).length}</span>
      </button>)}
    </div>
    {visible.slice(0, expanded ? undefined : 4).map(({ item, step, result, caption, status, familyIds }) => {
      const when = step && dateText(step, now, true)
      const cancelling = item.id === removeId
      return <article className="my-tracked-row" key={item.id} data-result={result}>
        <div className="my-entry">
          <button className="my-tracked-open" data-day-return={'tracked:' + item.id} onClick={() => onOpen(item.id, familyIds)}>
            <span className="my-copy"><strong>{item.title}</strong><small>{item.organizer}</small></span>
            <span className="my-copy my-status">{status}</span>
            <span className="my-copy my-stage"><span>{caption}</span>{when && <small>{when.day}{when.time && ', ' + when.time}</small>}</span>
          </button>
          {!step && <a className="orbit-icon my-source" href={item.source} rel="noreferrer" target="_blank" aria-label={'Источник: ' + item.title}><ArrowUpRight size={18} /></a>}
          <button className="orbit-icon my-remove" aria-label={'Перестать отслеживать: ' + item.title} aria-expanded={cancelling}
            onClick={event => { removeTrigger.current = event.currentTarget; setRemoveId(cancelling ? '' : item.id) }}><X size={17} /></button>
        </div>
        {cancelling && <div className="my-remove-question" role="group" aria-label="Подтверждение удаления" aria-describedby="my-remove-note" onKeyDown={event => { if (event.key === 'Escape') cancel() }}>
          <p id="my-remove-note">Убрать из сезона? Отметки об этапах исчезнут. Это не отменит регистрацию у организатора.</p>
          <button className="orbit-quiet" onClick={cancel} autoFocus>Отмена</button>
          <button className="orbit-action" onClick={() => { setRemoveId(''); onRemove(item.id); section.current?.focus({ preventScroll: true }) }}>Убрать</button>
        </div>}
      </article>
    })}
    {!visible.length && <p className="my-empty-filter">{filter === 'results' ? 'Завершённых участий пока нет.' : 'Сейчас нет активных участий.'}
      <button className="my-link" onClick={() => setFilter('all')}>Показать все</button></p>}
    <div className="my-tracked-foot">
      <Expand total={visible.length} limit={4} expanded={expanded} setExpanded={setExpanded} />
      <button className="my-link" data-day-return="explore" onClick={onExplore}><Plus size={17} /> Выбрать олимпиаду</button>
    </div>
    <p className="orbit-meta">Дата в календаре не означает допуск к туру.</p>
  </section>
}

export default function Overview({ universityIds, onUniversitiesChange, name, grade, interests, savedIds, dismissedIds, participation, subscriptions, audience, onTrack, onRemove,
  onOpen, onExplore, onEditInterests, onSeason, onProfile, onCalendar, onApplications, isPremium = false }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const now = useMinuteClock()
  const [tracked, setTracked] = useState('')
  useEffect(() => {
    const target = history.state?.dayReturn
    const previous = typeof target === 'string' && document.querySelector<HTMLElement>('[data-day-return="' + CSS.escape(target) + '"]')
    ;(previous || heading.current)?.focus({ preventScroll: true })
  }, [])

  const day = useMemo(() => personalDay({ interests, grade, savedIds, dismissedIds, participation, subscriptions, audience, now }),
    [interests, grade, savedIds, dismissedIds, participation, subscriptions, audience, now])
  const { focus, subjects, season, events, registrations, ideas, bookmarks, exploring } = day
  const firstName = name.trim().split(/\s+/)[0]
  const displayName = firstName.length <= 20 ? firstName : ''
  const justTracked = season.find(r => r.item.id === tracked)
  const controls = { now, onOpen, onTrack: (id: string) => { setTracked(id); onTrack(id) } }
  const custom = interests.filter(i => !familiesForInterests([i]).length)
  const pairIdeas = !bookmarks.length && (!!events.length !== !!registrations.length)
  const ideasList = !!ideas.length && <DayList viewKey="ideas" title="Олимпиады по интересам" rows={ideas} {...controls} limit={4} onExplore={onExplore} />
  return <section className="orbit-page orbit-today" aria-label="Главное" onClickCapture={e => {
    const target = (e.target as Element).closest<HTMLElement>('[data-day-return]')?.dataset.dayReturn
    if (!target && !history.state?.dayReturn) return
    try { history.replaceState({ ...history.state, dayReturn: target }, '') } catch { /* Optional focus restoration. */ }
  }}>
    <header className="my-day" id="overview-calendar">
      <div className="my-hello">
        <p className="orbit-kicker">
          Сегодня<span className="my-date-separator"> · </span>
          <span className="my-date"><span className="my-weekday">{currentWeekday.format(now)}, </span>{currentDate.format(now).replace(' ', ' ')}</span>
          {isPremium && <span className="my-plus-tag">Поступишь+</span>}
        </p>
        <h1 className="orbit-title" ref={heading} tabIndex={-1}>
          Привет{displayName && ', '}
          <span className={displayName ? 'my-name' : undefined} style={{ '--my-letters': displayName.length } as CSSProperties}>
            {displayName}<span aria-hidden="true">!</span>
          </span>
        </h1>
      </div>
      <div className="my-day-object">
        <LiveObject kind="overview" count={season.length} value={season.filter(r => r.result).length}
          revision={focus?.item.id + ':' + season.length} completed={!!justTracked} />
      </div>
      <NextAction {...controls} row={focus} grade={grade} onCalendar={onCalendar} onExplore={onExplore}
        onEditInterests={onEditInterests} onSeason={onSeason} onProfile={onProfile} exploring={exploring} subject={subjects[0]?.id} />
    </header>
    <div className="orbit-sr" role="status">{justTracked && <><Check size={16} /> Отслеживается: {justTracked.item.title}</>}</div>
    <hr className="orbit-rule orbit-rule--key" />
    {!!subjects.length && onSeason && <Topics day={day} subscriptions={subscriptions} onEditInterests={onEditInterests} onSeason={onSeason} />}
    {!!custom.length && <p className="my-custom-topics">{custom.join(' · ')}{!subjects.length && <button className="my-link" onClick={onEditInterests}>Настроить интересы</button>}</p>}
    {(events.length > 0 || registrations.length > 0) && <div className="my-columns">
      {!!events.length && <DayList viewKey="events" {...controls} title="Ближайшие этапы" rows={events} onCalendar={onCalendar ? () => onCalendar() : undefined} />}
      {!!registrations.length && <DayList viewKey="registrations" {...controls} title="Открыта регистрация" rows={registrations} onExplore={onExplore} />}
      {pairIdeas && ideasList}
    </div>}
    {!!season.length && <TrackedList rows={season} now={now} onOpen={onOpen} onExplore={onExplore} onRemove={onRemove} onApplications={onApplications} />}
    {(!!bookmarks.length || (!pairIdeas && !!ideas.length)) && <div className="my-columns">
      {!!bookmarks.length && <DayList viewKey="bookmarks" {...controls} title="На примете" rows={bookmarks} limit={4} onExplore={onExplore} />}
      {!pairIdeas && ideasList}
    </div>}
    <UniversityDashboard grade={grade} audience={audience} participation={participation} selected={universityIds} onChange={onUniversitiesChange} onOpen={onOpen} now={now} />
  </section>
}
