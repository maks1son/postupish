import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, ClipboardList, Plus } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { daysUntil, schedules, type Participation } from './season-data'
import '@/styles/applications.css'
import GmailConnection, { type GmailSync } from './gmail-sync'

export const applicationPhases = [
  { id: 'documents', title: 'Подготовка документов', action: 'Открыть требования', hint: 'Проверь состав заявки и требования организатора.' },
  { id: 'registration', title: 'Регистрация', action: 'Перейти к регистрации', hint: 'Зарегистрируйся в личном кабинете организатора.' },
  { id: 'waiting-round', title: 'Ожидание тура', action: 'Посмотреть расписание', hint: 'Расписание и допуск к туру проверь у организатора.' },
  { id: 'round', title: 'Прохождение тура', action: 'Открыть кабинет олимпиады', hint: 'Задания и отправка работы — на сайте организатора.' },
  { id: 'waiting-results', title: 'Ожидание результатов', action: 'Проверить результаты', hint: 'Следи за публикацией результатов на официальном сайте.' },
  { id: 'results', title: 'Просмотр результатов', action: 'Посмотреть результаты', hint: 'Проверь результат тура и условия следующего этапа.' },
  { id: 'finished', title: 'Участие завершено', action: 'Открыть сайт олимпиады', hint: 'Результат и подтверждающие материалы — у организатора.' },
] as const
export type ApplicationPhase = typeof applicationPhases[number]['id']
type Props = { gmailSync: GmailSync; participation: Participation[]; onUpdate: (id: string, changes: Partial<Participation>) => void; onExplore: () => void; onOpen: (id: string) => void }
const themes = ['paper', 'ink', 'olive', 'blue']
const themeFor = (id: string) => ({ hse: 'paper', spbu: 'blue', lomonosov: 'olive', nto: 'ink' }[id] || themes[Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0) % themes.length])
function phaseFor(entry: Participation): ApplicationPhase {
  if (entry.applicationPhase && applicationPhases.some(p => p.id === entry.applicationPhase)) return entry.applicationPhase
  return entry.status === 'finished' ? 'finished' : entry.status === 'waiting' ? 'waiting-results' : entry.status === 'active' ? 'round' : entry.status === 'registered' ? 'waiting-round' : 'documents'
}
export default function Applications({ gmailSync, participation, onUpdate, onExplore, onOpen }: Props) {
  const [filter, setFilter] = useState<'all' | 'current' | 'finished'>('all')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  const entries = participation.filter(p => filter === 'all' || (filter === 'finished' ? phaseFor(p) === 'finished' : phaseFor(p) !== 'finished'))
  return <section className="a-page"><header className="a-heading"><span>Каждое участие — свой путь</span><h1 ref={heading} tabIndex={-1}>Мои заявки</h1><p>Текущий этап и следующий шаг — для каждой олимпиады.</p></header>
    <GmailConnection sync={gmailSync} />
    <div className="a-toolbar"><div role="group" aria-label="Фильтр заявок">{([['all', 'Все'], ['current', 'В процессе'], ['finished', 'Завершённые']] as const).map(([id, title]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{title}</button>)}</div><button className="a-add" onClick={onExplore}><Plus size={16} />Выбрать олимпиаду</button></div>
    {entries.length ? <div className="a-grid">{entries.map(entry => {
      const item = opportunities.find(o => o.id === entry.id)!
      const phase = phaseFor(entry); const index = applicationPhases.findIndex(p => p.id === phase); const current = applicationPhases[index]
      const stages = schedules[entry.id] || []
      const activeStage = stages.find(s => entry.stages[s.id] === 'active')
      const nextStage = activeStage || stages.find(s => entry.stages[s.id] !== 'done' && (!s.end || daysUntil(s.end) >= 0) && (phase === 'documents' || phase === 'registration' ? s.kind === 'registration' : phase === 'results' || phase === 'waiting-results' ? s.kind === 'results' : s.kind === 'round' || s.kind === 'final'))
      return <article className={`a-card a-${themeFor(entry.id)}`} key={entry.id}>
        <div className="a-card-top"><span className="a-emblem">{item.mark}</span><span>{item.organizer}<small>{item.tags.slice(0, 2).join(' · ')}</small></span><button onClick={() => onOpen(entry.id)} aria-label={`Открыть карточку: ${item.title}`}><ArrowUpRight size={20} /></button></div>
        <h2>{item.title}</h2><div className="a-phase"><span className="a-step-number">{phase === 'finished' ? <Check size={34} /> : String(index + 1).padStart(2, '0')}</span><div><span>Твой текущий шаг</span><h3>{current.title}</h3></div></div>
        <label className="a-phase-select">Изменить этап<select aria-label={`Этап заявки: ${item.title}`} value={phase} onChange={e => { const value = e.target.value as ApplicationPhase; onUpdate(entry.id, { applicationPhase: value, status: value === 'finished' ? 'finished' : value === 'waiting-results' || value === 'results' ? 'waiting' : value === 'round' ? 'active' : value === 'waiting-round' ? 'registered' : 'planned' }) }}>{applicationPhases.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        {stages.length > 0 && <label className="a-phase-select">Тур / этап олимпиады<select aria-label={`Тур олимпиады: ${item.title}`} value={activeStage?.id || ''} onChange={e => { const stages = Object.fromEntries(Object.entries(entry.stages).filter(([, state]) => state !== 'active')); if (e.target.value) stages[e.target.value] = 'active'; onUpdate(entry.id, { stages }) }}><option value="">Выбрать этап</option>{stages.map(stage => <option key={stage.id} value={stage.id}>{stage.title}</option>)}</select></label>}
        <div className="a-next"><span>На что обратить внимание</span><p>{current.hint}</p>{nextStage && phase !== 'finished' && <div className="a-date"><strong>{nextStage.title}</strong><span>{nextStage.dateLabel}</span></div>}</div>
        <div className="a-route" aria-label="Этапы заявки">{applicationPhases.map((p, i) => <span key={p.id} title={p.title} className={i === index ? 'current' : ''} />)}</div>
        <a className="a-action" href={item.source} target="_blank" rel="noreferrer">{current.action}<span><ArrowUpRight size={19} /></span></a>{entry.syncEvidence ? <a className="a-evidence" href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(entry.syncEvidence.messageId)}`} target="_blank" rel="noreferrer">Из письма Gmail · {new Date(entry.syncEvidence.receivedAt).toLocaleDateString('ru-RU')} ↗</a> : <small className="a-local-note">Статус отмечен вручную · подключи Gmail для автотрекинга</small>}
      </article>
    })}</div> : <div className="a-empty"><span><ClipboardList size={32} /></span><h2>{participation.length ? 'В этой подборке пока тихо' : 'Первая заявка — начало большого пути'}</h2><p>{participation.length ? 'Переключись на все заявки или выбери новую олимпиаду.' : 'Выбери олимпиаду и нажми «Отслеживать». Здесь появится её отдельная карточка с этапами.'}</p><button onClick={participation.length ? () => setFilter('all') : onExplore}>{participation.length ? 'Все заявки' : 'Найти свою олимпиаду'}<ArrowRight size={18} /></button></div>}
    <p className="a-footnote">Автотрекинг работает по распознанным письмам после подключения Gmail. Остальные этапы можно отметить вручную. Точные сроки и требования — у организатора.</p>
  </section>
}
