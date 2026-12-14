import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, Check, ChevronDown, BookOpen, LayoutGrid, Pause, Play, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import { useMinuteClock } from './desk-clock'
import { familiesForInterests, seasonFamilies, seasonForFamilies, type SeasonFamilyId } from './season-taxonomy'
import { canAutoTrack } from './season-audience'
import { compileSeasonQueue, partitionQueue } from './season-queue'
import { readSeasonFamilies, saveSeasonScope, SEASON_SCOPE_KEY } from './season-preferences'
import { deskEntries, seasonDesk, type Filter, type QueueFilter } from './season/desk'
import { SeasonRow, type Facts } from './season/entry'
import type { Participation } from './season-data'
import { useIllustrationPause } from './orbit/motion-preference'
import { stillsOnly } from './orbit/graphics'
import PremiereView, { PremierePoster } from './season/premiere/view'
import { usePremiereScroll } from './season/premiere/scroll'
import { stories } from './season/premiere/copy'
import { apertureAt } from './season/premiere/aperture'
import '@/styles/season-premiere.css'
import '@/styles/season-premiere-mobile.css'
import '@/styles/orbit-season.css'

type Props = {
  interests: string[]
  grade: string
  participation: Participation[]
  subscriptions: SeasonFamilyId[]
  dismissedIds?: string[]
  onSubscribe: (ids: SeasonFamilyId[]) => void
  onUnsubscribe: (ids: SeasonFamilyId[]) => void
  onTrack: (id: string) => void
  onApply: (id: string) => void
  onOpen: (id: string, focus?: readonly SeasonFamilyId[]) => void
  onCalendar: (date?: string, id?: string, focus?: readonly SeasonFamilyId[]) => void
}
const periods = { urgent: 'Ближайшие 3 дня', ongoing: 'Ещё идут', current: 'Все текущие' } as const
const quick = ['urgent', 'ongoing', 'current', 'all'] as const
const labels = { ...periods, all: 'Весь сезон', open: 'Идёт запись', mine: 'Отслеживаю', applied: 'Подано', unknown: 'Без даты подачи' }
const statuses = ['open', 'mine', 'applied', 'unknown'] as const
const isPeriod = (value: string | null): value is QueueFilter => value === 'urgent' || value === 'ongoing' || value === 'current'
const months = [['08', 'Авг'], ['09', 'Сен'], ['10', 'Окт'], ['11', 'Ноя'], ['12', 'Дек'], ['01', 'Янв'], ['02', 'Фев'], ['03', 'Мар'], ['04', 'Апр'], ['05', 'Май'], ['06', 'Июн'], ['07', 'Июл']]
const indexOf = (id: string) => seasonFamilies.findIndex(f => f.id === id)
const numberOf = (id: string) => String(indexOf(id) + 1).padStart(2, '0')
const fullname = (id: SeasonFamilyId) => seasonFamilies[indexOf(id)]?.title ?? id
const monthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const period = (month: string) => monthLabel.format(new Date(month + '-01T00:00:00Z')).replace(/ г\.$/, '')
const monthKey = (num: string) => (num >= '08' ? '2026-' : '2027-') + num
type Place = 'world' | 'story' | 'schedule' | 'gallery' | QueueFilter
type PageState = {
  subject: SeasonFamilyId
  deskScope: SeasonFamilyId[] | null
  filter: Filter
  query: string
  month: string
  limit: number
  topics: boolean
  story: boolean
  stillBeat: number
  tools: boolean
  expanded: Record<string, Facts>
}
type Snapshot = PageState & { top?: number; returnTo?: string; returnAction?: 'date' | 'detail' | 'calendar'; anchorTop?: number }
function params() { return new URLSearchParams(location.hash.slice(1)) }
function onThisPage() {
  const hash = params()
  const section = hash.get('section') ?? new URLSearchParams(location.search).get('section')
  return !hash.has('opportunity') && (section === 'Весь сезон' || (!section && seasonFamilies.some(f => f.id === hash.get('world'))))
}
const preview = (subject: SeasonFamilyId, picked: SeasonFamilyId[]) =>
  picked.length === 1 && picked[0] === subject ? null : [subject]

/** Scope, search and expanded items are local to a history entry, never written into the profile.
 * A link from a single subject in «Сегодня» means that subject, even for a mixed profile. */
function readPage(picked: SeasonFamilyId[], preferred?: SeasonFamilyId) {
  const saved = history.state?.postupishSeason as Partial<Snapshot> | undefined
  const hash = params()
  const requested = saved?.subject ?? hash.get('world') ?? preferred
  const mode = hash.get('view')
  const subject = seasonFamilies.find(x => x.id === requested)?.id ?? picked[0] ?? 'economics'
  const state: Snapshot = {
    subject,
    deskScope: saved?.deskScope !== undefined ? saved.deskScope : (hash.get('world') === subject || preferred === subject) ? preview(subject, picked) : null,
    filter: saved?.filter ?? (isPeriod(mode) ? mode : 'all'),
    story: saved?.story ?? mode === 'story',
    stillBeat: saved?.stillBeat === 1 || saved?.stillBeat === 2 ? saved.stillBeat : 0,
    tools: saved?.tools ?? false,
    query: saved?.query ?? '',
    month: saved?.month ?? '',
    limit: saved?.limit ?? 24,
    topics: saved?.topics ?? false,
    expanded: saved?.expanded ?? {},
    top: history.state?.shellTop ?? saved?.top,
    returnTo: saved?.returnTo,
    returnAction: saved?.returnAction,
    anchorTop: saved?.anchorTop,
  }
  return state
}
function jump(node: HTMLElement | null, start = node) {
  node?.focus({ preventScroll: true })
  start?.scrollIntoView({ behavior: 'instant', block: 'start' })
}
// Only the sheet needs an anchor: its document offset includes the entire
// scroll-driven premiere, whose height can change by several screens on turn.
function paperAnchor(track: HTMLElement) {
  const inset = document.querySelector('.p-topbar')?.getBoundingClientRect().height ?? 0
  if (track.getBoundingClientRect().top > inset + 96) return
  const landmarks = track.parentElement?.querySelectorAll<HTMLElement>(
    '.season-track, #season-schedule, .season-filter-actions, .season-topic-tools, .season-subjects button, ' +
    '.season-filter-row, .season-entry, .season-empty, #season-gallery-title, .season-art-card',
  )
  if (!landmarks) return
  const edge = inset + 20
  let closest: { node: HTMLElement; top: number } | undefined
  for (const node of landmarks) {
    const { top, bottom, height } = node.getBoundingClientRect()
    if (top > window.innerHeight - 44) break
    if (bottom < inset + Math.min(height, 44)) continue
    if (!closest || Math.abs(top - edge) < Math.abs(closest.top - edge)) closest = { node, top }
    if (top >= edge) break
  }
  return closest
}
// A short urgent list can put all the art just inside Chrome's large
// native lazy-loading margin. Reserve each box but wait until the student
// actually approaches the gallery before requesting its images.
function SeasonGallery({ subject, subscriptions, onSelect }: {
  subject: SeasonFamilyId
  subscriptions: readonly SeasonFamilyId[]
  onSelect: (id: SeasonFamilyId) => void
}) {
  const grid = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState<Set<string>>(() => new Set())
  const observe = typeof IntersectionObserver !== 'undefined'
  useEffect(() => {
    if (!observe || !grid.current) return
    const observer = new IntersectionObserver(records => {
      const shown = records.filter(record => record.isIntersecting)
      if (!shown.length) return
      for (const { target } of shown) observer.unobserve(target)
      setVisible(previous => {
        const next = new Set(previous)
        for (const { target } of shown) next.add(target.getAttribute('data-poster')!)
        return next
      })
    }, { rootMargin: '180px 0px' })
    for (const element of grid.current.children) observer.observe(element)
    return () => observer.disconnect()
  }, [observe])
  return <div className="season-gallery-grid" ref={grid}>
    {seasonFamilies.map(f => <button type="button" key={f.id} className="season-art-card" data-poster={f.id}
      onClick={() => onSelect(f.id)} aria-current={f.id === subject ? 'true' : undefined}>
      {!observe || visible.has(f.id) ? <PremierePoster subject={f.id} className="season-art-media" />
        : <div className="season-art-media" aria-hidden />}
      <span><small>{numberOf(f.id)}</small><strong>{f.title}</strong>
        {subscriptions.includes(f.id) && <Check aria-label="Отслеживается" size={16} />}</span>
    </button>)}
  </div>
}

export default function SeasonPage({ interests, grade, participation, subscriptions, dismissedIds = [], onSubscribe, onUnsubscribe, onTrack, onApply, onOpen, onCalendar }: Props) {
  const [initialSelection] = useState(() => readSeasonFamilies(SEASON_SCOPE_KEY))
  const [customScope, setCustomScope] = useState(initialSelection !== undefined)
  const [picked, setPicked] = useState<SeasonFamilyId[]>(() => initialSelection ?? familiesForInterests(interests))
  const [scopeError, setScopeError] = useState(false)
  const preferred = !customScope ? subscriptions[0] : undefined
  const [page, setPage] = useState<PageState>(() => readPage(picked, preferred))
  const { subject, deskScope, filter, query, month, limit, topics, tools, expanded, story, stillBeat } = page
  const effectiveScope = deskScope ?? picked
  const [paused, setPaused] = useIllustrationPause()
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [failedWorld, setFailedWorld] = useState<string>()
  const fallback = failedWorld === subject || stillsOnly()
  const reducedMotion = reduced || fallback
  // Pause freezes the actual, possibly in-between frame. Only an explicit
  // chapter choice replaces it with a still; it never restarts the film.
  const [pickedStill, setPickedStill] = useState(paused)
  const reading = reducedMotion || (paused && pickedStill)
  const motion = { paused, reducedMotion: reading, expanded: story, stillBeat }
  const { wrapperRef, stageRef, progress, goToBeat } = usePremiereScroll(motion)
  const [announcement, setAnnouncement] = useState<{ target: 'stage' | 'summary' | 'row'; text: string }>()
  const now = useMinuteClock()
  const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
  const hero = useRef<HTMLHeadingElement>(null)
  const desk = useRef<HTMLHeadingElement>(null)
  const gallery = useRef<HTMLHeadingElement>(null)
  const monthRef = useRef<HTMLDivElement>(null)
  const filtersButton = useRef<HTMLButtonElement>(null)
  const topicsButton = useRef<HTMLButtonElement>(null)
  const change = (patch: Partial<PageState>) => setPage(current => ({ ...current, ...patch }))
  const chooseFilter = (value: Filter) => {
    const hash = params()
    if (isPeriod(hash.get('view')) || hash.get('view') === 'schedule') {
      hash.set('view', isPeriod(value) ? value : 'schedule')
      history.replaceState(history.state, '', '#' + hash.toString())
    }
    change({ filter: value, limit: 24 })
  }
  const clear = { month: '', query: '', filter: 'all', limit: 24 } as const
  const reset = () => change(clear)
  const pickedRef = useRef(picked)
  const pageRef = useRef(page)
  useLayoutEffect(() => {
    pickedRef.current = picked
    pageRef.current = page
  }, [page, picked])

  const chapter = useCallback(() => {
    const act = apertureAt(progress.current)
    return act === 'end' ? 2 : act === 'mid' ? 1 : 0
  }, [progress])
  const holdAct = useCallback(() => {
    const beat = chapter()
    setPage(current => current.story && current.stillBeat !== beat ? { ...current, stillBeat: beat } : current)
  }, [chapter])
  useLayoutEffect(() => {
    if (!paused) setPickedStill(false)
    else holdAct()
  }, [paused, pickedStill, holdAct])
  function chooseChapter(index: number) {
    if (!paused && !reducedMotion) return goToBeat(index)
    if (!reading) {
      // The live chapter list is remounted to give aria-current to React.
      // Return the focus to the same control, including for keyboard users.
      setPickedStill(true)
      requestAnimationFrame(() => wrapperRef.current?.querySelector<HTMLButtonElement>('[data-frame="' + (index + 1) + '"] button')?.focus({ preventScroll: true }))
    }
    change({ stillBeat: index })
  }
  const showStills = useCallback((id: string) => {
    holdAct()
    setFailedWorld(id)
  }, [holdAct])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      if (media.matches) holdAct()
      setReduced(media.matches)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [holdAct])
  // Remember actions, not every scroll tick. The browser's own Back and Forward
  // traverse world ↔ dates ↔ gallery while preserving the student's saved scope.
  const remember = (returnTo?: string, returnAction?: Snapshot['returnAction']) => {
    if (!onThisPage()) return
    const row = returnTo ? document.querySelector<HTMLElement>('.season-entry[data-opportunity="' + CSS.escape(returnTo) + '"]') : null
    const snapshot: Snapshot = { ...pageRef.current, stillBeat: pageRef.current.story ? chapter() : 0, returnTo, returnAction, top: window.scrollY, anchorTop: row?.getBoundingClientRect().top }
    history.replaceState({ ...history.state, shellTop: undefined, postupishSeason: snapshot }, '')
  }
  useEffect(() => {
    let raf = 0
    // The global smooth scroll would otherwise race the exact row restoration
    // and shift it again by part of an animation frame on every Back.
    const nativeScroll = history.scrollRestoration
    history.scrollRestoration = 'manual'
    const restore = (event?: PopStateEvent) => {
      if (!onThisPage()) return
      const next = readPage(pickedRef.current, preferred)
      if (event) {
        setPage(next)
        setAnnouncement(undefined)
        setPickedStill(true)
      }
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!onThisPage()) return
        const { top, returnTo, returnAction, anchorTop } = next
        const mode = params().get('view')
        const landing = mode === 'gallery' ? gallery.current : isPeriod(mode) || mode === 'schedule' ? desk.current : hero.current
        const pinned = wrapperRef.current?.hasAttribute('data-pinned')
        if (next.story && !pinned) goToBeat(next.stillBeat, true)
        if (typeof top === 'number') {
          const row = returnTo ? document.querySelector<HTMLElement>('.season-entry[data-opportunity="' + CSS.escape(returnTo) + '"]') : null
          const offset = row && typeof anchorTop === 'number' ? window.scrollY + row.getBoundingClientRect().top - anchorTop : top
          // In a static story all three chapters share the top of the sheet.
          // If motion is available again on reload or Back, the saved chapter
          // matters more than a zero offset that now means the first scene.
          if (pinned && next.story && !returnTo && !returnAction && top <= 1 && next.stillBeat > 0) goToBeat(next.stillBeat, true)
          else window.scrollTo({ top: offset, behavior: 'instant' })
          const active = returnAction === 'calendar'
            ? document.querySelector<HTMLElement>('.season-to-calendar')
            : row?.querySelector<HTMLElement>(returnAction === 'date' ? '.season-entry-calendar' : 'h3 button')
          ;(active ?? landing)?.focus({ preventScroll: true })
        } else if (landing === hero.current) {
          window.scrollTo({ top: 0, behavior: 'instant' })
          hero.current?.focus({ preventScroll: true })
        } else jump(landing)
      })
    }
    const save = () => remember()
    const leaving = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest('.season-page')) save()
    }
    restore()
    window.addEventListener('popstate', restore)
    window.addEventListener('pagehide', save)
    window.addEventListener('scrollend', save)
    document.addEventListener('click', leaving, true)
    return () => {
      history.scrollRestoration = nativeScroll
      cancelAnimationFrame(raf)
      window.removeEventListener('popstate', restore)
      window.removeEventListener('pagehide', save)
      window.removeEventListener('scrollend', save)
      document.removeEventListener('click', leaving, true)
    }
  }, [])

  // Preserve filters when leaving via the app rail, not only via a row.
  useEffect(() => {
    const timer = window.setTimeout(remember, 240)
    return () => clearTimeout(timer)
  }, [page])
  useEffect(() => {
    if (!announcement) return
    const timer = window.setTimeout(() => setAnnouncement(undefined), 4800)
    return () => clearTimeout(timer)
  }, [announcement])
  useLayoutEffect(() => {
    const track = monthRef.current
    if (!track) return
    const current = track.querySelector<HTMLElement>('[aria-pressed="true"]') ?? track.querySelector<HTMLElement>('[aria-current="date"]')
    if (current) track.scrollLeft = current.offsetLeft + (current.offsetWidth - track.clientWidth) / 2
  }, [currentMonth, month, tools])

  useLayoutEffect(() => {
    const track = desk.current?.closest<HTMLElement>('.season-desk')
    if (!track) return
    let width = window.innerWidth
    let portrait = width < window.innerHeight
    let anchor = paperAnchor(track)
    let raf = 0, timer = 0
    const capture = () => {
      if (!raf && width === window.innerWidth) anchor = paperAnchor(track)
    }
    // Measure after scrolling ends, not on each frame of the premiere.
    const settled = 'onscrollend' in window
    const save = () => {
      if (settled) return capture()
      window.clearTimeout(timer)
      timer = window.setTimeout(capture, 90)
    }
    const resize = () => {
      if (width === window.innerWidth) return // address bar or keyboard
      width = window.innerWidth
      const turned = portrait !== (width < window.innerHeight)
      portrait = width < window.innerHeight
      if (!turned || !anchor?.node.isConnected) return capture()
      const { node, top } = anchor
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!onThisPage() || !node.isConnected) return
        const box = node.getBoundingClientRect()
        const inset = document.querySelector('.p-topbar')?.getBoundingClientRect().height ?? 0
        const visible = Math.min(44, box.height)
        const desired = Math.min(window.innerHeight - visible, Math.max(top, inset + visible - box.height))
        window.scrollBy({ top: box.top - desired, behavior: 'instant' })
        capture()
      })
    }
    window.addEventListener(settled ? 'scrollend' : 'scroll', save, { passive: true })
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener(settled ? 'scrollend' : 'scroll', save)
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [page])

  // Resolve the subject and the working scope independently. Browsing physics
  // must not change a saved selection of economics and languages.
  const { entries, subjectQueue } = useMemo(() => {
    const entries = deskEntries(effectiveScope, participation, now, grade)
    const single = effectiveScope.length === 1 && effectiveScope[0] === subject ? entries : compileSeasonQueue([subject], participation, now, grade)
    return { entries, subjectQueue: partitionQueue(single) }
  }, [effectiveScope, subject, participation, now, grade])

  const { counts, visible, nearCount, admissionCount, windowLabel } = useMemo(
    () => seasonDesk(entries, query, month, filter), [entries, query, month, filter],
  )
  const emptyNow = isPeriod(filter) && !query && !month && !visible.length
  const workTitle = effectiveScope.length === 0 ? 'Все направления' : effectiveScope.length === 1
    ? fullname(effectiveScope[0]) : 'Мои темы · ' + effectiveScope.length
  const alreadySubscribed = subscriptions.includes(subject)
  const jumpCalendar = (date?: string, id?: string) => { remember(id, id ? 'date' : 'calendar'); onCalendar(date, id, effectiveScope) }
  const jumpOpportunity = (id: string) => { remember(id, 'detail'); onOpen(id, effectiveScope) }

  function go(place: Place, id: SeasonFamilyId = subject, action?: 'change-scene' | 'resume') {
    const url = new URL(location.href)
    const hash = params()
    const nextStory = action === 'change-scene' && place === 'story'
    const replace = action === 'change-scene' && !(nextStory && chapter() > 0)
    const keepDesk = action === 'resume' || place === 'gallery' || (place === 'story' && id === subject && !replace)
    hash.set('section', 'Весь сезон')
    if (action === 'resume' && effectiveScope.length !== 1 && place === 'schedule') hash.delete('world')
    else hash.set('world', id)
    if (place === 'world') hash.delete('view')
    else hash.set('view', place)
    url.hash = hash.toString()
    if (replace || url.href === location.href) {
      history.replaceState({ ...history.state, shellTop: undefined, postupishSeason: undefined }, '', url)
    } else {
      remember()
      history.pushState({ fromSection: 'Весь сезон' }, '', url)
    }
    setAnnouncement(undefined)
    if (nextStory) {
      if (paused) setPickedStill(true)
      // A lost graphics context has no live seek function. Save the old
      // chapter above for Back, but let the next scene measure from zero
      // even when it can resume WebGL straight from a static chapter.
      if (reading) progress.current = 0
      goToBeat(0, true)
    }
    if (keepDesk) change({ story: place === 'story' || (story && place === 'gallery') })
    else change({
      ...clear, subject: id, topics: false, tools: false, expanded: {}, deskScope: preview(id, picked),
      filter: isPeriod(place) ? place : 'all', story: place === 'story', stillBeat: 0,
    })
    // Keep focus on the arrow during browsing, even after a completed story.
    if (action !== 'change-scene') requestAnimationFrame(() => {
      if (!onThisPage()) return
      if (place === 'world' || place === 'story') {
        window.scrollTo({ top: 0, behavior: 'instant' })
        hero.current?.focus({ preventScroll: true })
      } else if (place === 'gallery') jump(gallery.current)
      else jump(desk.current)
    })
  }
  const changeScene = (inc: number) => go(story ? 'story' : 'world',
    seasonFamilies[(indexOf(subject) + inc + seasonFamilies.length) % seasonFamilies.length].id, 'change-scene')
  const saveTopics = (next: SeasonFamilyId[], fromProfile = false) => {
    setCustomScope(!fromProfile)
    setPicked(next)
    setScopeError(!saveSeasonScope(fromProfile ? undefined : next))
  }
  const selectTopics = (next: SeasonFamilyId[], fromProfile = false) => {
    saveTopics(next, fromProfile)
    change({ deskScope: null, limit: 24, subject: next.includes(subject) ? subject : next[0] ?? subject })
  }
  const toggleFamily = (id: SeasonFamilyId) => selectTopics(picked.includes(id) ? picked.filter(v => v !== id) : [...picked, id])
  const subscribe = (scope: SeasonFamilyId[]) => {
    const ids = seasonForFamilies(scope)
      .filter(match => canAutoTrack(match, grade) && !dismissedIds.includes(match.id))
      .map(match => match.id)
    const added = ids.filter(id => !participation.some(p => p.id === id)).length
    if (!scope.every(id => picked.includes(id))) {
      saveTopics([...new Set([...picked, ...scope])])
      if (scope.length === 1 && !picked.length) change({ deskScope: null })
    }
    onSubscribe(scope)
    setAnnouncement({
      target: scope.length === 1 ? 'stage' : 'summary',
      text: added ? 'Добавлено в «Мои заявки»: ' + added + '. Даты в календаре.' : !grade ? 'Тема сохранена. Укажи класс в профиле для подбора событий.' : 'Тема сохранена. Подходящие события будут в календаре.',
    })
  }
  function toggleDetails(id: string, panel: Facts) {
    const next = { ...expanded }
    if (next[id] === panel) delete next[id]
    else next[id] = panel
    change({ expanded: next })
  }
  const family = seasonFamilies[indexOf(subject)]
  const { title: storyTitle, names: beatNames, lines: captions } = stories[subject]
  const subjectTitle = fullname(subject)
  const coverage = subject === 'economics' ? 'Финграм и предпринимательство' :
    family.subjects.filter(s => s !== subjectTitle).slice(0, 2).join(' · ')
  const scopeLabel = subject === 'economics' ? 'Экономика, финграм и предпринимательство' : subjectTitle
  const upcoming = subjectQueue.urgent.length ? 'urgent' : subjectQueue.ongoing.length ? 'ongoing' : undefined
  const jumpLabel = upcoming ? periods[upcoming] + ' · ' + subjectQueue[upcoming].length : 'К расписанию'
  const toggleLabel = reduced ? 'Движение отключено на устройстве' : fallback ? 'Статичная иллюстрация' :
    paused ? 'Включить движение' : 'Приостановить движение'
  const hasSelection = picked.length > 1 && picked.some(id => !subscriptions.includes(id))
  const revealPanel = (kind: 'topics' | 'tools', keyboard: boolean) => {
    const subjects = kind === 'topics'
    const opening = subjects ? !topics : !tools
    change({ topics: subjects && opening, tools: !subjects && opening })
    if (!keyboard || !opening) return
    requestAnimationFrame(() => {
      const area = document.getElementById(subjects ? 'season-subjects' : 'season-filter-tools')
      if (!area || area.hidden) return
      const selected = area.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
      const first = area.querySelector<HTMLButtonElement>('button')
      const target = selected ?? first
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    })
  }
  const clearTopics = () => { change({ topics: false }); topicsButton.current?.focus() }
  const closeTools = () => { change({ tools: false }); filtersButton.current?.focus() }
  const statusFilter = !isPeriod(filter) && filter !== 'all'
  const extras = Number(Boolean(month)) + Number(statusFilter)
  const filterButton = (id: Filter) => <button type="button" key={id} aria-label={`${labels[id]} · ${counts(id)}`} aria-pressed={filter === id}
    data-period={id} onClick={() => chooseFilter(filter === id ? 'all' : id)}>
    {labels[id]}<small>{counts(id)}</small>
  </button>

  return <section className="season-page">
    <div ref={wrapperRef} tabIndex={-1} className="season-premiere" data-story={story || undefined}
      data-world={subject} data-act={reading && story ? stillBeat + 1 : undefined} data-paused={paused || reducedMotion ? 'true' : undefined} data-reduced={reading ? 'true' : undefined}
      onKeyDown={e => { if (story && e.key === 'Escape') go('world', subject, 'resume') }}>
      <div ref={stageRef} className="season-premiere-stage">
        <header className="season-premiere-copy">
          <div className="season-premiere-edition">
            {story ? <button type="button" onClick={() => go('world', subject, 'resume')}><ArrowLeft size={17} /> Свернуть историю</button>
              : <p className="season-kicker">Весь сезон <span>2026/27</span></p>}
          </div>
          <h1 className="orbit-title" data-long={subjectTitle.length > 12 || undefined} ref={hero} tabIndex={-1}>
            <span key={subject}>{subjectTitle}</span>
          </h1>
          <p className="season-premiere-lede" data-feedback={announcement?.target === 'stage' || undefined}>
            {announcement?.target === 'stage' ? announcement.text : story ? storyTitle : coverage}
          </p>
          <div className="season-premiere-actions" key={story ? 'story' : 'work'}>
            {story ? <button type="button" className="season-jump orbit-quiet" onClick={() => go('schedule', subject, 'resume')}>
              К расписанию <ArrowDown size={16} aria-hidden />
            </button> : <>
              <button type="button" className={'season-jump season-premiere-urgent ' + (upcoming ? 'orbit-action' : 'orbit-quiet')}
                aria-label={scopeLabel + '. ' + jumpLabel} onClick={() => go(upcoming ?? 'schedule')}>
                {jumpLabel} <ArrowDown size={16} aria-hidden />
              </button>
              {alreadySubscribed ? <button type="button" className="season-following season-secondary"
                title="Не добавлять новые события" aria-label={'Не добавлять новые события: ' + subjectTitle}
                onClick={() => { onUnsubscribe([subject]); setAnnouncement({ target: 'stage', text: 'Подписка отключена. Заявки сохранены.' }) }}>
                <Check size={16} aria-hidden /> Отслеживаю <X size={14} aria-hidden />
              </button> : <button type="button" className="season-secondary" aria-label={'Отслеживать сезон: ' + subjectTitle}
                onClick={() => subscribe([subject])}><Plus size={16} aria-hidden /> Отслеживать сезон</button>}
            </>}
          </div>
        </header>
        {/* A second pointer target for the accessible «Открыть историю» button below. */}
        <div className="season-premiere-art" aria-hidden="true" onClick={story ? undefined : () => go('story')}>
          <PremiereView key={subject + String(reading)} subject={subject} progress={progress}
            paused={paused} reducedMotion={reading} stillBeat={reading && story ? stillBeat : undefined}
            onFallback={showStills} />
        </div>
        <div className="season-premiere-controls">
          <button type="button" onClick={() => changeScene(-1)} aria-label="Предыдущий мир" title="Предыдущий мир"><ArrowLeft size={18} /></button>
          <button type="button" className="season-atlas" onClick={() => go('gallery')} aria-label="Галерея всех миров" title="Галерея всех миров">
            <LayoutGrid size={15} aria-hidden /><span className="season-atlas-name">Все миры</span><span>{numberOf(subject)} / {seasonFamilies.length}</span>
          </button>
          <button type="button" onClick={() => changeScene(1)} aria-label="Следующий мир" title="Следующий мир"><ArrowRight size={18} /></button>
          {!story && <button type="button" className="season-read" onClick={() => go('story')} title={storyTitle}>
            <BookOpen size={16} aria-hidden /><span>Открыть историю</span>
          </button>}
          <button type="button" className="season-pause" onClick={() => setPaused(v => !v)} disabled={reducedMotion}
            aria-label={toggleLabel} title={toggleLabel} aria-pressed={paused || reducedMotion}>
            {paused || reducedMotion ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
          </button>
        </div>
        {story && <ol key={reading ? 'stills' : 'live'} className="season-premiere-frames" aria-label={storyTitle + '. Три акта сцены'}>
          {captions.map((caption, i) => <li className="season-premiere-frame" data-frame={i + 1} key={caption}>
            <button type="button" aria-current={reading && stillBeat === i ? 'step' : undefined}
              onClick={() => chooseChapter(i)}>
              <small>{beatNames[i]}</small><strong>{caption}</strong>
            </button>
          </li>)}
        </ol>}
      </div>
    </div>

    <section className="season-desk" data-filter={filter} aria-labelledby="season-schedule">
      <header className="season-desk-head">
        <h2 className="orbit-heading" id="season-schedule" ref={desk} tabIndex={-1}>Расписание</h2>
        <div>
          <button type="button" ref={filtersButton} className="season-secondary season-filters-toggle"
            aria-expanded={tools} aria-controls="season-filter-tools" onClick={e => revealPanel('tools', e.detail === 0)}>
            <SlidersHorizontal size={16} aria-hidden /> Фильтры{extras ? ' · ' + extras : ''}
          </button>
          <button type="button" className="season-secondary season-to-calendar" onClick={() => jumpCalendar()} aria-label="Календарь">
            <CalendarDays size={17} aria-hidden /><span>Календарь</span>
          </button>
          <button type="button" className="orbit-icon" title="К началу" aria-label="К началу сезона" onClick={() => go('world', subject, 'resume')}><ArrowUp size={18} /></button>
        </div>
      </header>
      <div className="season-filters">
        <div className="season-filter-actions">
          <button type="button" className="season-topic-button" ref={topicsButton} aria-expanded={topics}
            aria-controls="season-subjects" onClick={e => revealPanel('topics', e.detail === 0)}>
            <span>{workTitle}</span> <ChevronDown size={16} aria-hidden />
          </button>
          <label className="season-search">
            <Search size={16} aria-hidden /><input type="search" aria-label="Поиск по сезону" placeholder="Поиск" value={query}
              onChange={event => change({ query: event.target.value, limit: 24 })} />
          </label>
        </div>
        {(deskScope || effectiveScope.length > 1 || hasSelection) && <div className="season-scope-summary">
          {effectiveScope.length > 1 && <span>{effectiveScope.slice(0, 4).map(fullname).join(' · ')}
            {effectiveScope.length > 4 && ' · ещё ' + (effectiveScope.length - 4)}</span>}
          {deskScope ? <button type="button" className="season-scope-reset" onClick={() => change({ deskScope: null, limit: 24 })}
            aria-label={picked.length ? 'Мои темы: вернуться к моим направлениям' : 'Все темы: показать все направления'}
            title={picked.length ? 'Мои направления' : 'Все направления'}>
            <ArrowLeft size={15} />{picked.length ? 'Мои темы' : 'Все темы'}
          </button> : hasSelection && <button type="button" onClick={() => subscribe(picked)}><Plus size={16} /> Отслеживать все выбранные</button>}
          {announcement?.target === 'summary' && <span>{announcement.text}</span>}
        </div>}
        {scopeError && <p className="orbit-meta" role="alert">Не удалось сохранить выбор тем. Он действует только на этой странице.</p>}
        <div id="season-subjects" hidden={!topics} role="group" aria-label="Состав сезона"
          onKeyDown={event => { if (event.key === 'Escape') clearTopics() }}>
          {topics && <>
            <div className="season-topic-tools">
              <button type="button" aria-pressed={!picked.length && !deskScope} onClick={() => selectTopics([])}>Все направления</button>
              {interests.length > 0 && <button type="button" aria-pressed={!customScope && !deskScope}
                onClick={() => selectTopics(familiesForInterests(interests), true)}>Из профиля</button>}
              <button type="button" className="orbit-quiet" onClick={clearTopics}>Готово</button>
            </div>
            <div className="season-topic-grid">
              <div className="season-subjects">
                {seasonFamilies.map(f => <button type="button" key={f.id} title={f.subjects.join(', ')}
                  aria-pressed={picked.includes(f.id)} onClick={() => toggleFamily(f.id)}>
                  <span aria-hidden>{picked.includes(f.id) && <Check size={14} />}</span>{f.title}
                </button>)}
              </div>
              <button type="button" className="season-topic-done orbit-quiet" onClick={() => {
                clearTopics()
                requestAnimationFrame(() => { if (onThisPage()) jump(topicsButton.current, desk.current) })
              }}>Готово</button>
            </div>
          </>}
        </div>
        <div id="season-filter-tools" hidden={!tools} onKeyDown={e => { if (e.key === 'Escape') closeTools() }}>
          <div className="season-status-options" role="group" aria-label="Фильтр по статусу">
            {statuses.map(filterButton)}
          </div>
          <div className="season-track" ref={monthRef} role="group" aria-label="Месяцы сезона">
              {months.map(([num, name]) => {
                const key = monthKey(num)
                return <button type="button" key={key} aria-current={key === currentMonth ? 'date' : undefined} aria-label={period(key)}
                  aria-pressed={month === key} onClick={() => {
                    change({ month: month === key ? '' : key, limit: 24 })
                  }}>
                  {name}
                </button>
              })}
            </div>
          <div className="season-filter-footer">
            <button type="button" className="season-clear" onClick={reset}>Сбросить</button>
            <button type="button" className="season-filters-done" onClick={closeTools}>Показать · {visible.length} <Check size={16} /></button>
          </div>
        </div>
        <div className="season-filter-row" role="group" aria-label="Сроки">{quick.map(filterButton)}</div>
      </div>
      <div className="season-list-head">
        <div>
          {month && <button type="button" className="season-filter-active" onClick={() => change({ month: '', limit: 24 })}
            aria-label={'Снять фильтр: ' + period(month)}>{period(month)} <X size={14} /></button>}
          {statusFilter && <button type="button" className="season-filter-active" onClick={() => chooseFilter('all')}
            aria-label={'Снять фильтр: ' + labels[filter]}>{labels[filter]} · {visible.length} <X size={14} /></button>}
          {filter === 'current' && visible.length > 0 && <span className="season-now-title" data-near={!!nearCount || undefined}>
            {nearCount ? periods.urgent + ' · ' + nearCount : counts('ongoing') ? periods.ongoing + ' · ' + counts('ongoing') :
              'Проверь допуск · ' + admissionCount}
          </span>}
          {!statusFilter && !month && filter !== 'current' && <span>
            {windowLabel ? 'Сроки: ' + windowLabel : grade && visible.some(row => !row.forQueue) ? 'Включая другие классы' :
              filter === 'ongoing' ? 'Туры с более поздним сроком' : 'По датам и статусу'}
          </span>}
          {admissionCount > 0 && (filter !== 'current' || visible.length > admissionCount) &&
            <span>Из текущих по допуску · {admissionCount}</span>}
        </div>
        <span>{grade ? grade + ' класс' : 'Общие даты'}</span>
        <span className="orbit-sr" role="status">Найдено: {visible.length}</span>
      </div>
      <div className="season-list">
        {visible.slice(0, limit).map((entry, index) => <Fragment key={entry.id}>
          {filter === 'current' && nearCount > 0 && counts('ongoing') > 0 && index === nearCount &&
            <p className="season-now-title season-ongoing">{periods.ongoing} · {counts('ongoing')}</p>}
          {filter === 'current' && admissionCount > 0 && index > 0 && index === visible.length - admissionCount &&
            <p className="season-now-title season-ongoing">Проверь допуск · {admissionCount}</p>}
          <SeasonRow record={entry} grade={grade} now={now} month={month}
            shown={expanded[entry.id]} toggle={panel => toggleDetails(entry.id, panel)}
            calendar={jumpCalendar} open={jumpOpportunity}
            apply={id => { onApply(id); setAnnouncement({ target: 'row', text: 'Отмечено вручную: ' + entry.opportunity.title }) }}
            track={id => { onTrack(id); setAnnouncement({ target: 'row', text: 'В «Моих заявках»: ' + entry.opportunity.title }) }} />
        </Fragment>)}
      </div>
      {!visible.length && <div className="season-empty">
        <h3 className="orbit-subhead">{emptyNow ? filter === 'urgent' ? 'Ближайшие дни свободны' : 'Таких туров сейчас нет' : 'Ничего не нашлось'}</h3>
        <p>{emptyNow ? 'Можно посмотреть остальные даты.' : 'Попробуй другой месяц, статус или направление.'}</p>
        <button type="button" className="orbit-quiet" onClick={reset}>{emptyNow ? 'Всё расписание' : 'Сбросить фильтры'}</button>
      </div>}
      {visible.length > limit && <button type="button" className="season-more orbit-quiet" onClick={() => change({ limit: limit + 24 })}>
        Показать ещё · {visible.length - limit}<ChevronDown size={16} />
      </button>}
      <p className="season-catalog-note">В подборке только события из каталога «Поступишь». Проверяй сроки и условия у организатора.</p>
    </section>

    <section className="season-gallery" aria-labelledby="season-gallery-title">
      <header className="season-desk-head">
        <h2 className="orbit-heading" id="season-gallery-title" ref={gallery} tabIndex={-1}>Все миры</h2>
        <button type="button" className="season-secondary" onClick={() => go('schedule', subject, 'resume')}><ArrowUp size={16} /> К расписанию</button>
      </header>
      <SeasonGallery subject={subject} subscriptions={subscriptions} onSelect={id => go(story ? 'story' : 'world', id)} />
    </section>
    <p className="orbit-sr" role="status">{announcement?.text}</p>
  </section>
}
