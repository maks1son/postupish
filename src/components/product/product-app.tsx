import UniversityPicker from './university-picker'
import { useMinuteClock } from './desk-clock'
import { dateText } from './orbit/personal-day'
import { readUniversityIds } from './universities'
import { sitePath } from '@/lib/site-path'
import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Bell, CalendarDays, Check, FileText, House, Layers, LayoutGrid, Menu, Pencil, Plus, Route, Sparkles, Star, UserRound, X } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import '@/styles/product.css'
import Opportunities from './opportunities'
import Overview from './overview'
import Applications from './applications'
import CalendarView from './calendar'
import RecordsPage from './records'
import ProfilePage from './profile'
import { PostupishPlusModal } from './postupish-plus-modal'
import { readDevPremium, writeDevPremium } from '@/lib/dev-mode'
import { useGmailSync } from './gmail-sync'
import { readParticipation, type Participation } from './season-data'
import { effectiveEntry } from './tracking-state'
import { opportunities } from './opportunities-data'
import { readSeasonFamilies, SEASON_SUBSCRIPTIONS_KEY } from './season-preferences'
import { seasonTiming } from './season-status'
import { canAutoTrack, resolveAudience, type SeasonAudience } from './season-audience'
import { seasonFamilies, seasonForFamilies, type SeasonFamilyId } from './season-taxonomy'

import './orbit/styles'
import { LiveObject } from './orbit/live-object'
import { useSectionMotion } from './orbit/transitions'
import { InterestChoices } from './orbit/interest-choices'
import { screen } from './orbit/screen'
import { readingPosition } from './orbit/reading-position'
import { workspaceFrom, workspaceKey, writeWorkspaceChanges, type Profile, type Workspace } from './orbit/workspace'

const SeasonPage = screen(() => import('./season-page'), <p role="status" className="orbit-loading">Открываем сезон…</p>)

type Section = 'Главное' | 'Возможности' | 'Весь сезон' | 'Подготовка' | 'Мои заявки' | 'Календарь' | 'Портфолио' | 'Документы' | 'Мой профиль'
export type { Profile } from './orbit/workspace'
const sections: Section[] = ['Главное', 'Возможности', 'Весь сезон', 'Подготовка', 'Мои заявки', 'Календарь', 'Портфолио', 'Документы', 'Мой профиль']
function opportunityFromUrl(): string | null {
  const id = new URLSearchParams(window.location.hash.slice(1)).get('opportunity')
  return opportunities.some(item => item.id === id) ? id : null
}
function sectionFromUrl(): Section {
  if (opportunityFromUrl()) return 'Возможности'
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const section = (hash.get('section') ?? params.get('section')) as Section
  if (String(section) === 'Обзор') return 'Главное'
  if (!section && seasonFamilies.some(f => f.id === hash.get('world'))) return 'Весь сезон'
  return sections.includes(section) ? section : params.has('gmail') ? 'Мои заявки' : 'Главное'
}
// A link opened while the calendar is already mounted may point to a different
// day. Scope its local state and the scroll-restoration observer to that link.
function calendarAddress() {
  const hash = new URLSearchParams(location.hash.slice(1))
  const query = new URLSearchParams(location.search)
  const target = new URLSearchParams()
  for (const key of ['date', 'event', 'tracked']) {
    const value = hash.get(key) ?? (!hash.has('section') && query.get('section') === 'Календарь' ? query.get(key) : null)
    if (value !== null) target.set(key, value)
  }
  return target.toString()
}
// Only public family IDs can cross a detail/calendar boundary. A search,
// private label or explicit choice of application status never travels here.
function routeFamilies(value: unknown): SeasonFamilyId[] {
  return Array.isArray(value) ? seasonFamilies.map(f => f.id).filter(id => value.includes(id)) : []
}
// Only app-owned entries may use Back. A pasted or bookmarked address
// always opens on its own, without sending the student out of the cabinet.
const returnNames: Partial<Record<Section, string>> = {
  'Весь сезон': 'К расписанию', 'Мои заявки': 'К заявкам',
  'Календарь': 'К календарю', 'Главное': 'На главную', 'Возможности': 'К возможностям',
  'Мой профиль': 'К профилю', 'Портфолио': 'К портфолио', 'Документы': 'К документам',
}

type ReturnPin = { action: 'date' | 'detail' | 'calendar'; id?: string }
function returnControl(root: HTMLElement, pin?: ReturnPin) {
  if (!pin) return
  // The list can be re-sorted while reading a card. Never use row indexes
  // or put private titles/search text into the URL or the navigation record.
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-return]')).find(button =>
    button.dataset.return === pin.action && button.closest<HTMLElement>('[data-opportunity]')?.dataset.opportunity === pin.id)
}
function welcomeStep(): number {
  const hint = history.state?.welcomeStep
  return Number.isInteger(hint) && hint >= 1 && hint <= 4 ? hint : 1
}
function interestEditorFromUrl() {
  return new URLSearchParams(location.hash.slice(1)).get('edit') === 'interests'
}
function shouldOpenPlusFromUrl(): boolean {
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  return params.has('plus') || [...hash.keys()].some(name => /^(?:postupish-)?plus$/i.test(name))
}
const navigation = [
  { title: 'Главное', icon: House },
  { title: 'Возможности', icon: LayoutGrid },
  { title: 'Весь сезон', icon: Route },
  { title: 'Мои заявки', icon: Layers },
  { title: 'Календарь', icon: CalendarDays },
  { title: 'Портфолио', icon: Star },
  { title: 'Документы', icon: FileText }
] as const
function readSaved(): Workspace {
  try {
    return workspaceFrom(JSON.parse(localStorage.getItem(workspaceKey) || 'null'), readUniversityIds)
  } catch { return workspaceFrom(null, readUniversityIds) }
}
function Action({ children, onClick, type = 'button' }: { children: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit' }) {
  return <button type={type} className="p-action" onClick={onClick}>{children}<span><ArrowRight size={23} /></span></button>
}
// Keep navigation usable if a lazy chunk cannot be loaded or a section fails.
class SectionBoundary extends Component<{
  children: React.ReactNode
  alternative: string
  onLeave: () => void
}, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <section className="orbit-prep orbit-page" role="alert">
      <h1 className="orbit-title">Раздел не открылся</h1>
      <p className="orbit-deck">Обнови страницу или перейди в другой раздел.</p>
      <div className="orbit-prep-actions">
        <button type="button" className="orbit-action" onClick={() => window.location.reload()}>Обновить страницу</button>
        <button type="button" className="orbit-quiet" onClick={this.props.onLeave}>{this.props.alternative}</button>
      </div>
    </section>
  }
}
const compactNavigation = '(max-width: 1080px)'
const noticeDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function watchVisibility(item: HTMLElement, toggle: (shown: boolean) => void, threshold = 0, topMargin = 0) {
  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(records => {
      // The first layout and a restored scroll position can arrive together.
      const entry = records.at(-1)
      if (entry) toggle(entry.isIntersecting && entry.intersectionRatio >= threshold)
    }, { threshold, rootMargin: topMargin + 'px 0px 0px' })
    observer.observe(item)
    return () => observer.disconnect()
  }
  // Old webviews still get the sticky mobile location label.
  let frame = 0
  const measure = () => {
    frame = 0
    const box = item.getBoundingClientRect()
    const visible = Math.min(innerHeight, box.bottom) - Math.max(-topMargin, box.top)
    toggle(visible > 0 && visible >= box.height * threshold)
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
  measure()
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  return () => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    cancelAnimationFrame(frame)
  }
}

// Local reminders refer only to dates in the student's own tracked list.
// A scheduled round is not evidence that the student was admitted.
function ScheduleNotices({ entries, grade, audience, onOpen, onClose, onExplore }: {
  audience: SeasonAudience
  grade: string
  entries: Participation[]
  onOpen: (id: string) => void
  onClose: () => void
  onExplore: () => void
}) {
  const now = useMinuteClock()
  const notices = entries.flatMap(entry => {
    const item = opportunities.find(o => o.id === entry.id)
    if (!item) return []
    const { upcoming } = seasonTiming(audience.get(item.id) ?? item.id, entry, now, grade)
    if (upcoming?.status !== 'urgent' || upcoming.requiresAdmission) return []
    const { time, localDateTime } = dateText(upcoming, now)
    return [{ id: item.id, title: item.title, event: upcoming, time, localDateTime }]
  }).sort((a, b) => a.event.date.localeCompare(b.event.date) ||
    (a.event.closesAt || '~').localeCompare(b.event.closesAt || '~'))
  return <>
    <div className="orbit-note-head">
      <h2 id="orbit-notice-title" className="orbit-subhead">Уведомления</h2>
      <button type="button" className="orbit-icon" onClick={onClose} aria-label="Закрыть уведомления"><X size={19} /></button>
    </div>
    {notices.length ? <>
      <p className="orbit-meta">{grade ? 'Ближайшие даты в твоём списке' : 'Даты организаторов. Класс не указан.'}</p>
      <ul>{notices.map(({ title, id, event, time, localDateTime }) => (
        <li key={id}>
          <button type="button" onClick={() => onOpen(id)}>
            <time dateTime={time ? event.closesAt : event.date}>{noticeDate.format(Date.parse(event.date))}</time>
            <span><strong>{title}</strong>
              <small>{event.caption}{time && ' до\u00a0' + time}</small>
              {localDateTime && <small>У тебя: {localDateTime}</small>}
            </span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </li>
      ))}</ul>
    </> : <>
      <p className="orbit-meta">{entries.length ? 'В ближайшие три дня в твоём списке нет новых сроков.' : 'Здесь появятся ближайшие даты событий, которые ты отслеживаешь.'}</p>
      <button type="button" className="orbit-link" onClick={onExplore}>{entries.length ? 'Мой календарь' : 'Выбрать направления'}</button>
    </>}
  </>
}

export default function ProductApp() {
  const [saved, setSaved] = useState<Workspace>(readSaved)
  const [section, setSection] = useState<Section>(sectionFromUrl)
  const [calendarLink, setCalendarLink] = useState(calendarAddress)
  const [plusModalOpen, setPlusModalOpen] = useState(shouldOpenPlusFromUrl)
  const [devPremium, setDevPremium] = useState<boolean>(readDevPremium)
  const [introStep, setStep] = useState(welcomeStep)
  const [editTopics, setEditTopics] = useState(interestEditorFromUrl)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem('postupish.selections.v1') || '[]')
      if (!Array.isArray(ids)) return []
      const valid = ids.filter((id): id is string => typeof id === 'string' && opportunities.some(o => o.id === id))
      return [...new Set(valid)]
    } catch { return [] }
  })
  const [participationRecords, setParticipation] = useState<Participation[]>(readParticipation)
  // Every screen sees the same evidence. Only the original records go back
  // to storage, including any older manual notes hidden by a verified phase.
  const participation = useMemo(() => participationRecords.map(effectiveEntry), [participationRecords])
  const [seasonSubscriptions, setSeasonSubscriptions] = useState<SeasonFamilyId[]>(() => readSeasonFamilies(SEASON_SUBSCRIPTIONS_KEY) ?? [])
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try { const ids = JSON.parse(localStorage.getItem('postupish.dismissed.v1') || '[]'); return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [] } catch { return [] }
  })
  const gmailSync = useGmailSync(setParticipation, dismissedIds)
  const [requestedOpportunity, setRequestedOpportunity] = useState<string | null>(opportunityFromUrl)
  const [feedRevision, setFeedRevision] = useState(0)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [storageError, setStorageError] = useState<'profile' | 'lists' | null>(null)
  const [saveAttempt, setSaveAttempt] = useState(0)
  const workspace = {
    [workspaceKey]: saved,
    'postupish.selections.v1': savedIds,
    'postupish.participation.v1': participationRecords,
    'postupish.dismissed.v1': dismissedIds,
    [SEASON_SUBSCRIPTIONS_KEY]: seasonSubscriptions,
  }
  const committed = useRef(workspace)
  const heading = useRef<HTMLHeadingElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const [compact, setCompact] = useState(() => window.matchMedia(compactNavigation).matches)
  const appRoot = useRef<HTMLDivElement>(null)
  useSectionMotion(appRoot, section)
  const main = useRef<HTMLElement>(null)
  const noticeButton = useRef<HTMLButtonElement>(null)
  const noticePanel = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const planTrigger = useRef<HTMLElement | null>(null)
  const openPlan = () => {
    planTrigger.current = mobileOpen ? menuButton.current : document.activeElement as HTMLElement | null
    setMobileOpen(false)
    setPlusModalOpen(true)
  }
  const closePlan = () => {
    setPlusModalOpen(false)
    // A dismissed deep link must not reopen the sheet on reload or Back.
    const url = new URL(window.location.href)
    const fragment = new URLSearchParams(url.hash.slice(1))
    if (url.searchParams.has('plus')) url.searchParams.delete('plus')
    const flags = [...fragment.keys()].filter(name => /^(?:postupish-)?plus$/i.test(name))
    if (flags.length) {
      for (const flag of flags) fragment.delete(flag)
      url.hash = fragment.toString()
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
    const trigger = planTrigger.current
    planTrigger.current = null
    requestAnimationFrame(() => (trigger?.isConnected ? trigger : main.current)?.focus({ preventScroll: true }))
  }
  const focusScreen = () => {
    const active = document.activeElement
    if (!active || active === document.body || active.closest('[inert]')) main.current?.focus({ preventScroll: true })
  }
  const closeNotices = () => { setNoticeOpen(false); noticeButton.current?.focus({ preventScroll: true }) }
  const closeMenu = () => {
    setMobileOpen(false)
    requestAnimationFrame(() => menuButton.current?.focus({ preventScroll: true }))
  }
  useEffect(() => {
    const media = window.matchMedia(compactNavigation)
    const resize = () => { setCompact(media.matches); setMobileOpen(false); setNoticeOpen(false) }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  useEffect(() => {
    if (!compact || !top.current) return
    return watchVisibility(top.current, visible => {
      appRoot.current?.toggleAttribute('data-past-title', !visible)
    }, 0, requestedOpportunity ? 30 : 76)
  }, [compact, appRoot, requestedOpportunity])
  useEffect(() => {
    if (!noticeOpen) return
    const outside = (e: Event) => {
      if (e.target instanceof Node && !noticePanel.current?.contains(e.target) && !noticeButton.current?.contains(e.target)) setNoticeOpen(false)
    }
    const keydown = (e: KeyboardEvent) => { if (e.key === 'Escape') closeNotices() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', keydown)
    noticePanel.current?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', keydown)
    }
  }, [noticeOpen])
  useEffect(() => {
    const restore = () => {
      setSection(sectionFromUrl())
      setEditTopics(interestEditorFromUrl())
      if (history.state?.welcomeStep) setStep(welcomeStep())
      setCalendarLink(calendarAddress())
      setFocusFamilies(routeFamilies(history.state?.focusFamilies))
      setRequestedOpportunity(opportunityFromUrl())
      setMobileOpen(false)
      setNoticeOpen(false)
      setPlusModalOpen(shouldOpenPlusFromUrl())
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  const profile = saved.profile
  // Preserve the subject of a specific visit (e.g. physics within a shared
  // application), without changing the scope of the student's own reminders.
  const personalAudience = useMemo(() => resolveAudience(profile.interests, seasonSubscriptions),
    [profile.interests, seasonSubscriptions])
  const [focusFamilies, setFocusFamilies] = useState(() => routeFamilies(history.state?.focusFamilies))
  const audience = useMemo(() => focusFamilies.length
    ? resolveAudience(profile.interests, seasonSubscriptions, focusFamilies) : personalAudience,
    [focusFamilies, personalAudience, profile.interests, seasonSubscriptions])
  // Editing recommendations is not a new account. Keeping completion intact
  // lets a student leave mid-edit without ever losing their home screen.
  const editingInterests = profile.complete && section === 'Главное' && editTopics
  const onboarding = section === 'Главное' && (!profile.complete || editingInterests)
  const step = editingInterests ? 2 : introStep
  const locationName = editingInterests ? 'Интересы' : onboarding ? 'Знакомство' : section
  useEffect(() => {
    if (onboarding && !editingInterests && history.state?.welcomeStep !== step) {
      history.replaceState({ ...history.state, welcomeStep: step }, '')
    }
  }, [onboarding, editingInterests, step])
  const toggleSave = (id: string) => setSavedIds(ids => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id])
  useEffect(() => { document.title = locationName + ' · Поступишь' }, [locationName])
  useEffect(() => {
    const savedAll = writeWorkspaceChanges(committed.current, workspace,
      (key, value) => localStorage.setItem(key, value), key => localStorage.getItem(key))
    setStorageError(savedAll ? null : committed.current[workspaceKey] === saved ? 'lists' : 'profile')
  }, [saved, savedIds, participationRecords, dismissedIds, seasonSubscriptions, saveAttempt])
  useEffect(() => {
    // Membership in a family alone is not permission to recommend every
    // profile. A manual removal also survives subscribing to a related family.
    if (!profile.grade || !seasonSubscriptions.length) return
    const blocked = new Set(dismissedIds)
    const candidates = seasonForFamilies(seasonSubscriptions)
      .filter(match => !blocked.has(match.id) && canAutoTrack(match, profile.grade))
      .map(match => match.id)
    setParticipation(current => {
      const known = new Set(current.map(entry => entry.id))
      const add: Participation[] = candidates.filter(id => !known.has(id)).map(id => ({ id, status: 'planned', stages: {} }))
      return add.length ? [...current, ...add] : current
    })
  }, [seasonSubscriptions, dismissedIds, profile.grade])
  useEffect(() => {
    // The catalogue and the season have their own detail / return anchors.
    const ownsPosition = section === 'Весь сезон' || section === 'Возможности'
    const stop = !ownsPosition && !onboarding && main.current
      ? readingPosition(main.current, () => sectionFromUrl() === section &&
        (section !== 'Календарь' || calendarAddress() === calendarLink)) : undefined
    if (!stop && (onboarding || !history.state?.explore)) window.scrollTo({ top: 0, behavior: 'instant' })
    const trigger = (section === 'Календарь' || section === 'Мои заявки') && main.current
      ? returnControl(main.current, history.state?.shellReturn) : undefined
    if (trigger) {
      // The ledger focuses its heading on mount. Finish the handoff after
      // both layout passes, without letting focus scroll the list again.
      const frame = requestAnimationFrame(() => {
        if (trigger.isConnected && sectionFromUrl() === section) trigger.focus({ preventScroll: true })
      })
      return () => { cancelAnimationFrame(frame); stop?.() }
    }
    if (heading.current) heading.current.focus({ preventScroll: true })
    else focusScreen()
    return stop
  }, [step, section, onboarding, calendarLink])
  useEffect(() => {
    if (!mobileOpen || !sidebar.current) return
    const panel = sidebar.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const buttons = () => [...panel.querySelectorAll<HTMLElement>('a,button:not(:disabled)')].filter(el => el.getClientRects().length)
    buttons()[0]?.focus({ preventScroll: true })
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeMenu() }
      if (event.key !== 'Tab') return
      const items = buttons(), first = items[0], last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => { document.removeEventListener('keydown', keydown); document.body.style.overflow = previousOverflow }
  }, [mobileOpen])
  const update = (changes: Partial<Profile>) => setSaved(s => ({ ...s, profile: { ...s.profile, ...changes } }))
  const toggleInterest = (interest: string) => update({ interests: profile.interests.includes(interest) ? profile.interests.filter(i => i !== interest) : [...profile.interests, interest] })
  const addCustom = () => {
    const values = custom.split(',').map(i => i.trim()).filter(Boolean)
    if (values.length) { update({ interests: [...new Set([...profile.interests, ...values])] }); setCustom('') }
  }
  const finish = () => { addCustom(); update({ complete: true }); setStep(1) }
  const advance = () => { addCustom(); if (step < 4) setStep(step + 1); else finish() }
  const navigate = (title: Section, opportunity?: string, selection?: Record<string, string>,
    focus?: readonly SeasonFamilyId[], pin?: ReturnPin) => {
    const url = new URL(window.location.href)
    for (const key of ['gmail', 'section', 'plus']) url.searchParams.delete(key)
    url.hash = new URLSearchParams({ section: title, ...(opportunity ? { opportunity } : {}), ...selection }).toString()
    if (url.href !== window.location.href) {
      // Preserve the child's existing filter state when remembering its viewport.
      const shellReturn = noticeOpen ? undefined : pin
      history.replaceState({ ...history.state, shellTop: window.scrollY, shellReturn }, '')
      const next = routeFamilies(focus)
      history.pushState(opportunity || selection
        ? { fromSection: section, ...(next.length ? { focusFamilies: next } : {}) } : null, '', url)
      setFocusFamilies(next)
    }
    setSection(title)
    setRequestedOpportunity(opportunity ?? null)
    setEditTopics(interestEditorFromUrl())
    setCalendarLink(calendarAddress())
    setNoticeOpen(false)
    setMobileOpen(false)
  }
  const finishInterestEdit = () => {
    addCustom()
    if (history.state?.fromSection === 'Главное') {
      history.back()
      return
    }
    const hash = new URLSearchParams(location.hash.slice(1))
    hash.delete('edit')
    hash.set('section', 'Главное')
    history.replaceState(history.state, '', '#' + hash.toString())
    setEditTopics(false)
  }
  const source = history.state?.fromSection as Section | undefined
  const backLabel = source && sections.includes(source) && (section === 'Календарь' || requestedOpportunity)
    ? returnNames[source] : undefined
  const goBack = () => history.back()
  const switchSection = (title: Section) => {
    // Returning via the rail or menu must land at the same place as the
    // browser's Back, not create a new unfiltered copy of the previous list.
    if (backLabel && title === source && title !== section) {
      goBack()
      return
    }
    if (title === section && title === 'Весь сезон') {
      setNoticeOpen(false)
      setMobileOpen(false)
    } else navigate(title)
    if (title === section) {
      if (title === 'Возможности') setFeedRevision(value => value + 1)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    // Preserve a destination's own focus target, such as a selected calendar day.
    if (mobileOpen) requestAnimationFrame(focusScreen)
  }
  const calendarFromSeason = (date?: string, event?: string, focus?: readonly SeasonFamilyId[]) => {
    const target: Record<string, string> = date ? { date, ...(event ? { event } : {}) } : participation.length ? { tracked: '1' } : {}
    navigate('Календарь', undefined, target, focus, event ? { action: 'date', id: event } : { action: 'calendar' })
  }
  const tracked = { grade: profile.grade, audience, participation, trackedIds: participation.map(entry => entry.id) }
  const student = { grade: profile.grade, interests: profile.interests }
  const overviewLinks = {
    ...student,
    dismissedIds,
    onApplications: () => switchSection('Мои заявки'),
    onProfile: () => switchSection('Мой профиль'),
    subscriptions: seasonSubscriptions,
    audience: personalAudience,
    onSeason: (world?: string, view: 'urgent' | 'ongoing' | 'schedule' = 'urgent') =>
      navigate('Весь сезон', undefined, world ? { world, view } : {}),
    onCalendar: calendarFromSeason,
  }
  const routeOptions = new URLSearchParams(calendarLink)
  const handleToggleDevPremium = (active: boolean) => {
    setDevPremium(active)
    writeDevPremium(active)
  }
  const openOpportunity = (id: string, focus?: readonly SeasonFamilyId[]) => {
    const inherited = section === 'Календарь' && !noticeOpen ? focusFamilies : undefined
    navigate('Возможности', id, undefined, focus ?? inherited, { action: 'detail', id })
  }
  const startTracking = (id: string) => { setDismissedIds(ids => ids.filter(value => value !== id)); setParticipation(entries => entries.some(p => p.id === id) ? entries : [...entries, { id, status: 'planned', stages: {} }]) }
  const stopTracking = (id: string) => { setDismissedIds(ids => [...new Set([...ids, id])]); setParticipation(entries => entries.filter(p => p.id !== id)) }
  const updateParticipation = (id: string, changes: Partial<Participation>) => setParticipation(entries => entries.some(entry => entry.id === id) ? entries.map(entry => entry.id === id ? { ...entry, ...changes, ...(changes.status && !changes.applicationPhase ? { applicationPhase: undefined } : {}), id: entry.id } : entry) : [...entries, { status: 'planned', stages: {}, ...changes, id }])
  // The effect above is the only writer for automatic tracking, on both
  // the first subscription and a later visit with a different school year.
  const subscribeSeason = (families: SeasonFamilyId[]) => {
    setSeasonSubscriptions(current => [...new Set([...current, ...families])])
  }
  const pauseSeason = (families: SeasonFamilyId[]) => setSeasonSubscriptions(current => current.filter(id => !families.includes(id)))
  const markSeasonApplication = (id: string) => {
    setDismissedIds(current => current.filter(value => value !== id))
    const entry = participation.find(value => value.id === id)
    if (entry?.status && entry.status !== 'planned') return
    updateParticipation(id, { status: 'registered', applicationPhase: 'registration', stages: { ...entry?.stages, registration: 'done' } })
  }
  const renderSection = () => {
    switch (section) {
      case 'Главное':
        return (
          <Overview {...overviewLinks}
            universityIds={profile.universityIds} onUniversitiesChange={universityIds => update({ universityIds })}
            name={profile.name} savedIds={savedIds} participation={participation}
            onTrack={startTracking} onUpdate={updateParticipation} onRemove={stopTracking} onOpen={openOpportunity}
            onExplore={() => switchSection('Возможности')}
            onEditInterests={() => navigate('Главное', undefined, { edit: 'interests' })} isPremium={devPremium} />
        )
      case 'Портфолио':
      case 'Документы':
        return <RecordsPage key={section} portfolio={section === 'Портфолио'} isPremium={devPremium} onOpenPlus={openPlan} />
      case 'Календарь':
        return (
          <CalendarView key={calendarLink} {...tracked} onOpen={openOpportunity}
            onBack={backLabel ? goBack : undefined} backLabel={backLabel}
            initialDate={routeOptions.get('date') ?? undefined} initialTracked={routeOptions.has('tracked')}
            initialOpportunityId={routeOptions.get('event') ?? undefined} />
        )
      case 'Мои заявки':
        return (
          <Applications {...student} audience={personalAudience} dismissedIds={dismissedIds} onCalendar={calendarFromSeason} onRemove={stopTracking}
            gmailSync={gmailSync} participation={participation} onUpdate={updateParticipation}
            onExplore={() => switchSection('Возможности')} onOpen={openOpportunity} />
        )
      case 'Возможности':
        return (
          <Opportunities {...tracked} dismissedIds={dismissedIds}
            key={requestedOpportunity || 'feed-' + feedRevision} initialItemId={requestedOpportunity || undefined}
            savedIds={savedIds} onSave={toggleSave} onTrack={startTracking}
            onViewOverview={() => switchSection('Мои заявки')} />
        )
      case 'Весь сезон':
        return (
          <SeasonPage {...student} dismissedIds={dismissedIds} participation={participation} subscriptions={seasonSubscriptions}
            onSubscribe={subscribeSeason} onUnsubscribe={pauseSeason} onTrack={startTracking}
            onApply={markSeasonApplication} onOpen={openOpportunity} onCalendar={calendarFromSeason} />
        )
      case 'Подготовка':
        return (
          <section className="orbit-prep orbit-page" aria-labelledby="prep-archived-title">
            <h1 className="orbit-title" id="prep-archived-title">Подготовка</h1>
            <p className="orbit-deck">Раздел временно недоступен. В каталоге можно выбрать олимпиаду, а в календаре посмотреть даты этапов.</p>
            <div className="orbit-prep-actions">
              <button type="button" className="orbit-action" onClick={() => switchSection('Возможности')}>Выбрать олимпиаду <ArrowRight size={18} /></button>
              <button type="button" className="orbit-quiet" onClick={() => switchSection('Календарь')}>Календарь</button>
            </div>
          </section>
        )
      case 'Мой профиль':
        return (
          <ProfilePage profile={profile} saveFailed={storageError === 'profile'} onSave={changes => update(changes)}
            isPlus={devPremium} onTogglePlus={handleToggleDevPremium} />
        )
    }
  }
  const notificationButton = (
    <button type="button" ref={noticeButton} className="orbit-nav-item orbit-notify" aria-label="Уведомления" title="Уведомления"
      aria-haspopup="dialog" aria-expanded={noticeOpen} aria-controls={noticeOpen ? 'orbit-notices' : undefined}
      onClick={() => setNoticeOpen(open => !open)}>
      <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
      {!compact && <span>Уведомления</span>}
    </button>
  )
  const profileButton = (
    <button type="button" className="orbit-nav-item orbit-account" title="Мой профиль" aria-current={section === 'Мой профиль' ? 'page' : undefined}
      onClick={() => switchSection('Мой профиль')}>
      {profile.avatar ? <img src={profile.avatar} alt="" className="p-profile-avatar-mini" />
        : <UserRound size={20} strokeWidth={1.75} aria-hidden="true" />}
      <span>Мой профиль</span>
    </button>
  )
  return <div ref={appRoot} data-section={locationName} className={`product-app orbit-root ${devPremium ? 'is-plus-active' : ''}`}>
    <a className="p-skip" href="#product-content" onClick={e => { e.preventDefault(); main.current?.focus() }}>К содержимому</a>
    {mobileOpen && <div className="p-nav-scrim" aria-hidden="true" onClick={closeMenu} />}
    <aside ref={sidebar} id="orbit-sections" className={`p-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Навигация продукта"
      role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined} inert={compact && !mobileOpen}>
      <div className="p-sidebar-header">
        {compact ? <>
          <span className="orbit-subhead">Разделы</span>
          <button type="button" className="orbit-icon" onClick={closeMenu} aria-label="Закрыть меню"><X size={21} /></button>
        </> : <a href={sitePath()} className="p-logo" aria-label="Поступишь — лендинг"><BrandLogo compact /></a>}
      </div>
      <nav aria-label="Основные разделы">
        {navigation.map(({ title, icon: Icon }) => (
          <button type="button" key={title} aria-current={section === title ? 'page' : undefined}
            className={`orbit-nav-item${section === title ? ' is-active' : ''}`} onClick={() => switchSection(title)}>
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" /><span>{title}</span>
          </button>
        ))}
        {compact && profileButton}
      </nav>
      <div className="p-sidebar-bottom">
        {!compact && notificationButton}
        <button type="button" className="orbit-nav-item orbit-plan-trigger" title="Поступишь+" aria-haspopup="dialog"
          onClick={openPlan}>
          <Sparkles size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>Поступишь+</span>
          {devPremium && <Check size={16} aria-label="Тариф активен" />}
        </button>
        {!compact && profileButton}
      </div>
    </aside>
    {noticeOpen && <div id="orbit-notices" role="dialog" aria-labelledby="orbit-notice-title"
      ref={noticePanel} className="orbit-notices" tabIndex={-1}>
      <ScheduleNotices grade={profile.grade} audience={personalAudience} entries={participation} onOpen={openOpportunity} onClose={closeNotices}
        onExplore={() => participation.length ? calendarFromSeason() : switchSection('Весь сезон')} />
    </div>}
    <div className="p-workspace" inert={mobileOpen}>
      {compact && <>
        <div className="orbit-top-sensor" ref={top} aria-hidden="true" />
        <header className="p-topbar" data-returning={section === 'Календарь' && !!backLabel || undefined}>
          <button ref={menuButton} type="button" className="p-mobile-toggle orbit-icon" aria-label="Открыть меню"
            aria-haspopup="dialog" aria-controls="orbit-sections" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
            <Menu size={23} strokeWidth={1.8} />
          </button>
          <a href={sitePath()} className="p-logo" aria-label="Поступишь — лендинг"><BrandLogo compact /></a>
          <button type="button" className="orbit-location" aria-label={backLabel ?? 'К началу раздела'}
            onClick={backLabel ? goBack : () => {
              window.scrollTo({ top: 0, behavior: 'instant' })
              main.current?.focus({ preventScroll: true })
            }}>
            {backLabel ? <><ArrowLeft size={17} aria-hidden />{backLabel}</> : locationName}
          </button>
          {notificationButton}
        </header>
      </>}
      {storageError && <p className="p-storage-error" role="alert">
        Изменения не сохранены в браузере.
        <button type="button" className="orbit-link" aria-label="Повторить сохранение" onClick={() => setSaveAttempt(n => n + 1)}>Повторить</button>
      </p>}
      <main id="product-content" ref={main} tabIndex={-1} aria-label={locationName} className={onboarding ? 'p-main p-onboarding' : 'p-main'}>
        <SectionBoundary key={section} alternative={section === 'Главное' ? 'Календарь' : 'На главную'}
          onLeave={() => switchSection(section === 'Главное' ? 'Календарь' : 'Главное')}>
        {onboarding ? <section className={`p-welcome p-step-${step}`} aria-label={editingInterests ? 'Мои интересы' : 'Первое знакомство'}>
          <div className="orbit-welcome-object"><LiveObject kind="welcome" value={step} count={profile.interests.length} revision={profile.universityIds.length} /></div>
          <div className="p-stepper">{editingInterests ? <span>Главное</span> : <>
            <span>Первое знакомство</span><span className="p-step-count">{step} из 4</span>
            <div className="p-step-dots" aria-hidden="true">{[1, 2, 3, 4].map(i => <span key={i} className={i <= step ? 'filled' : ''} />)}</div>
          </>}</div>
          {step === 1 ? <>
            <h1 ref={heading} tabIndex={-1}>Давай <em>знакомиться.</em></h1><p className="p-subtitle">Имя и другие настройки по желанию. Профиль сохраняется в этом браузере.</p>
            <div className="p-intro-fields"><label>Как тебя зовут?<input autoComplete="given-name" maxLength={50} value={profile.name} onChange={e => update({ name: e.target.value })} placeholder="Твоё имя" /></label><div className="p-field-pair"><label>Класс<select value={profile.grade} onChange={e => update({ grade: e.target.value })}><option value="">Выбрать</option>{[...new Set(['5', '6', '7', '8', '9', '10', '11', profile.grade].filter(Boolean))].map(g => <option key={g} value={g}>{g} класс</option>)}</select></label><label>Регион<input maxLength={80} value={profile.region} onChange={e => update({ region: e.target.value })} placeholder="Город или область" /></label></div></div>
          </> : step === 2 ? <>
            <h1 ref={heading} tabIndex={-1}>{editingInterests ? <>Мои <em>интересы</em></> : <>Что тебе <em>интересно?</em></>}</h1>
            <p className="p-subtitle" aria-live="polite" aria-atomic="true">
              {profile.interests.includes('Экономика') && <span className="orbit-economics-note">В экономику входят финграм и предпринимательство.</span>}
              <span>{editingInterests ? 'Выбор сразу меняет рекомендации на главной.' : 'Можно выбрать сколько угодно и изменить позже.'}</span>
              {editingInterests && ' Отслеживание не изменится.'}
            </p>
            <InterestChoices selected={profile.interests} onToggle={toggleInterest} />
            <form className="p-custom-interest" onSubmit={e => { e.preventDefault(); addCustom() }}><label htmlFor="custom-interest">Свой вариант (необязательно)</label><div><Pencil size={19} /><input id="custom-interest" maxLength={120} placeholder="Например, бионика" value={custom} onChange={e => setCustom(e.target.value)} />{custom.trim() && <button type="submit" aria-label="Добавить интерес"><Plus size={22} /></button>}</div></form>
          </> : step === 3 ? <>
            <h1 ref={heading} tabIndex={-1}>Куда хочешь <em>поступить?</em></h1><p className="p-subtitle">Выбранные вузы появятся на главной.</p>
            <UniversityPicker selected={profile.universityIds} onChange={universityIds => update({ universityIds })} />
          </> : <>
            <h1 ref={heading} tabIndex={-1}>Как тебе <em>удобнее?</em></h1><p className="p-subtitle">Выбирай формат. Или оставь все варианты.</p>
            <div className="p-goals">{['Онлайн', 'Очно', 'Любой формат'].map(format => <button key={format} aria-pressed={profile.format === format} className={profile.format === format ? 'is-selected' : ''} onClick={() => update({ format })}>{format}<span>{profile.format === format ? <Check size={20} /> : <Plus size={20} />}</span></button>)}</div>

          </>}
          <div className="p-welcome-actions">
            {editingInterests ? <Action onClick={finishInterestEdit}>На главную</Action> : <>
              {step > 1 && <button className="p-back" onClick={() => setStep(step - 1)} aria-label="Предыдущий шаг"><ArrowLeft size={22} /></button>}
              <Action onClick={advance}>{step === 4 ? 'На главную' : 'Продолжить'}</Action>
              {step < 4 && <button className="p-text-button" onClick={finish}>Сразу на главную</button>}
            </>}
          </div>
        </section> : renderSection()}
        </SectionBoundary>
      </main>
    </div>
    <PostupishPlusModal open={plusModalOpen} onClose={closePlan} isPlus={devPremium} />
  </div>
}
