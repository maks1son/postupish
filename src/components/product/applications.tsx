import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Mail, PenLine, Plus, Search, X } from 'lucide-react'
import { opportunities, type Opportunity } from './opportunities-data'
import { calendarDay, daysUntil, schedules, type Participation } from './season-data'
import { shiftedCutoff, useMinuteClock } from './desk-clock'
import { applicationPhaseOptions, evidenceOrigin, getEntryPhase, type ApplicationPhaseOption } from './application-phase'
import { seasonTiming } from './season-status'
import { eligibility } from './season-eligibility'
import { canAutoTrack, type SeasonAudience } from './season-audience'
import '@/styles/one-deadlines.css'
import { familiesForInterests, seasonForFamilies } from './season-taxonomy'
import { trackingProviders } from './tracking-providers'
import { verifiedTracking } from './tracking-state'
import GmailConnection, { type GmailSync } from './gmail-sync'
import { LiveObject } from './orbit/live-object'

export { applicationPhaseOptions, type ApplicationPhaseOption } from './application-phase'

type Props = {
  interests?: string[]
  audience?: SeasonAudience
  dismissedIds?: readonly string[]
  grade?: string
  gmailSync: GmailSync
  participation: Participation[]
  onUpdate: (id: string, changes: Partial<Participation>) => void
  onRemove: (id: string) => void
  onExplore: () => void
  onOpen: (id: string) => void
  onCalendar?: (date?: string, event?: string) => void
}

const byId = new Map(opportunities.map(item => [item.id, item]))
const filters = [['all', 'Все'], ['current', 'В процессе'], ['results', 'Результаты']] as const
type Filter = (typeof filters)[number][0]
const dayMonth = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const closeTime = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' })

function milestoneTime(date: string, cutoff?: string) {
  const close = cutoff?.slice(0, 10) === date && Number.isFinite(Date.parse(cutoff)) ? Date.parse(cutoff) : Infinity
  const shift = Number.isFinite(close) ? shiftedCutoff(Date.parse(date), cutoff) : undefined
  return { time: close, clock: Number.isFinite(close) ? closeTime.format(close) + ' МСК' : '', shift }
}

function openSuggestions(interests: string[], grade: string, now: Date, audience?: SeasonAudience, dismissedIds: readonly string[] = []) {
  const relevant = audience ? Array.from(audience.values()) : seasonForFamilies(familiesForInterests(interests))
  return relevant.flatMap(match => {
    const item = match.opportunity
    if (dismissedIds.includes(item.id) || !canAutoTrack(match, grade)) return []
    const fit = eligibility(match, grade)
    const window = seasonTiming(match, undefined, now, grade).milestones.find(m => m.registration && !m.requiresAdmission)
    if (!window) return []
    return [{ item, window, gradeLabel: fit.label, ...milestoneTime(window.date, window.closesAt) }]
  }).sort((a, b) => a.window.date.localeCompare(b.window.date) || a.time - b.time).slice(0, 3)
}

function applicationRow(item: Opportunity, entry: Participation, now: Date, grade: string, audience?: SeasonAudience) {
  const phase = getEntryPhase(entry)
  const finished = phase.id === 'results' || phase.id === 'finished'
  const choice = audience?.get(entry.id)
  const assessment = eligibility(choice ?? item, grade)
  const timing = seasonTiming(choice ?? entry.id, entry, now, grade)
  // Older manual marks are still readable if the profile or the rules change.
  // Never invent an invitation or call an excluded stage a missing date.
  const excluded = grade && assessment.fits !== true ? assessment :
    grade && !timing.upcoming ? timing.stages
      .filter(s => s.start || s.end).filter(s => daysUntil(s.end ?? s.start!, now) >= 0)
      .map(s => eligibility(choice ?? item, grade, s)).find(fit => fit.fits !== true) : undefined
  const note = excluded ? excluded.label + '. ' + excluded.reason :
    grade && assessment.reason && !assessment.requiresAdmission ? assessment.label + '. ' + assessment.reason : ''
  const next = timing.upcoming
  const gap = next ? daysUntil(next.date, now) : Infinity
  const sameDay = timing.milestones.filter(m => m.date === next?.date)
  // Some subjects require BOTH a registration and a qualifying submission that day.
  const paired = sameDay.some(m => m.registration) && sameDay.some(m => m.kind === 'round' && m.today)
    && sameDay.every(m => m.closesAt === next?.closesAt)
  const caption = paired ? 'Подача и отбор' : next?.caption
  const { time, clock, shift } = milestoneTime(next?.date ?? '', next?.closesAt)
  const day = !next ? '' : gap === 0 ? 'Сегодня' : gap === 1 && !shift ? 'Завтра' : dayMonth.format(Date.parse(next.date))
  const date = clock ? day + ' до ' + clock : day
  return {
    item, entry, phase, finished, next, date, caption, gap, time, shift, note, assessment,
    fallback: excluded ? '' : finished ? 'Нет новых дат' : timing.status === 'closed' ? 'Известные даты прошли' : 'Даты уточняются',
    search: [item.title, item.organizer, item.mark, phase.label, caption, ...item.tags].join(' ').toLocaleLowerCase('ru'),
  }
}
type Row = ReturnType<typeof applicationRow>

type DialogProps = {
  row: Row
  removing: boolean
  onClose: () => void
  onConfirmRemove: (value: boolean) => void
  onRemove: () => void
  onMark: (option: ApplicationPhaseOption) => void
}

function PhaseDialog({ row, removing, onClose, onConfirmRemove, onRemove, onMark }: DialogProps) {
  const { item, phase, entry } = row
  const dialog = useRef<HTMLDialogElement>(null)
  const selected = Math.max(0, applicationPhaseOptions.findIndex(o => o.id === phase.id))
  const [cursor, setCursor] = useState(selected)
  const previousEvidence = !phase.evidence && verifiedTracking(entry).evidence
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    el.showModal()
    return () => { el.close(); document.body.style.overflow = overflow }
  }, [])
  useEffect(() => {
    dialog.current?.querySelector<HTMLButtonElement>('.orb-phase-close')?.focus({ preventScroll: true })
  }, [removing])
  function moveOption(e: KeyboardEvent<HTMLDivElement>) {
    const last = applicationPhaseOptions.length - 1
    const dest = e.key === 'Home' ? 0 : e.key === 'End' ? last
      : ['ArrowDown', 'ArrowRight'].includes(e.key) ? (cursor + 1) % (last + 1)
      : ['ArrowUp', 'ArrowLeft'].includes(e.key) ? (cursor || last + 1) - 1 : -1
    if (dest < 0) return
    e.preventDefault()
    setCursor(dest)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[dest]?.focus()
  }
  return <dialog ref={dialog} className="orb-phase-dialog" role="dialog" aria-modal="true"
    aria-labelledby="phase-dialog-title" aria-describedby="phase-instruction"
    onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="orb-phase-sheet">
      <header>
        <div>
          <p className="orbit-kicker">{removing ? 'Снять с отслеживания?' : phase.locked ? 'Статус участия' : 'Твоя отметка'}</p>
          <h2 className="orbit-heading" id="phase-dialog-title">{item.title}</h2>
        </div>
        <button type="button" className="orbit-icon orb-phase-close" onClick={onClose} aria-label="Закрыть окно выбора этапа"><X size={21} /></button>
      </header>
      {removing ? <>
        <p id="phase-instruction">Заявка и личные отметки исчезнут из твоего списка. Это не отменит регистрацию у организатора.</p>
        <footer>
          <button type="button" className="orbit-quiet" onClick={() => onConfirmRemove(false)}>Отмена</button>
          <button type="button" className="orbit-action" onClick={onRemove}>Перестать отслеживать</button>
        </footer>
      </> : <>
        {phase.evidence && <div className="orb-phase-proof">
          <p className="orbit-meta">{evidenceOrigin(phase.evidence.source)}</p>
          <strong>{phase.label}</strong>
          {phase.note && <p>{phase.note}</p>}
        </div>}
        {previousEvidence && <p className="orbit-meta">{evidenceOrigin(previousEvidence.source)}: личный кабинет создан.</p>}
        <p id="phase-instruction">{phase.locked
          ? 'Статус получен при синхронизации. Ручная отметка его не заменяет.'
          : 'Выбери этап. Это личная отметка, а не подтверждение организатора.'}</p>
        {!phase.locked && <div className="orb-phase-list" role="radiogroup" aria-label="Этапы олимпиады" onKeyDown={moveOption}>
          {applicationPhaseOptions.map((option, i) => <button key={option.id} type="button" className="a-phase-option-card"
            role="radio" aria-checked={phase.id === option.id} tabIndex={cursor === i ? 0 : -1} onFocus={() => setCursor(i)}
            onClick={() => onMark(option)}>
            <span className="orb-phase-dot" aria-hidden="true">{phase.id === option.id && <Check size={14} strokeWidth={3} />}</span>
            <span>{option.title}<small>{option.note}</small></span>
          </button>)}
        </div>}
        <footer>
          <button type="button" className="a-untrack" aria-label={'Перестать отслеживать: ' + item.title}
            onClick={() => onConfirmRemove(true)}>Перестать отслеживать</button>
          <button type="button" className="orbit-quiet" onClick={onClose}>Закрыть</button>
        </footer>
      </>}
    </div>
  </dialog>
}

export default function Applications({ gmailSync, participation, onExplore, onOpen, onRemove, onUpdate, onCalendar, interests = [], grade = '', audience, dismissedIds }: Props) {
  const saved = history.state?.applications
  const [filter, setFilter] = useState<Filter>(() => filters.some(([id]) => id === saved?.filter) ? saved.filter : 'all')
  const [query, setQuery] = useState(() => typeof saved?.query === 'string' ? saved.query as string : '')
  const [editingId, setEditingId] = useState<string>()
  const [removing, setRemoving] = useState(false)
  const [showMail, setShowMail] = useState(() => new URLSearchParams(location.search).has('gmail') || new URLSearchParams(location.hash.slice(1)).has('gmail'))
  const [lastAction, setLastAction] = useState({ revision: 0, id: '', completed: false, announcement: '' })
  const [notice, setNotice] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const search = useRef<HTMLInputElement>(null)
  const now = useMinuteClock()
  const rows = useMemo(() => participation.flatMap(entry => {
    const item = byId.get(entry.id)
    return item ? [applicationRow(item, entry, now, grade, audience)] : []
  }).sort((a, b) => a.gap - b.gap || a.time - b.time || Number(a.finished) - Number(b.finished)), [participation, now, grade, audience])
  const suggestions = useMemo(() => rows.length ? [] : openSuggestions(interests, grade, now, audience, dismissedIds), [rows.length, interests, grade, now, audience, dismissedIds])
  const normalized = query.trim().toLocaleLowerCase('ru')
  const matches = rows.filter(r => r.search.includes(normalized))
  const current = matches.filter(r => !r.finished)
  const results = matches.filter(r => r.finished)
  const shown = { all: matches, current, results }
  const editing = rows.find(r => r.entry.id === editingId)
  const mailError = gmailSync.error || gmailSync.state?.error
  const mailLabel = mailError ? 'Ошибка Gmail' : gmailSync.availability === 'loading' ? 'Проверяем Gmail'
    : gmailSync.availability === 'unavailable' ? 'Gmail недоступен' : gmailSync.state?.connected ? 'Gmail подключён' : 'Gmail не подключён'
  const mailToggle = <button type="button" className="orb-desk-link orb-mail-trigger" aria-expanded={showMail} aria-controls="app-mail"
    data-issue={!!mailError || undefined} onClick={() => { setNotice(false); setShowMail(open => !open) }}>
    <Mail size={17} aria-hidden="true" /> {mailLabel} <ChevronDown size={16} aria-hidden="true" />
  </button>

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    history.replaceState({ ...history.state, applications: { filter, query } }, '')
  }, [filter, query])
  useEffect(() => { if (mailError) setShowMail(true) }, [mailError])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(false), 4000)
    return () => clearTimeout(timer)
  }, [notice, lastAction.revision])

  function finishDialog(changed = false) {
    // The date sort can move an updated row months down the page. Keep the
    // student's reading position, focusing the replacement row in that case.
    const trigger = opener.current
    const row = trigger?.closest('article')
    const list = row?.parentElement
    const index = row && list ? Array.from(list.children).indexOf(row) : -1
    const scrollY = window.scrollY
    opener.current = null
    setEditingId(undefined)
    setRemoving(false)
    requestAnimationFrame(() => {
      if (!heading.current || document.querySelector('dialog[open]')) return
      if (changed) window.scrollTo({ top: scrollY, behavior: 'instant' })
      const rect = trigger?.isConnected ? trigger.getBoundingClientRect() : undefined
      const visible = rect && rect.top < window.innerHeight && rect.bottom > 54
      const nearby = list?.isConnected ? list.children[Math.min(index, list.children.length - 1)] : null
      const next = changed && !visible ? nearby?.querySelector<HTMLButtonElement>('.a-card') : trigger
      const target = next?.isConnected ? next : search.current ?? heading.current
      target.focus({ preventScroll: true })
      if (changed) setNotice(!visible)
    })
  }
  function mark(row: Row, option: ApplicationPhaseOption) {
    if (row.phase.locked) return
    const stages = { ...row.entry.stages }
    if (option.id === 'documents') delete stages.registration
    else stages.registration = 'done'
    // Carry a unique submission into waiting, without overwriting independent
    // stage marks. A correction to any other phase clears only this link.
    let submittedRound: string | undefined
    if (option.id === 'waiting-results') {
      if (row.entry.applicationPhase === 'round') {
        const rounds = schedules[row.entry.id]?.filter(stage => stage.kind === 'round')
        if (rounds?.length === 1) submittedRound = rounds[0].id
      } else if (row.entry.applicationPhase === 'waiting-results') {
        submittedRound = row.entry.submittedRound
      }
    }
    onUpdate(row.entry.id, { applicationPhase: option.id, status: option.status, stages, submittedRound })
    const completed = ['registration', 'round', 'results', 'finished'].includes(option.id)
    setLastAction(last => ({ revision: last.revision + 1, id: row.entry.id, completed, announcement: row.item.title + ': ' + option.badge + '. Твоя отметка.' }))
    finishDialog(true)
  }
  function remove(row: Row) {
    onRemove(row.entry.id)
    setLastAction(last => ({ revision: last.revision + 1, id: '', completed: false, announcement: row.item.title + ': отслеживание выключено.' }))
    finishDialog(true)
  }
  function selectFilter(next: Filter) {
    setFilter(next)
    setLastAction(last => ({ ...last, id: '' }))
  }
  return <section className="orbit-page orb-ledger" data-empty={!rows.length || undefined}>
    <header className="orb-desk-head">
      <div className="orb-desk-titles">
        <h1 className="orbit-title" ref={heading} tabIndex={-1}>Мои заявки</h1>
        {!rows.length && <p className="orbit-deck">Нажми «Отслеживать» в карточке олимпиады. Даты появятся в календаре, а здесь можно будет отмечать этапы.</p>}
        <div className="orb-ledger-actions">
          <button type="button" className="orbit-action a-add" onClick={onExplore}>
            <Plus size={17} aria-hidden="true" />Выбрать олимпиаду
          </button>
          {!rows.length && mailToggle}
          {onCalendar && rows.length > 0 && <button type="button" className="orb-desk-link" data-return="calendar" onClick={() => onCalendar()}>
            Мой календарь <ArrowRight size={17} aria-hidden="true" />
          </button>}
        </div>
      </div>
      <div className="orb-desk-object">
        <LiveObject kind="applications" value={filters.findIndex(([id]) => id === filter)}
          count={shown[filter].length} revision={lastAction.revision} completed={lastAction.id ? lastAction.completed : filter === 'results' && !!results.length} />
      </div>
    </header>
    {!!rows.length && <div className="orb-desk-tools">
      <div className="orb-desk-tabs" role="group" aria-label="Фильтр заявок">
        {filters.map(([id, title]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => selectFilter(id)}>
          {title} <span>{shown[id].length}</span>
        </button>)}
      </div>
      <div className="orb-ledger-tools">
        <label className="orb-desk-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Поиск заявок" placeholder="Поиск заявок" ref={search} value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        {mailToggle}
      </div>
    </div>}
    <div id="app-mail" hidden={!showMail}><GmailConnection sync={gmailSync} /></div>
    <div role="status" className={notice && !editing ? 'orb-ledger-notice' : 'orbit-sr'}>{lastAction.announcement}</div>
    {!rows.length ? !!suggestions.length && <section className="orb-picks">
      <h2 className="orbit-heading">По твоим предметам</h2>
      <p className="orbit-meta">Идёт приём заявок</p>
      {suggestions.map(({ item, window, gradeLabel, clock, shift }) =>
        <button type="button" key={item.id} data-opportunity={item.id} data-return="detail" data-deadline={daysUntil(window.date, now) <= 0 || shift?.localDay === calendarDay(now) || undefined} onClick={() => onOpen(item.id)}>
          <span className="orbit-subhead">{item.title}</span>
          <span className="orbit-meta">{gradeLabel.replace(/\.$/, '')}</span>
          <time className="orbit-time" dateTime={window.date}>
            До {dayMonth.format(Date.parse(window.date))}{clock && ' · ' + clock}
            {shift && <span className="orb-ledger-local">У тебя: {shift.short}</span>}
          </time>
          <ArrowRight size={19} aria-hidden="true" />
        </button>)}
    </section> : shown[filter].length ? <div className="orb-ledger-list">
      <div className="orb-ledger-columns orbit-kicker" aria-hidden="true">
        <span>Возможность</span><span>Ближайшая дата ↓</span><span>Статус</span>
      </div>
      {shown[filter].map(row => {
        const { item, entry, phase, next, date, caption, gap, shift, fallback } = row
        const checkMail = phase.id === 'documents' && !phase.evidence && trackingProviders.some(p => p.id === entry.id)
          && gmailSync.state?.connected && !mailError
        const source = item.sourceKind === 'directory' ? 'Перечень' : phase.id === 'results' ? 'Результаты' : 'Сайт организатора'
        const when = <>{next ? <>
          <time className="orbit-time" dateTime={next.date}>{date}</time>
          {shift && <span className="orb-ledger-local orbit-time">У тебя: {shift.short}</span>}
          <span>{caption}</span>
        </> : fallback && <span>{fallback}</span>}
          {row.note && <span className="one-condition">{row.note}</span>}
        </>
        return <article className="orb-ledger-entry" key={item.id} data-opportunity={item.id}
          data-fit={row.assessment.state} data-deadline={!next?.requiresAdmission && (gap <= 0 || shift?.localDay === calendarDay(now)) || undefined} data-saved={lastAction.id === item.id || undefined}>
          <div className="orb-ledger-identity">
            <h2 className="orbit-subhead"><button type="button" data-return="detail" aria-label={'Открыть карточку: ' + item.title} onClick={() => onOpen(item.id)}>
              {item.title}<ArrowRight size={16} aria-hidden="true" />
            </button></h2>
            <a href={item.source} rel="noreferrer" target="_blank" aria-label={source + ': ' + item.title} title={item.organizer}>
              <span>{source}</span> <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
          {next && onCalendar ? <button type="button" className="orb-ledger-date" data-return="date" title="Открыть в календаре"
            aria-label={item.title + ': в календарь, ' + caption + ', ' + next.label + (shift ? '. У тебя: ' + shift.label : '')}
            onClick={() => onCalendar(next.date, item.id)}>
            {when}
          </button> : <div className="orb-ledger-date">{when}</div>}
          <button type="button" className="a-card orb-ledger-status" aria-haspopup="dialog"
            onClick={event => { opener.current = event.currentTarget; setNotice(false); setEditingId(item.id) }}>
            <span className="orbit-sr">{item.title}. {phase.locked ? 'Показать статус' : 'Изменить этап участия'}: </span>
            <strong>{phase.label}{phase.locked ? <ChevronDown size={16} aria-hidden="true" /> : <PenLine size={14} aria-hidden="true" />}</strong>
            <span>{checkMail ? 'Проверяем письма' : phase.origin}</span>
          </button>
        </article>
      })}
    </div> : <div className="orb-desk-empty">
      <h2 className="orbit-heading">{normalized ? 'Ничего не нашлось' : filter === 'results' ? 'Результатов пока нет' : 'В работе пока ничего нет'}</h2>
      <p className="orbit-deck">{normalized ? 'Проверь название, предмет или организатора.' : 'Можно посмотреть все заявки или добавить новую.'}</p>
      <button type="button" className="orb-desk-link" onClick={() => { selectFilter('all'); setQuery(''); search.current?.focus() }}>
        Все заявки <ArrowRight size={16} />
      </button>
    </div>}
    {editing && <PhaseDialog row={editing} removing={removing} onConfirmRemove={setRemoving} onClose={() => finishDialog()}
      onRemove={() => remove(editing)} onMark={option => mark(editing, option)} />}
  </section>
}
