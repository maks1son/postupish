import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, Check, ChevronDown, Columns2, Grid2X2, List, PenLine, Plus, Search, X } from 'lucide-react'
import { sitePath } from '@/lib/site-path'
import { checkedAt, opportunities, type Category, type Opportunity } from './opportunities-data'
import { seasonAdmissionOnly, seasonRegistrationLinks, seasonSources } from './season-catalog'
import { daysUntil, type Participation } from './season-data'
import { stageHasEnded } from './opportunity-timing'
import { seasonTiming, stageHandled } from './season-status'
import { eligibility } from './season-eligibility'
import type { SeasonAudience } from './season-audience'
import '@/styles/one-deadlines.css'
import { matchesSeasonQuery, seasonFamilies, seasonForFamilies, type SeasonFamilyId, type SeasonMatch } from './season-taxonomy'
import { getEntryPhase } from './application-phase'
import { useMinuteClock } from './desk-clock'
import { LiveObject } from './orbit/live-object'
import RaexUniversities, { universityMatches, type UniversityFilters } from './raex-universities'
import { raexTop100 } from './rsosh-2026'

type Props = {
  grade?: string
  audience?: SeasonAudience
  dismissedIds?: readonly string[]
  savedIds: string[]
  onSave: (id: string) => void
  initialItemId?: string
  trackedIds: string[]
  participation?: Participation[]
  onTrack: (id: string) => void
  onViewOverview: () => void
}

const categories: Category[] = ['Все', 'Олимпиады', 'Конкурсы', 'Программы', 'Гранты']
const catalog = seasonForFamilies(seasonFamilies.map(f => f.id))
const index = new Map(catalog.map(match => [match.id, match]))
const countByFamily = new Map(seasonFamilies.map(f => [f.id, catalog.filter(row => row.familyIds.includes(f.id)).length]))
const itemById = new Map(opportunities.map(item => [item.id, item]))
// The old MGU umbrella is still addressable and may already be bookmarked.
// New browsing uses only the separate registrations from the season catalog.
const legacy: SeasonMatch[] = opportunities.filter(item => !index.has(item.id)).map(opportunity => ({
  id: opportunity.id, opportunity, familyIds: [], profiles: [],
}))

type Route = UniversityFilters & {
  view: 'feed' | 'catalog' | 'universities' | 'detail'
  rank: number
  id: string
  category: Category
  family: SeasonFamilyId | ''
  query: string
  open: boolean
  saved: boolean
  profilesOfMsu: boolean
  sort: 'date' | 'name'
  layout: 'list' | 'grid' | 'compare'
  pair: [string, string]
  previous?: Route['view'] | 'college'
}
const defaults: Route = {
  view: 'feed', rank: 0, id: '', category: 'Все', family: '', query: '', open: false, saved: false,
  sort: 'date', layout: 'list', profilesOfMsu: false, pair: ['', ''], universityQuery: '', onlyFavorites: false,
}
type Bookmark = { path: string; route: Route; y: number; focus: string }

function readLocation(initialItemId?: string): Bookmark {
  const path = location.hash
  const mark = history.state?.explore as Bookmark | undefined
  if (mark?.path === path && mark.route) return mark
  const params = new URLSearchParams(path.slice(1))
  const id = initialItemId || params.get('opportunity') || ''
  const rank = Number(params.get('university'))
  const route = { ...defaults }
  if (itemById.has(id)) Object.assign(route, { view: 'detail', id })
  else if (params.get('explore') === 'universities') {
    route.view = 'universities'
    if (Number.isInteger(rank) && rank >= 1 && rank <= raexTop100.length) route.rank = rank
  } else if (params.get('explore') === 'catalog') route.view = 'catalog'
  return { path, route, y: 0, focus: '' }
}

function pathFor(route: Route) {
  const params = new URLSearchParams({ section: 'Возможности' })
  if (route.view === 'detail') params.set('opportunity', route.id)
  else if (route.view !== 'feed') params.set('explore', route.view)
  if (route.view === 'universities' && route.rank) params.set('university', String(route.rank))
  return '#' + params.toString()
}

// Each actual transition gets one history entry. Keystrokes and filters only
// refine that entry. A query never becomes part of a URL or profile.
function useExplore(initialItemId?: string) {
  const [mark, setMark] = useState(() => readLocation(initialItemId))
  const [route, setRoute] = useState(mark.route)
  const latest = useRef(mark)
  const page = useRef<HTMLDivElement>(null)
  function remember() {
    if (latest.current.path !== location.hash) return
    const active = document.activeElement
    const focus = active && page.current?.contains(active) ? active.id : ''
    const saved = { ...latest.current, focus, y: window.scrollY }
    history.replaceState({ ...history.state, explore: saved }, '')
  }
  useEffect(() => {
    const pop = () => {
      const params = new URLSearchParams(location.hash.slice(1))
      if (params.get('section') !== 'Возможности' && !params.has('opportunity')) return
      const next = readLocation()
      latest.current = next
      setRoute(next.route)
      setMark(next)
    }
    const leaving = (event: Event) => {
      if (event.target instanceof Node && !page.current?.contains(event.target)) remember()
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('pagehide', remember)
    window.addEventListener('scrollend', remember)
    document.addEventListener('click', leaving, true)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('pagehide', remember)
      window.removeEventListener('scrollend', remember)
      document.removeEventListener('click', leaving, true)
    }
  }, [])
  useLayoutEffect(() => {
    const target = document.getElementById(mark.focus)
    const heading = page.current?.querySelector('h1')
    if (target && page.current?.contains(target)) target.focus({ preventScroll: true })
    else heading?.focus({ preventScroll: true })
    const restore = () => window.scrollTo({ top: mark.y, behavior: 'instant' })
    restore()
    const frame = requestAnimationFrame(restore)
    return () => cancelAnimationFrame(frame)
  }, [mark])
  function refine(options: Partial<Route>) {
    const next = { ...latest.current.route, ...options }
    latest.current = { ...latest.current, route: next }
    // A user can reload or press Back immediately after a filter change.
    remember()
    setRoute(next)
  }
  function visit(next: Route, focus = '', replace = false) {
    if (!replace) remember()
    const previous = route.view === 'universities' && route.rank ? 'college' : route.view
    const entry: Bookmark = { path: pathFor(next), route: { ...next, previous: replace ? undefined : previous }, y: 0, focus }
    if (replace) history.replaceState({ explore: entry }, '', entry.path)
    else history.pushState({ explore: entry }, '', entry.path)
    latest.current = entry
    setRoute(entry.route)
    setMark(entry)
  }
  function back() {
    if (route.previous || history.state?.fromSection) { history.back(); return }
    // A pasted link has no in-app predecessor. Do not send the user off-site.
    if (route.view === 'universities' && route.rank) visit({ ...route, rank: 0 }, '', true)
    else visit(defaults, '', true)
  }
  return { route, page, visit, refine, back, remember }
}

const dateFormat = new Intl.DateTimeFormat('ru-RU', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const closeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' })
const dateLabel = (iso: string) => dateFormat.format(Date.parse(iso + 'T00:00:00Z'))

function info(item: Opportunity, now: Date, personal?: Participation, grade?: string, choice?: SeasonMatch, publicDates = false) {
  const assessment = eligibility(choice ?? item, grade)
  const timing = seasonTiming(choice ?? item.id, personal, now, publicDates ? undefined : grade)
  const admission = seasonAdmissionOnly.has(item.id)
  const registration = !admission ? timing.milestones.find(m => m.registration) : undefined
  const current = registration ?? timing.today ?? timing.milestones.at(0)
  const unconfirmed = timing.eligibleStages.find(s => !s.start && !s.end && s.kind !== 'registration')
  const completed = personal?.status === 'finished'
  const ended = timing.stages.some(s => s.kind === 'registration' && stageHasEnded(s, now))
  const expiry = current?.closesAt && current.closesAt.startsWith(current.date) ? current.closesAt : undefined
  const date = current?.date
  const until = !!registration || !!(current && /^до\s+\d/i.test(current.label)) ||
    !!(current?.today && expiry) || !!(date && timing.stages.some(s =>
    s.end === date && s.kind === current.kind && s.start && daysUntil(s.start, now) <= 0 && s.start !== date))
  const day = date ? (until ? 'до ' : '') + dateLabel(date) : ''
  const clock = expiry ? closeFormat.format(Date.parse(expiry)) + ' МСК' : ''
  const caption = completed ? 'Нет предстоящих действий' : current?.caption ??
    (unconfirmed ? unconfirmed.title : ended ? 'Приём завершён' : 'Срок уточняется')
  const label = date ? day : completed ? 'Завершено' : unconfirmed?.dateLabel ?? (ended ? 'Нет новых дат' : 'Нет точной даты')
  const selectedStage = current && timing.stages.find(s => s.id === current.stageId)
  const fit = selectedStage ? eligibility(choice ?? item, grade, selectedStage) : assessment
  const allowed = !grade || fit.fits === true
  const note = !allowed ? fit.reason : grade && fit.reason && !fit.requiresAdmission ? fit.reason : ''
  return { timing, registration, current, admission: admission || !!current?.requiresAdmission, date, label, clock, caption,
    ended, assessment, fit, allowed, note, unconfirmed: !completed && unconfirmed,
    urgent: allowed && !current?.requiresAdmission && !!date && daysUntil(date, now) <= 3 }
}

type Timing = ReturnType<typeof info>
type Row = { match: SeasonMatch; data: Timing; personalRound?: Timing }

// Public dates and registration counts must not depend on personal marks.
// When the current step is different, only an actual, unfinished round can
// light up. Planning a registration by itself does not change the deadline.
function catalogRow(match: SeasonMatch, now: Date, grade?: string, entry?: Participation): Row {
  const data = info(match.opportunity, now, undefined, grade, match, true)
  if (!entry || !data.current) return { match, data }
  const personal = info(match.opportunity, now, entry, grade, match)
  if (personal.current?.kind === data.current.kind && personal.date === data.date &&
      personal.current.caption === data.current.caption) return { match, data }
  const personalRound = personal.current?.kind === 'round' && personal.current.today &&
    personal.urgent && !personal.admission && personal.allowed
    ? personal : undefined
  return { match, data: { ...data, urgent: false }, personalRound }
}

function PersonalRound({ step, alongside }: { step?: Timing; alongside?: Timing }) {
  if (!step?.date) return null
  // In the list the shared date is already alongside this row. In comparison,
  // each personal deadline stands on its own below the public schedule.
  const sameDate = alongside?.date === step.date && step.clock && alongside.clock === step.clock
  return <span className="ex-personal-round">
    {step.caption === 'Дистанционный отбор' ? 'Отбор' : step.caption}{' '}
    <time dateTime={step.date}>{sameDate ? 'до ' + step.clock : step.label + (step.clock ? ' · ' + step.clock : '')}</time>
  </span>
}

const byName = (a: Row, b: Row) => a.match.opportunity.title.localeCompare(b.match.opportunity.title, 'ru')
function byDate(a: Row, b: Row) {
  const key = (row: Row) => row.data.date ?? (row.data.ended ? 'Z' : 'Y')
  return key(a).localeCompare(key(b)) || Number(!!b.data.registration) - Number(!!a.data.registration) || byName(a, b)
}
type RowActions = {
  savedIds: string[]
  trackedIds: string[]
  phases: ReadonlyMap<string, ReturnType<typeof getEntryPhase>>
  onSave: (id: string) => void
  onOpen: (item: Opportunity) => void
}

function PersonalStatus({ actions, id }: { actions: RowActions; id: string }) {
  const phase = actions.phases.get(id)
  if (!phase && !actions.trackedIds.includes(id)) return null
  return <span className="ex-tracking" title={phase?.origin}>
    {phase?.origin === 'Твоя отметка' ? <PenLine size={13} aria-hidden="true" /> : <Check size={14} strokeWidth={2.2} aria-hidden="true" />}
    {phase?.label ?? 'Отслеживается'}
  </span>
}

function SaveButton({ item, actions, text = false }: { item: Opportunity; actions: RowActions; text?: boolean }) {
  const selected = actions.savedIds.includes(item.id)
  const label = selected ? 'Убрать из сохранённого' : 'Сохранить'
  return <button type="button" className={'o-save ex-favorite ' + (text ? 'orbit-quiet' : 'orbit-icon')}
    aria-label={text ? undefined : label + ': ' + item.title} title={label} aria-pressed={selected}
    onClick={() => actions.onSave(item.id)}>
    <Bookmark size={19} fill={selected ? 'currentColor' : 'none'} strokeWidth={1.7} aria-hidden="true" />
    {text && (selected ? 'Сохранено · убрать' : 'Сохранить возможность')}
  </button>
}

function Deadline({ data, compact = false }: { data: Row['data']; compact?: boolean }) {
  return <span className="ex-date" data-urgent={data.urgent || undefined} data-dated={!!data.date || undefined}>
    {data.date ? <time className="orbit-time" dateTime={data.date}>{data.label}</time> : <span className="orbit-time">{data.label}</span>}
    {data.clock && <span className="ex-clock">{data.clock}</span>}
    {!compact && <small>{data.caption}{data.admission && !data.caption.includes('допуск') ? ' · по допуску' : ''}</small>}
  </span>
}

function Results({ rows, actions, compact = false, grid = false }: { rows: Row[]; actions: RowActions; compact?: boolean; grid?: boolean }) {
  return <div className={'ex-results o-results' + (compact ? ' ex-brief' : '') + (grid ? ' ex-results-grid' : '')}>
    {rows.map(({ match, data, personalRound }) => {
      const item = match.opportunity
      const grade = data.fit.label
      const subjects = item.tags.filter(tag => !item.title.toLowerCase().includes(tag.toLowerCase()))
      const repeated = item.title.startsWith(item.mark + ' ·') || item.title.startsWith(item.organizer)
      return <article key={item.id} className="ex-result o-result" data-fit={data.fit.state} data-opportunity={item.id}>
        <button id={'ex-item-' + item.id} type="button" className="ex-open o-result-main" onClick={() => actions.onOpen(item)}>
          <Deadline data={data} compact={compact} />
          <span className="ex-name">
            <strong>{item.title}</strong>
            <span className="ex-byline">
              <PersonalStatus actions={actions} id={item.id} />
              {compact && grade ? grade : <span className={repeated && !compact ? 'ex-long-org' : undefined}>{item.organizer}</span>}
            </span>
            {data.note && <span className="one-condition">{data.note}</span>}
            <PersonalRound step={personalRound} alongside={data} />
          </span>
          {!compact && <span className="ex-subjects">{[grade, ...subjects.slice(0, 2)].filter(Boolean).join(' · ')}{subjects.length > 2 && ' +' + (subjects.length - 2)}</span>}
        </button>
        <SaveButton item={item} actions={actions} />
      </article>
    })}
  </div>
}

function Compare({ rows, pair, onPair, actions }: { rows: Row[]; pair: Route['pair']; onPair: (pair: Route['pair']) => void; actions: RowActions }) {
  const first = rows.find(row => row.match.id === pair[0]) ?? rows[0]
  const second = rows.find(row => row.match.id === pair[1] && row !== first) ?? rows.find(row => row !== first)
  if (!second) return <Results rows={rows} actions={actions} />
  const choices = [first, second]
  return <section className="ex-comparison" aria-label="Сравнить две возможности">
    {choices.map(({ match }, i) => <label key={i} className="ex-compare-select">
      <span>{match.opportunity.title}</span><ChevronDown size={16} aria-hidden="true" />
      <select aria-label={i === 0 ? 'Первая возможность' : 'Вторая возможность'} value={match.id}
        onChange={event => onPair(i === 0 ? [event.target.value, second.match.id] : [first.match.id, event.target.value])}>
        {rows.map(row => <option key={row.match.id} value={row.match.id} disabled={row === choices[1 - i]}>{row.match.opportunity.title}</option>)}
      </select>
    </label>)}
    {choices.map(({ match }) => <div key={match.id} className="ex-compare-foot">
      <button type="button" className="ex-link ex-compare-name" id={'ex-compare-' + match.id}
        aria-label={'Открыть: ' + match.opportunity.title} onClick={() => actions.onOpen(match.opportunity)}>Карточка <ArrowUpRight size={16} /></button>
      <SaveButton item={match.opportunity} actions={actions} />
    </div>)}
    <h3 className="orbit-kicker">Срок в каталоге</h3>
    {choices.map(({ match, data }) => <Deadline key={match.id} data={data} />)}
    {choices.some(row => actions.phases.has(row.match.id)) && <>
      <h3 className="orbit-kicker">Мои заявки</h3>
      {choices.map(({ match, personalRound }) => <p key={match.id}>
        {actions.phases.has(match.id) ? <PersonalStatus actions={actions} id={match.id} /> : 'Не отслеживается'}
        <PersonalRound step={personalRound} />
      </p>)}
    </>}
    <h3 className="orbit-kicker">Условия</h3>
    {choices.map(({ match, data }) => <p key={match.id}>{match.opportunity.dateNote}
      {data.note && <span className="one-condition">{data.note}</span>}</p>)}
    <h3 className="orbit-kicker">Организатор</h3>
    {choices.map(({ match }) => <p key={match.id}>{match.opportunity.organizer}</p>)}
    <h3 className="orbit-kicker">Направления</h3>
    {choices.map(({ match }) => <p key={match.id}>{match.opportunity.tags.join(' · ')}</p>)}
  </section>
}

const detailPhotos: Partial<Record<string, { src: string; caption: string; credit?: string }>> = {
  challenges: { src: 'contests/challenges.jpg', caption: 'Фото: «Сириус»', credit: 'https://sochisirius.ru/news/7661' },
  constellation: { src: 'contests/constellation.jpg', caption: 'Фото: «Сириус»', credit: 'https://sochisirius.ru/news/7626' },
  talent: { src: 'contests/talent.jpg', caption: 'Иллюстрация' },
  'sirius-art': { src: 'opportunities/sirius-art.png', caption: 'Иллюстрация' },
  'sirius-literature': { src: 'opportunities/sirius-literature.png', caption: 'Иллюстрация' },
  'sirius-science': { src: 'opportunities/sirius-science.png', caption: 'Иллюстрация' },
}

// Do not repeat a grade band in two consecutive lines when it has just
// been highlighted in the conditions. Leave organizer wording untouched.
function conditionText(item: Opportunity, label: string) {
  return label && item.dateNote.startsWith(label + '. ') ? item.dateNote.slice(label.length + 2) : item.dateNote
}
function Detail({ item, grade, choice, backText, onBack, onProfiles, onViewOverview, actions, onTrack, now, entry }: {
  item: Opportunity; grade?: string; choice?: SeasonMatch; backText: string; onBack: () => void; onProfiles: () => void; onViewOverview: () => void
  actions: RowActions; onTrack: (id: string) => void; now: Date; entry?: Participation
}) {
  const tracked = actions.trackedIds.includes(item.id)
  const data = info(item, now, entry, grade, choice)
  const { timing, current, fit } = data
  const profileFit = eligibility(item, grade)
  const missingStage = !current && grade && timing.stages.find(s => (s.start || s.end) &&
    !stageHasEnded(s, now) && !timing.eligibleStages.includes(s))
  const check = missingStage && eligibility(choice ?? item, grade, missingStage)
  const note = data.note || (check ? check.reason : '')
  const conditions = conditionText(item, note ? check ? check.label : fit.label : '')
  const photo = detailPhotos[item.id]
  const profiles = index.get(item.id)?.profiles ?? []
  const sources = [...new Set([item.source, ...(seasonSources[item.id] ?? [])])]
  const portal = seasonRegistrationLinks[item.id]
  const siriusActivity = portal && new URL(portal).hostname === 'my.sirius.online'
  // Sirius hosts the qualifying round, not a later admission-only final.
  const liveRound = siriusActivity && current?.today && current.kind === 'round'
  const sourceTitle = item.id.startsWith('rsosh-') ? 'Официальный перечень' : item.sourceKind === 'directory' ? 'Карточка олимпиады' : 'Сайт организатора'
  const stages = timing.stages.slice().sort((a, b) => (a.start || a.end || '9999-12-31').localeCompare(b.start || b.end || '9999-12-31'))
  // On Sirius a combined registration + qualifying window can outlive a pupil's submission.
  // Keep the original instructions as reference, not as the next personal action.
  const archivedRound = siriusActivity && stages.some(stage => stage.kind === 'round' && stage.end &&
    stages.some(other => other.kind === 'registration' && other.end === stage.end) &&
    (stageHasEnded(stage, now) || stageHandled(item.id, entry, stage, stages)))
  const activity = (data.registration || liveRound) && !data.admission && !archivedRound &&
    data.allowed ? portal : undefined
  const phase = actions.phases.get(item.id)
  const status = data.admission ? (/допуск|приглашени/i.test(data.caption) ? null : 'Только по допуску') :
    data.ended && !data.registration && timing.applied === 'none' && data.caption !== 'Приём завершён' ? 'Приём заявок завершён' : null

  return <article className="orbit-page ex-page ex-detail o-detail" data-fit={fit.state} aria-labelledby="ex-title">
    <button className="ex-back o-back" type="button" onClick={onBack}><ArrowLeft size={17} /> {backText}</button>
    <div className="ex-detail-heading">
      <p className="orbit-kicker">{item.category} · {item.organizer}</p>
      <h1 className={'orbit-title' + (item.title.length > 39 ? ' ex-long-title' : '')} tabIndex={-1} id="ex-title">{item.title}</h1>
    </div>
    <div className="ex-split ex-detail-grid">
      <section className="ex-key" aria-label="Что сейчас важно">
        <hr className="orbit-rule orbit-rule--key" />
        <div className="ex-key-date">
          <div>
            <h2 className="orbit-subhead">{!data.allowed || check ? 'Условия участия' : data.caption}</h2>
            {note && <p className="one-condition">{check ? check.label : fit.label}. {note}</p>}
            {!current && data.unconfirmed && <p className="orbit-meta">{data.label}</p>}
            {phase && <p className="orbit-meta ex-phase">{phase.label} · {phase.origin}</p>}
            {status && status !== data.caption && <p className="orbit-meta">{status}</p>}
          </div>
          {current && <div>
            <time className="orbit-number" dateTime={current.date}>{data.label}</time>
            {data.clock && <span className="orbit-time">{data.clock}</span>}
          </div>}
        </div>
        <p>{archivedRound ? item.description : conditions}</p>
      </section>
      <aside className="ex-detail-commands" aria-label="Действия с возможностью" data-direct={!!activity || undefined}>
        {activity && <a className="orbit-action o-source-button" href={activity} target="_blank" rel="noreferrer">
          {siriusActivity ? 'Открыть в Сириус.Онлайн' : 'К регистрации'} <ArrowUpRight size={17} />
        </a>}
        {item.id === 'lomonosov' && <button className="orbit-action" type="button" onClick={onProfiles}>Выбрать профиль <ArrowRight size={17} /></button>}
        {item.category !== 'Программы' && (item.id !== 'lomonosov' || tracked) &&
          <button type="button" className={'o-track-button ' + (tracked ? 'orbit-quiet tracked' : activity || !data.allowed || check ? 'orbit-quiet' : 'orbit-action')} onClick={() => tracked ? onViewOverview() : onTrack(item.id)}>
            {tracked ? <Check size={18} /> : <Plus size={18} />}
            {tracked ? 'Отслеживается · мои заявки' : 'Отслеживать этапы'}
          </button>}
        <SaveButton item={item} actions={actions} text />
        {!activity && <a className="ex-link o-source-button" href={item.source} target="_blank" rel="noreferrer">
          {sourceTitle} <ArrowUpRight size={17} />
        </a>}
        <p className="orbit-meta">{item.category === 'Программы' ? 'Сохранение не подаёт заявку.' : 'Отметки здесь не подают заявку.'} Условия участия проверь у организатора.</p>
      </aside>
      <section className="ex-detail-body">
        {stages.length > 0 && <>
          <h2 className="orbit-heading">Этапы</h2>
          <ol className="ex-timeline">
            {stages.map(stage => {
              const done = stageHandled(item.id, entry, stage, timing.stages)
              const past = stageHasEnded(stage, now)
              const verdict = eligibility(choice ?? item, grade, stage)
              const limited = grade && verdict.fits !== true
              const active = !done && !past && !limited && !verdict.requiresAdmission && !!stage.start && daysUntil(stage.start, now) <= 0 && entry?.status !== 'finished'
                && (stage.kind !== 'registration' || timing.applied === 'none')
              return <li key={stage.id} data-active={active || undefined} data-past={(past || done) || undefined}>
                <span>{stage.title}
                  {done ? <small><Check size={14} /> Отмечено</small> : active && <small>Сейчас</small>}
                  {limited && verdict.reason !== note ? <small className="one-condition">{verdict.reason}</small> :
                    !done && !past && verdict.requiresAdmission && <small className="one-condition">Проверь допуск</small>}
                </span>
                <span className="orbit-time">{stage.dateLabel}{stage.end && !/\d/.test(stage.dateLabel) && ' · до ' + dateLabel(stage.end)}</span>
              </li>
            })}
          </ol>
        </>}
        <h2 className="orbit-heading">{archivedRound ? 'Условия отбора' : 'Об участии'}</h2>
        <p>{archivedRound ? item.dateNote : item.description}</p>
        <p className="orbit-meta">{item.tags.join(' · ')}</p>
        {profiles.length > 1 && <details className="ex-profiles">
          <summary>Профили · {profiles.length}</summary>
          <ul>{profiles.map((profile, i) => <li key={i}>{profile.title}{profile.level && ' · ' + profile.level + ' уровень'}
            {profile.note && <small>{profile.note}</small>}
            {grade && profileFit.conditionalProfiles.includes(profile.title) && <small>Проверь условия участия</small>}
            {grade && profileFit.unknownProfiles.includes(profile.title) && <small>Класс нужно уточнить</small>}
            {grade && profileFit.ineligibleProfiles.includes(profile.title) && <small>Для другого класса</small>}
            {profile.source && <a href={profile.source} target="_blank" rel="noreferrer">Источник ↗</a>}
          </li>)}</ul>
        </details>}
        {photo && <figure className="ex-photo">
          <img src={sitePath('images/' + photo.src)} loading="lazy" decoding="async" alt="" />
          <figcaption>{photo.credit ? <a href={photo.credit} target="_blank" rel="noreferrer">{photo.caption} ↗</a> : photo.caption}</figcaption>
        </figure>}
      </section>
      <aside className="ex-sources">
        <h2 className="orbit-subhead">Источники</h2>
        <p className="orbit-meta">Проверено {item.checkedAt || checkedAt}</p>
        {sources.map((source, i) => {
          const url = new URL(source)
          const news = /\/news\/(\d+)$/.exec(url.pathname)
          const caption = news ? 'Новость №' + news[1] : /\/schedule\/?$/.test(url.pathname) ? 'Расписание' :
            /\.pdf$/i.test(url.pathname) ? 'Документ PDF' : i === 0 ? sourceTitle : 'Источник ' + (i + 1)
          return <a className="ex-link" key={source} href={source} target="_blank" rel="noreferrer">
            <span>{caption}<small>{url.hostname}</small></span><ArrowUpRight size={15} />
          </a>
        })}
      </aside>
    </div>
  </article>
}

function Direction({ value, onChange }: { value: Route['family']; onChange: (family: Route['family']) => void }) {
  return <label className="ex-choose">
    <select aria-label="Направление" value={value} onChange={event => onChange(event.target.value as Route['family'])}>
      <option value="">Все направления</option>
      {seasonFamilies.map(f => <option key={f.id} value={f.id}>{f.title} · {countByFamily.get(f.id)}</option>)}
    </select>
    <ChevronDown size={16} aria-hidden="true" />
  </label>
}

function hasSearchFilters(route: Route) {
  return !!(route.family || route.open || route.category !== 'Все' || route.query)
}

const clearedFilters: Partial<Route> = { family: '', open: false, category: 'Все', query: '', saved: false }

function Filters({ route, onFilter, count }: { route: Route; onFilter: (params: Partial<Route>) => void; count: number }) {
  const hasFilters = hasSearchFilters(route) || route.saved
  const topic = !route.family && !route.saved && !route.open && route.category === 'Все' &&
    seasonFamilies.find(f => f.title.toLocaleLowerCase('ru') === route.query.trim().toLocaleLowerCase('ru'))
  const extra = topic && catalog.every(row => row.familyIds.includes(topic.id) || !matchesSeasonQuery(route.query, row))
    ? (countByFamily.get(topic.id) ?? 0) - count : 0
  return <>
    <div className="ex-filters">
      <Direction value={route.family} onChange={family => onFilter({ family })} />
      <label className="ex-choose">
        <select aria-label="Тип возможности" value={route.category} onChange={event => onFilter({ category: event.target.value as Category })}>
          {categories.map(category => <option key={category} value={category}>{category === 'Все' ? 'Все типы' : category}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      <button type="button" className="ex-open-filter" aria-pressed={route.open} onClick={() => onFilter({ open: !route.open })}>
        <span>{route.open && <Check size={14} />}</span>Идёт приём
      </button>
      <label className="ex-choose ex-sort">
        <select aria-label="Сортировка возможностей" value={route.sort} onChange={event => onFilter({ sort: event.target.value as Route['sort'] })}>
          <option value="date">По сроку</option><option value="name">По названию</option>
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
    </div>
    {count > 0 && <div className="ex-filter-summary">
      <span className="orbit-meta" role="status">Найдено: {count}</span>
      {topic && extra > 0 ? <button className="ex-clear" type="button" aria-label={'Всё направление «' + topic.title + '»: ' + (count + extra)}
        onClick={() => onFilter({ query: '', family: topic.id })}>+{extra} по теме <ArrowRight size={14} /></button>
        : hasFilters && <button className="ex-clear" type="button" onClick={() => onFilter(clearedFilters)}>Сбросить <X size={14} /></button>}
      <div className="ex-layout" role="group" aria-label="Вид списка">
        <button type="button" className="orbit-icon" aria-label="Списком" title="Списком" aria-pressed={route.layout === 'list'} onClick={() => onFilter({ layout: 'list' })}><List size={19} /></button>
        <button type="button" className="orbit-icon" aria-label="Карточками" title="Карточками" aria-pressed={route.layout === 'grid'} onClick={() => onFilter({ layout: 'grid' })}><Grid2X2 size={17} /></button>
        <button type="button" className="ex-compare-switch" aria-label="Сравнить" title="Сравнить две возможности" aria-pressed={route.layout === 'compare'}
          disabled={count < 2 && route.layout !== 'compare'} onClick={() => onFilter({ layout: route.layout === 'compare' ? 'list' : 'compare' })}>
          <Columns2 size={18} /><span>Сравнить</span>
        </button>
      </div>
    </div>}
  </>
}

const campus = [
  { rank: 1, title: 'МГУ', image: 'msu-1.jpg' },
  { rank: 4, title: 'СПбГУ', image: 'spbu-1.jpg' },
  { rank: 6, title: 'НИУ ВШЭ', image: 'hse-1.jpg' },
]
export default function Opportunities({ grade, audience, dismissedIds, savedIds, onSave, initialItemId, participation, trackedIds, onTrack, onViewOverview }: Props) {
  const { route, page, visit, refine, back, remember } = useExplore(initialItemId)
  const [picked, setPicked] = useState('')
  const now = useMinuteClock()
  const feed = route.view === 'feed'
  const entries = useMemo(() => new Map(participation?.map(entry => [entry.id, entry])), [participation])
  // A direction filter must also narrow its profiles (not just the title).
  // The unfiltered catalogue keeps every public event, regardless of grade.
  const scope = useMemo(() => route.family ? new Map(seasonForFamilies([route.family]).map(m => [m.id, m])) : undefined, [route.family])
  const allRows = useMemo(() => catalog.map(match => catalogRow(scope?.get(match.id) ??
    (feed && audience?.get(match.id) || match), now, grade, entries.get(match.id))), [now, grade, entries, scope, feed, audience])
  const openRows = useMemo(() => allRows.filter(row => row.data.registration).sort(byDate), [allRows])
  const picks = openRows.filter(row => row.data.allowed && !row.data.admission && !dismissedIds?.includes(row.match.id))
  const rows = useMemo(() => {
    if (route.view !== 'catalog') return []
    const pool = route.saved ? allRows.concat(legacy.map(match => catalogRow(match, now, grade, entries.get(match.id)))) : allRows
    return pool.filter(({ match, data }) => (!route.saved || savedIds.includes(match.id)) &&
      (!route.open || data.registration) &&
      (!route.profilesOfMsu || match.id.startsWith('lomonosov-')) &&
      (route.category === 'Все' || match.opportunity.category === route.category) &&
      (!route.family || match.familyIds.includes(route.family)) &&
      matchesSeasonQuery(route.query, match)
    ).sort(route.sort === 'name' ? byName : byDate)
  }, [allRows, entries, grade, now, route, savedIds])
  const phases = useMemo(() => new Map(participation?.map(entry => [entry.id, getEntryPhase(entry)])), [participation])
  const actions: RowActions = {
    savedIds, trackedIds, phases,
    onSave: id => { setPicked(savedIds.includes(id) ? '' : id); onSave(id) },
    onOpen: item => { setPicked(''); visit({ ...route, view: 'detail', id: item.id }) },
  }
  function browse(params: Partial<Route> = {}, focus = '') {
    setPicked('')
    visit({ ...defaults, view: 'catalog', ...params }, focus)
  }
  function filter(params: Partial<Route>) {
    setPicked('')
    if (feed) browse(params, 'ex-search')
    else refine({ ...params, previous: route.previous, profilesOfMsu: route.profilesOfMsu && params.query === undefined })
  }
  function universities(rank = 0, query = '') {
    visit({ ...defaults, view: 'universities', rank, universityQuery: query })
  }
  const item = itemById.get(route.id)
  const backNames: Record<string, string> = { 'Главное': 'На главную', 'Весь сезон': 'К расписанию', 'Мои заявки': 'К заявкам', 'Календарь': 'К календарю' }
  const backText = route.previous === 'catalog' ? 'К списку' : route.previous === 'college' ? 'К вузу' :
    backNames[history.state?.fromSection] || (history.state?.fromSection ? 'Назад' : 'К возможностям')
  const heading = route.saved ? 'Сохранённое' : 'Возможности'
  const matchedUniversities = route.query.trim().length > 1 ? universityMatches(route.query) : []
  const sceneValue = route.family ? seasonFamilies.findIndex(f => f.id === route.family) + 1 : categories.indexOf(route.category)
  const currentCount = feed ? openRows.length : rows.length
  const sceneRevision = [route.view, sceneValue, route.saved, route.open, route.query.length, route.layout, route.sort, picked, savedIds.length].join(':')
  return <div ref={page} className="ex-workspace">
    {route.view === 'universities' ? <RaexUniversities rank={route.rank} onBack={back} previous={route.previous}
      universityQuery={route.universityQuery} onlyFavorites={route.onlyFavorites} onFilter={refine}
      onRankChange={rank => visit({ ...route, rank })} onOpen={actions.onOpen} />
    : route.view === 'detail' && item ? <Detail item={item} grade={grade} backText={backText} onBack={back} now={now}
      entry={entries.get(item.id)} actions={actions}
      choice={scope?.get(item.id) ?? (route.previous === 'catalog' ? index.get(item.id) : audience?.get(item.id))}
      onProfiles={() => browse({ query: 'Ломоносов', profilesOfMsu: true })}
      onTrack={onTrack} onViewOverview={() => { remember(); onViewOverview() }} />
    : <section className={'orbit-page ex-page ' + (feed ? 'ex-feed o-feed' : 'ex-catalog o-catalog')} aria-labelledby="ex-title">
      <header className="ex-intro">
        <div className="ex-intro-title">
          {feed ? <p className="orbit-kicker">Сезон 2026/27</p>
            : <button className="ex-back o-back" type="button" onClick={back}><ArrowLeft size={17} /> {route.previous === 'detail' ? 'К карточке' : 'К подборкам'}</button>}
          <h1 className="orbit-title" id="ex-title" tabIndex={-1}>{heading}</h1>
          <button type="button" className="ex-marked" id="ex-saved" aria-pressed={route.saved}
            onClick={() => feed ? browse({ saved: true }) : filter({ saved: !route.saved })}>
            <Bookmark size={18} fill={route.saved ? 'currentColor' : 'none'} strokeWidth={1.75} />
            {route.saved && hasSearchFilters(route) ? 'Искать во всём каталоге' :
              <>{route.saved ? 'Все возможности' : 'Сохранённое'} <span>{route.saved ? catalog.length : savedIds.length}</span></>}
          </button>
        </div>
        <div className="ex-lens">
          <LiveObject kind="opportunities" value={sceneValue} count={currentCount} revision={sceneRevision} completed={!!picked} />
        </div>
        <form className="ex-query" role="search" onSubmit={event => {
          event.preventDefault()
          if (feed) browse({}, 'ex-search')
          else document.getElementById('ex-search')?.blur()
        }}>
          <Search size={22} strokeWidth={1.7} aria-hidden="true" />
          <input id="ex-search" aria-label="Поиск возможностей" autoComplete="off" enterKeyHint="search" placeholder="Предмет, название или вуз"
            value={route.query} onChange={event => filter({ query: event.target.value })} />
          {route.query && <button className="orbit-icon" type="button" aria-label="Очистить поиск" onClick={() => {
            filter({ query: '' }); document.getElementById('ex-search')?.focus()
          }}><X size={18} /></button>}
          {feed && <button className="orbit-action ex-submit" type="submit" aria-label="Открыть поиск"><ArrowRight size={22} /></button>}
        </form>
      </header>

      {feed ? <>
        <nav className="campus-portals" aria-label="Разделы возможностей">
          <button className="o-everything" id="ex-catalog" type="button" onClick={() => browse()}>
            <span className="portal-eyebrow">{catalog.length} в каталоге <ArrowUpRight size={21}/></span>
            <strong>Каталог</strong>
            <span className="portal-sub">Олимпиады, конкурсы и гранты</span>
            <span className="portal-tabs" aria-hidden="true"><i/><i/><i/></span>
          </button>
          <button className="raex-entry-head" id="ex-universities" type="button" onClick={() => universities()}>
            <span className="portal-eyebrow">RAEX · 2026 <ArrowUpRight size={21}/></span>
            <strong>Топ-100 вузов</strong>
            <span className="portal-sub">Рейтинг, олимпиады и льготы</span>
          </button>
        </nav>

        <div className="ex-split ex-feed-body">
          <section aria-labelledby="ex-open-label">
            <div className="ex-section-title">
              <h2 className="orbit-heading" id="ex-open-label">{openRows.length ? 'Идёт приём' : 'Регистрация'}</h2>
              {openRows.length > 0 && <button type="button" className="ex-link" id="ex-all-open" onClick={() => browse({ open: true })}>Все {openRows.length} <ArrowRight size={17} /></button>}
            </div>
            {picks.length ? <Results rows={picks.slice(0, 5)} actions={actions} compact />
              : <div className="ex-empty"><p>{openRows.length ? 'Пока нет подходящих открытых регистраций. Все условия есть в каталоге.' :
                  'Сейчас нет подтверждённых открытых регистраций.'}</p>
                  <button type="button" className="orbit-quiet" onClick={() => browse()}>Проверить даты <ArrowRight size={17} /></button></div>}
          </section>
          <aside className="ex-collections">
            <div className="ex-section-title"><h2 className="orbit-heading">Подборки</h2></div>
            <Direction value="" onChange={family => browse({ family })} />
            <div className="ex-categories">
              {categories.slice(1).map(category => {
                const count = catalog.filter(match => match.opportunity.category === category).length
                return <button key={category} type="button" id={'ex-category-' + category} onClick={() => browse({ category })}>
                  {category}<span className="orbit-time">{count || 'Пока нет'}</span><ArrowUpRight size={16} />
                </button>
              })}
            </div>
            <div className="ex-postcards" role="group" aria-label="Вузы и их олимпиады">
              {campus.map(u => <button key={u.rank} type="button" id={'ex-campus-' + u.rank} onClick={() => universities(u.rank)}>
                <img alt="" src={sitePath('images/campus/' + u.image)} loading="lazy" decoding="async" />{u.title}
              </button>)}
            </div>
            <a className="ex-photo-note" href={sitePath('images/campus/credits.json')} target="_blank" rel="noreferrer">Фотографии и авторы ↗</a>
          </aside>
        </div>
      </> : <>
        <Filters route={route} onFilter={filter} count={rows.length} />
        {matchedUniversities.length > 0 && <button type="button" id="ex-matched-schools" className="ex-matched-schools" onClick={() => universities(0, route.query)}>
          Совпадения в топ-100 вузов: {matchedUniversities.length} <ArrowRight size={16} />
        </button>}
        {rows.length ? route.layout === 'compare' ? <Compare rows={rows} pair={route.pair} onPair={pair => filter({ pair })} actions={actions} />
          : <Results rows={rows} actions={actions} grid={route.layout === 'grid'} />
          : <div className="ex-empty" role="status">
            <h2 className="orbit-heading">{route.saved && !savedIds.length ? 'Пока нет сохранённых' : route.category === 'Гранты' ? 'Пока нет проверенных грантов' : route.saved ? 'В сохранённом совпадений нет' : 'Совпадений нет'}</h2>
            <p>{route.saved && !savedIds.length ? 'Нажимай закладку в списке, чтобы вернуться к интересным вариантам.' : 'Попробуй другой запрос или сбрось фильтры.'}</p>
            <button type="button" className="orbit-quiet" onClick={() => filter(clearedFilters)}>Весь каталог без фильтров <ArrowRight size={16} /></button>
          </div>}
      </>}
    </section>}
  </div>
}
