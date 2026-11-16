import { sitePath } from '@/lib/site-path'
import { trackingProviders } from './tracking-providers'
import { nextScheduledStage } from './opportunity-timing'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ClipboardList, Plus, X } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { type Participation } from './season-data'
import '@/styles/applications.css'
import { verifiedTracking } from './tracking-state'
import GmailConnection, { type GmailSync } from './gmail-sync'
import OlympiadTracker from './olympiad-tracker'

type Props = { gmailSync: GmailSync; participation: Participation[]; onUpdate: (id: string, changes: Partial<Participation>) => void; onRemove: (id: string) => void; onExplore: () => void; onOpen: (id: string) => void }
const campusCovers: Partial<Record<string, string>> = {
  hse: 'hse-atrium-wide.jpg',
  'hse-code': 'hse-atrium-wide.jpg',
  spbu: 'spbu-staircase.jpg',
  lomonosov: 'msu.jpg',
}
const coverPatterns: Record<string, string> = {
  paper: 'M-20 175 Q45 175 90 120 T220 60 M-20 195 Q55 195 104 137 T220 80 M-20 215 Q65 215 118 154 T220 100',
  blue: 'M35 220 V112 A72 72 0 0 1 179 112 V220 M55 220 V112 A52 52 0 0 1 159 112 V220 M75 220 V112 A32 32 0 0 1 139 112 V220',
  olive: 'M20 190 L112 35 L204 190 Z M48 190 L112 82 L176 190 M76 190 L112 129 L148 190',
  ink: 'M10 170 L110 70 L210 170 M10 145 L110 45 L210 145 M10 195 L110 95 L210 195',
}
const themes = ['paper', 'ink', 'olive', 'blue']
const themeFor = (id: string) => ({ hse: 'paper', spbu: 'blue', lomonosov: 'olive', nto: 'ink' }[id] || themes[Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0) % themes.length])
export default function Applications({ gmailSync, participation, onExplore, onOpen, onRemove, onUpdate }: Props) {
  const [filter, setFilter] = useState<'all' | 'current' | 'results'>('all')
  const [codePromptId, setCodePromptId] = useState<string | null>(null)
  const [inputCode, setInputCode] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  const entries = participation.filter(entry => filter === 'all' || (filter === 'results' ? verifiedTracking(entry).phase === 'results' : verifiedTracking(entry).phase !== 'results'))
  const verifiedCount = participation.filter(entry => !!verifiedTracking(entry).evidence).length
  return <section className="a-page"><header className="a-heading"><h1 ref={heading} tabIndex={-1}>Мои заявки</h1></header>
    <div className="a-sync-panels">
      <OlympiadTracker
        onUpdateEvidence={(id, evidence) => onUpdate(id, { syncEvidence: evidence })}
        verifiedCount={verifiedCount}
        totalCount={participation.length}
      />
      <GmailConnection sync={gmailSync} />
    </div>
    <div className="a-toolbar"><div role="group" aria-label="Фильтр заявок">{([['all', 'Все'], ['current', 'В процессе'], ['results', 'Результаты']] as const).map(([id, title]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{title}</button>)}</div><button className="a-add" onClick={onExplore}><Plus size={16} />Выбрать олимпиаду</button></div>
    {entries.length ? <div className="a-grid">{entries.map(entry => {
      const item = opportunities.find(o => o.id === entry.id)!
      const tracking = verifiedTracking(entry)
      const action = tracking.evidence?.phase === 'results' ? 'Посмотреть результаты' : tracking.evidence?.phase === 'submitted' ? 'Открыть заявку' : 'Открыть олимпиаду'
      const note = tracking.evidence?.phase === 'account-created' ? 'Заявка ещё не подтверждена' : tracking.evidence?.phase === 'submitted' ? 'Ждём решения организатора' : null
      const nextStage = nextScheduledStage(entry.id, new Date(), true)
      const supported = trackingProviders.some(provider => provider.id === entry.id)
      const campusCover = campusCovers[item.id]
      return <article className={`a-card a-${themeFor(entry.id)}`} key={entry.id}>
        <div className={`a-cover${campusCover ? ' a-cover-campus' : ''}`}>
          {campusCover && <img className="a-campus-photo" src={sitePath(`/images/campus/${campusCover}`)} alt="" decoding="async" />}
          <div className="a-card-top"><span className="a-emblem">{item.mark}</span><span>{item.organizer}</span><button onClick={() => onOpen(entry.id)} aria-label={`Открыть карточку: ${item.title}`}><ArrowUpRight size={20} /></button><button className="a-untrack" aria-label={`Перестать отслеживать: ${item.title}`} onClick={() => onRemove(item.id)}><X size={17} /></button></div>
        <h2>{item.title}</h2>{campusCover ? <a className="a-campus-credit" href={sitePath('/images/campus/credits.json')} target="_blank" rel="noreferrer">Фото кампуса ↗</a> : <svg className="a-cover-pattern" viewBox="0 0 200 200" fill="none" aria-hidden="true">
          <path d={coverPatterns[themeFor(entry.id)]} stroke="currentColor" strokeWidth="1.25" />
        </svg>}</div>
        <div className={`a-phase ${tracking.evidence ? 'is-verified' : 'is-pending'}`}><h3>{!supported && !tracking.evidence ? 'В твоём календаре' : tracking.label}</h3>{note && <p>{note}</p>}</div>
        {nextStage && <div className="a-calendar-line"><span>По календарю · {nextStage.title}</span><strong>{nextStage.dateLabel}</strong></div>}
        <footer className="a-card-footer">
          <a className="a-action" href={item.source} target="_blank" rel="noreferrer">{action}<span><ArrowUpRight size={22} /></span></a>
          {tracking.evidence ? (
            <a className="a-evidence a-evidence-cabinet" href={tracking.evidence.cabinetUrl || item.source} target="_blank" rel="noreferrer">
              {tracking.evidence.participantCode ? `Шифр: ${tracking.evidence.participantCode}` : 'Подтверждено в реестре'} <ArrowUpRight size={16} />
            </a>
          ) : codePromptId === entry.id ? (
            <form className="a-code-form" onSubmit={(e) => {
              e.preventDefault()
              const code = inputCode.trim()
              if (!code) return
              const now = new Date().toISOString()
              onUpdate(entry.id, {
                status: 'registered',
                stages: { registration: 'done' },
                syncEvidence: {
                  opportunityId: entry.id,
                  messageId: `code-${entry.id}-${Date.now().toString(36)}`,
                  receivedAt: now,
                  phase: 'waiting-round',
                  season: '2026/2027',
                  source: `tracker-${entry.id}`,
                  participantCode: code,
                  portalName: item.organizer,
                  cabinetUrl: item.source,
                  details: `Регистрация подтверждена (шифр ${code})`,
                }
              })
              setCodePromptId(null)
              setInputCode('')
            }}>
              <input
                type="text"
                className="a-code-input"
                placeholder="Шифр участника или № заявки"
                value={inputCode}
                onChange={e => setInputCode(e.target.value)}
                autoFocus
                maxLength={25}
              />
              <button type="submit" className="a-code-submit" title="Подтвердить">✓</button>
              <button type="button" className="a-code-cancel" onClick={() => setCodePromptId(null)} title="Отмена">✕</button>
            </form>
          ) : (
            <div className="a-unverified-row">
              <span className="a-local-note">
                {supported && gmailSync.state?.connected && !gmailSync.error && !gmailSync.state.error
                  ? 'Проверяем подтверждения в почте и реестрах'
                  : 'Календарь организатора активен'}
              </span>
              <button
                type="button"
                className="a-add-code-btn"
                onClick={() => { setCodePromptId(entry.id); setInputCode('') }}
                title="Указать номер или шифр участника для подтверждения"
              >
                + Указать шифр
              </button>
            </div>
          )}
        </footer>
      </article>
    })}</div> : <div className="a-empty"><span><ClipboardList size={32} /></span><h2>{participation.length ? 'В этой подборке пока тихо' : 'Первая заявка — начало большого пути'}</h2><p>{participation.length ? 'Переключись на все заявки или выбери новую олимпиаду.' : 'Выбери олимпиаду и нажми «Отслеживать». Здесь появится её отдельная карточка с этапами.'}</p><button onClick={participation.length ? () => setFilter('all') : onExplore}>{participation.length ? 'Все заявки' : 'Найти свою олимпиаду'}<ArrowRight size={18} /></button></div>}

  </section>
}
