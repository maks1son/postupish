import UniversityDashboard from './university-dashboard'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Bell, Bookmark, CalendarDays, ChevronRight, Flame, Flag, Plus, Sparkles, X } from 'lucide-react'
import { checkedAt, opportunities } from './opportunities-data'
import { daysUntil, dayWord, nextCalendarEvents, openRegistrations, schedules, type Participation } from './season-data'
import '@/styles/overview.css'
import { interestScore } from './interest-match'
import { verifiedTracking } from './tracking-state'

type Props = { universityIds: string[]; onUniversitiesChange: (ids: string[]) => void; name: string; interests: string[]; savedIds: string[]; participation: Participation[]; onTrack: (id: string) => void; onUpdate: (id: string, changes: Partial<Participation>) => void; onRemove: (id: string) => void; onOpen: (id: string) => void; onExplore: () => void; onEditInterests: () => void; isPremium?: boolean }
const news = [
  { id: 'hse', eyebrow: 'Высшая проба', title: 'Второй тур — впереди', description: '13–22 ноября. Для участников текущего отбора.', tone: 'sky', mark: '13', unit: 'ноября' },
  { id: 'spbu', eyebrow: 'Олимпиада СПбГУ', title: 'Выбери свой предмет', description: 'Регистрация и отбор — до 1 декабря.', tone: 'apricot', mark: 'СПб', unit: '2026 / 27' },
  { id: 'constellation', eyebrow: 'Созвездие', title: 'Музыка может больше', description: 'Заявки с видеозаписью — до 25 ноября.', tone: 'lilac', mark: '♪', unit: 'конкурс' },
]
export default function Overview({ universityIds, onUniversitiesChange, interests, savedIds, participation: rawParticipation, onTrack, onRemove, onOpen, onExplore, onEditInterests, isPremium = false }: Props) {
  const participation = rawParticipation.map(entry => ({ ...entry, status: verifiedTracking(entry).status, stages: verifiedTracking(entry).stages }))
  const [now, setNow] = useState(() => new Date())
  const [seasonFilter, setSeasonFilter] = useState<'all' | 'active' | 'results'>('all')
  const [showAllSeason, setShowAllSeason] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }); const timer = window.setInterval(() => setNow(new Date()), 60000); return () => window.clearInterval(timer) }, [])
  const events = nextCalendarEvents(participation.filter(p => p.status !== 'finished').map(p => p.id), now, Object.fromEntries(participation.map(p => [p.id, p.status === 'finished' ? (schedules[p.id] || []).map(stage => stage.id) : Object.entries(p.stages).filter(([, state]) => state === 'done').map(([id]) => id)])))
  const registrations = openRegistrations(now)
  const matchesFilter = (p: Participation, filter: typeof seasonFilter) => filter === 'all' || (filter === 'results' ? verifiedTracking(p).phase === 'results' : verifiedTracking(p).phase !== 'results')
  const tracked = participation.filter(p => matchesFilter(p, seasonFilter))
  const visibleTracked = showAllSeason ? tracked : tracked.slice(0, 4)
  const currentStageFor = (entry: Participation) => {
    const stages = schedules[entry.id] || []
    if (!stages.length) return null
    if (entry.status === 'finished') return stages[stages.length - 1]
    return stages.find(stage => entry.stages[stage.id] !== 'done') || stages[stages.length - 1]
  }
  const selected = opportunities.filter(o => savedIds.includes(o.id))
  const matchingOlympiads = opportunities.filter(item => item.category === 'Олимпиады')
    .map(item => ({ item, score: interestScore(item.tags, interests) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
  const [showAllMatches, setShowAllMatches] = useState(false)

  return <section className="v-overview">
    <h1 className="v-accessible-title" ref={heading} tabIndex={-1}>Обзор</h1>
    {participation.length === 0 && savedIds.length === 0 ? <button className="v-first-step" onClick={onExplore}><span className="v-first-flame"><Flame size={27} fill="currentColor" /></span><span><strong>Твой сезон начинается сейчас</strong><small>Выбери первую олимпиаду — мы покажем ближайшие этапы.</small></span><span className="v-first-cta">Начни сейчас <ArrowUpRight size={19} /></span></button> : <div className="v-summary" aria-label="Твой сезон в числах"><span>Твой сезон</span>{isPremium && <div className="v-summary-plus-badge" title="Тариф Поступишь+ активен"><Sparkles size={13} aria-hidden="true" /><span>Поступишь+</span></div>}{participation.some(p => p.status !== 'finished') && <div><strong>{participation.filter(p => p.status !== 'finished').length}</strong> отслеживается</div>}{participation.some(p => p.status === 'finished') && <div><strong>{participation.filter(p => p.status === 'finished').length}</strong> завершено</div>}{savedIds.length > 0 && <button onClick={onExplore}><Bookmark size={14} />{savedIds.length} сохранено<ArrowUpRight size={14} /></button>}</div>}
    <div className="v-main-grid" id="overview-calendar"><section className={`v-countdown ${events.length === 1 ? 'v-countdown-single' : 'v-countdown-multiple'}`}><div className="v-countdown-top"><span className="v-eyebrow">{events.some(event => participation.some(p => p.id === event.id && p.status !== 'finished')) ? (events.length > 1 ? 'Ближайшие в твоём сезоне' : 'Ближайшее в твоём сезоне') : 'Ближайшее в календаре'}</span><span className="v-calendar-icon"><CalendarDays size={21} strokeWidth={1.5} /></span></div>{events.length ? <div className="v-count-events">{events.map(event => { const item = opportunities.find(o => o.id === event.id)!; const days = daysUntil(event.date, now); return <article className="v-count-item" key={event.id}><div className="v-count-number"><span>{days === 0 ? 'Сегодня' : String(days).padStart(2, '0')}</span>{days !== 0 && <small>{dayWord(days)}</small>}</div><p className="v-count-label">{event.closing ? 'до завершения' : 'до начала'} · {event.stage.title.toLocaleLowerCase('ru')}</p><div className="v-count-event"><h2>{item.title}</h2><span>{event.stage.dateLabel}</span></div><button className="v-count-action" aria-label={`Открыть событие: ${item.title}`} onClick={() => onOpen(event.id)}>Открыть событие<span><ArrowUpRight size={21} /></span></button></article> })}</div> : <div className="v-count-empty"><h2>Календарь<br /><em>пополняется.</em></h2><button onClick={onExplore}>Выбрать возможность <ArrowRight size={19} /></button></div>}</section>
    <section className="v-registrations"><div className="v-block-heading"><div><span className="v-eyebrow">Не упусти своё</span><h2>Можно подать заявку</h2></div><ArrowUpRight size={22} /></div>{registrations.length ? registrations.slice(0, 3).map(window => { const item = opportunities.find(o => o.id === window.id)!; const remaining = daysUntil(window.end, now); return <button className="v-registration" key={item.id} onClick={() => onOpen(item.id)}><span className={`v-event-mark o-${item.tone}`}>{item.mark}</span><span className="v-registration-copy"><strong>{item.title}</strong><small>{window.label}</small><span>{remaining === 0 ? 'Сегодня · проверь доступность' : `До ${new Date(`${window.end}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`}</span></span><span className="v-link-circle"><ArrowUpRight size={17} /></span></button> }) : <div className="v-soft-empty">Новые наборы появятся здесь после проверки сроков.</div>}<div className="v-registration-footer"><span>Условия участия — в карточке</span><button onClick={onExplore}>Все возможности <ArrowRight size={15} /></button></div></section></div>
    <section className="v-season" id="overview-season"><div className="v-section-heading"><div><span className="v-eyebrow">От выбора — к результату</span><h2>Мой сезон<span>.</span></h2></div>{participation.length > 0 && <div className="v-season-tabs" aria-label="Фильтр участий">{([['all', 'Все'], ['active', 'В процессе'], ['results', 'Результаты']] as const).map(([id, label]) => <button key={id} aria-pressed={seasonFilter === id} onClick={() => setSeasonFilter(id)}>{label}<span>{participation.filter(p => matchesFilter(p, id)).length}</span></button>)}</div>}<button className="v-add-event" onClick={onExplore}><Plus size={16} />Выбрать олимпиаду</button></div>
      {tracked.length ? <>
        <div className="v-tracking-list v-tracking-compact">{visibleTracked.map(entry => {
          const item = opportunities.find(o => o.id === entry.id)!
          const stage = currentStageFor(entry)
          return <article className={`v-tracking-card ${entry.status === 'finished' ? 'is-finished' : ''}`} key={entry.id}>
            <div className="v-tracking-head">
              <button className="v-tracking-title" onClick={() => onOpen(item.id)}>
                <span className={`v-event-mark o-${item.tone}`}>{item.mark}</span>
                <span><small>{item.organizer}</small><h3>{item.title}</h3></span>
              </button>
              <div className="v-tracking-controls">
                <span className="v-auto-status"><span className={`v-status-dot v-status-${entry.status}`} />{verifiedTracking(entry).label}</span>
                <button className="v-remove" aria-label={`Перестать отслеживать: ${item.title}`} onClick={() => onRemove(entry.id)}><X size={15} /></button>
              </div>
            </div>
            {stage ? (
              <div className="v-active-stage" onClick={() => onOpen(item.id)}>
                <span className="v-active-stage-name"><span className="v-active-stage-dot" />{stage.title}</span>
                <span className="v-active-stage-date">{stage.dateLabel}</span>
              </div>
            ) : (
              <div className="v-active-stage">
                <span className="v-active-stage-name">Сроки уточняются</span>
                <a href={item.source} target="_blank" rel="noreferrer">Календарь ↗</a>
              </div>
            )}
          </article>
        })}</div>
        {tracked.length > 4 && (
          <button type="button" className="v-season-more" aria-expanded={showAllSeason} onClick={() => setShowAllSeason(v => !v)}>
            {showAllSeason ? 'Свернуть' : `Смотреть больше · ${tracked.length - 4}`}
          </button>
        )}
      </> : participation.length ? <div className="v-filter-empty"><Flag size={25} strokeWidth={1.3} /><p>{seasonFilter === 'results' ? 'Здесь появятся подтверждённые личные результаты' : 'В этой подборке пока нет участий'}</p><button onClick={() => setSeasonFilter('all')}>Показать все</button></div> : <div className="v-season-start"><div><span className="v-start-icon"><Flag size={24} strokeWidth={1.3} /></span><h3>Выбери свою первую олимпиаду</h3><p>Выбери олимпиаду — этапы уже собраны.</p></div><div className="v-starter-events">{['hse', 'spbu', 'lomonosov'].map(id => { const item = opportunities.find(o => o.id === id)!; return <div key={id}><button onClick={() => onOpen(id)}><span className={`v-event-mark o-${item.tone}`}>{item.mark}</span><span>{item.title}<small>{item.dateLabel}</small></span></button><button className="v-start-tracking" aria-label={`Отслеживать: ${item.title}`} onClick={() => onTrack(id)}><Plus size={18} /></button></div> })}</div></div>}
      <p className="v-tracking-note">Статусы обновляем по подтверждениям организатора. Даты календаря не подтверждают прохождение тура.</p>
    </section>
    <section className="v-matching" aria-labelledby="v-matching-title">
      <div className="v-block-heading"><div><span className="v-eyebrow">Подборка для тебя</span><h2 id="v-matching-title">Олимпиады по интересам</h2></div><Sparkles size={23} aria-hidden="true" /></div>
      {matchingOlympiads.length ? <>
        <div className="v-matching-grid" id="v-matching-list">
          {(showAllMatches ? matchingOlympiads : matchingOlympiads.slice(0, 6)).map(({ item }) =>
            <button key={item.id} onClick={() => onOpen(item.id)}>
              <span className={`v-event-mark o-${item.tone}`}>{item.mark}</span>
              <span><strong>{item.title}</strong><small>{item.tags.join(' · ')}</small></span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>)}
        </div>
        {matchingOlympiads.length > 6 && <button className="v-matching-more" aria-expanded={showAllMatches} aria-controls="v-matching-list" onClick={() => setShowAllMatches(!showAllMatches)}>{showAllMatches ? 'Свернуть подборку' : `Все подходящие · ${matchingOlympiads.length}`}</button>}
      </> : <p>{interests.length ? 'В каталоге пока нет олимпиад по выбранным интересам.' : 'Выбери предметы и направления, чтобы собрать подборку.'}</p>}
      {!matchingOlympiads.length && <button className="v-matching-more" onClick={onEditInterests}>Настроить интересы</button>}
    </section>
    <UniversityDashboard selected={universityIds} onChange={onUniversitiesChange} onOpen={onOpen} />
    <section className="v-news-section"><div className="v-section-heading"><div><span className="v-eyebrow">Из официальных календарей</span><h2>Что нового<span>.</span></h2></div><span className="v-checked"><Bell size={13} />Проверено {checkedAt}</span></div><div className="v-news-grid">{news.map(item => <button key={item.id} className={`v-news v-news-${item.tone}`} onClick={() => onOpen(item.id)}><span className="v-news-top">{item.eyebrow}<ArrowUpRight size={18} /></span><h3>{item.title}</h3><p>{item.description}</p></button>)}</div><a className="v-photo-credit" href="https://commons.wikimedia.org/wiki/File:Twelve_collegia.jpg" target="_blank" rel="noreferrer">Фото СПбГУ: Bushy moustache · Public domain</a></section>
    <div className="v-personal-grid"><section className="v-bookmarks"><div className="v-block-heading"><h2>На примете{selected.length > 0 && <span> / {selected.length}</span>}</h2><Bookmark size={19} /></div>{selected.length ? selected.map(item => <button key={item.id} onClick={() => onOpen(item.id)}><span>{item.title}<small>{item.category} · {item.dateLabel}</small></span><ChevronRight size={17} /></button>) : <button className="v-bookmark-empty" onClick={onExplore}><Bookmark size={22} strokeWidth={1.3} /><span>Сохраняй то, что интересно</span><ArrowRight size={18} /></button>}</section><section className="v-personal-interests"><div className="v-block-heading"><h2>Твой круг интересов</h2><Sparkles size={19} /></div><div className="v-interest-tags">{interests.length ? interests.map(interest => <span key={interest}>{interest}</span>) : <span>Можно интересоваться всем</span>}</div><button onClick={onEditInterests}>Настроить интересы <ArrowUpRight size={15} /></button></section></div>
  </section>
}
