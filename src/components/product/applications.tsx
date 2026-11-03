import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ClipboardList, Plus } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { daysUntil, schedules, type Participation } from './season-data'
import '@/styles/applications.css'
import { verifiedTracking } from './tracking-state'
import GmailConnection, { type GmailSync } from './gmail-sync'

type Props = { gmailSync: GmailSync; participation: Participation[]; onUpdate: (id: string, changes: Partial<Participation>) => void; onExplore: () => void; onOpen: (id: string) => void }
const artwork: Record<string, string> = { paper: 'ribbon-v2', blue: 'arch-v2', olive: 'prism-v2', ink: 'mechanism-v2' }
const themes = ['paper', 'ink', 'olive', 'blue']
const themeFor = (id: string) => ({ hse: 'paper', spbu: 'blue', lomonosov: 'olive', nto: 'ink' }[id] || themes[Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0) % themes.length])
export default function Applications({ gmailSync, participation, onExplore, onOpen }: Props) {
  const [filter, setFilter] = useState<'all' | 'current' | 'finished'>('all')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  const entries = filter === 'finished' ? [] : participation
  return <section className="a-page"><header className="a-heading"><h1 ref={heading} tabIndex={-1}>Мои заявки</h1></header>
    <GmailConnection sync={gmailSync} />
    <div className="a-toolbar"><div role="group" aria-label="Фильтр заявок">{([['all', 'Все'], ['current', 'В процессе'], ['finished', 'Завершённые']] as const).map(([id, title]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{title}</button>)}</div><button className="a-add" onClick={onExplore}><Plus size={16} />Выбрать олимпиаду</button></div>
    {entries.length ? <div className="a-grid">{entries.map(entry => {
      const item = opportunities.find(o => o.id === entry.id)!
      const tracking = verifiedTracking(entry)
      const action = tracking.evidence?.phase === 'results' ? 'Посмотреть результаты' : tracking.evidence?.phase === 'submitted' ? 'Открыть заявку' : 'Открыть олимпиаду'
      const note = tracking.evidence?.phase === 'account-created' ? 'Заявка ещё не подтверждена' : tracking.evidence?.phase === 'submitted' ? 'Ждём решения организатора' : !tracking.evidence ? 'Ждём данные организатора' : null
      const stages = schedules[entry.id] || []
      const nextStage = stages.find(stage => stage.kind !== 'registration' && (!stage.end || daysUntil(stage.end) >= 0))
      return <article className={`a-card a-${themeFor(entry.id)}`} key={entry.id}>
        <div className="a-cover"><div className="a-card-top"><span className="a-emblem">{item.mark}</span><span>{item.organizer}</span><button onClick={() => onOpen(entry.id)} aria-label={`Открыть карточку: ${item.title}`}><ArrowUpRight size={20} /></button></div>
        <h2>{item.title}</h2><div className="a-artwork" aria-hidden="true"><img src={`/images/applications/${artwork[themeFor(entry.id)]}.png`} alt="" width="280" height="280" decoding="async" /></div></div>
        <div className={`a-phase ${tracking.evidence ? 'is-verified' : 'is-pending'}`}><h3>{tracking.label}</h3>{note && <p>{note}</p>}</div>
        {nextStage && tracking.evidence && !['account-created','submitted'].includes(tracking.evidence.phase) && <div className="a-calendar-line"><span>Календарь · {nextStage.title}</span><strong>{nextStage.dateLabel}</strong></div>}
        <footer className="a-card-footer"><a className="a-action" href={item.source} target="_blank" rel="noreferrer">{action}<span><ArrowUpRight size={22} /></span></a>{tracking.evidence ? <a className="a-evidence" href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(tracking.evidence.messageId)}`} target="_blank" rel="noreferrer">Письмо-подтверждение <ArrowUpRight size={16} /></a> : <span className="a-local-note">Обновится автоматически</span>}</footer>
      </article>
    })}</div> : <div className="a-empty"><span><ClipboardList size={32} /></span><h2>{participation.length ? 'В этой подборке пока тихо' : 'Первая заявка — начало большого пути'}</h2><p>{participation.length ? 'Переключись на все заявки или выбери новую олимпиаду.' : 'Выбери олимпиаду и нажми «Отслеживать». Здесь появится её отдельная карточка с этапами.'}</p><button onClick={participation.length ? () => setFilter('all') : onExplore}>{participation.length ? 'Все заявки' : 'Найти свою олимпиаду'}<ArrowRight size={18} /></button></div>}

  </section>
}
