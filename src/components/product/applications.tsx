import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Clock3, ClipboardList, Plus } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { daysUntil, schedules, type Participation } from './season-data'
import '@/styles/applications.css'
import { trackingProviders } from './tracking-providers'
import { verifiedTracking } from './tracking-state'
import GmailConnection, { type GmailSync } from './gmail-sync'

export const applicationPhases = [
  { id: 'documents', title: 'Подготовка документов', action: 'Открыть требования', hint: 'Проверь состав заявки и требования организатора.' },
  { id: 'registration', title: 'Регистрация', action: 'Перейти к регистрации', hint: 'Зарегистрируйся в личном кабинете организатора.' },
  { id: 'waiting-round', title: 'Ожидание тура', action: 'Посмотреть расписание', hint: 'Регистрация подтверждена. Подтверждение допуска к конкретному туру пока не получено.' },
  { id: 'round', title: 'Прохождение тура', action: 'Открыть кабинет олимпиады', hint: 'Задания и отправка работы — на сайте организатора.' },
  { id: 'waiting-results', title: 'Ожидание результатов', action: 'Проверить результаты', hint: 'Следи за публикацией результатов на официальном сайте.' },
  { id: 'results', title: 'Просмотр результатов', action: 'Посмотреть результаты', hint: 'Проверь результат тура и условия следующего этапа.' },
  { id: 'finished', title: 'Участие завершено', action: 'Открыть сайт олимпиады', hint: 'Результат и подтверждающие материалы — у организатора.' },
] as const
export type ApplicationPhase = typeof applicationPhases[number]['id']
type Props = { gmailSync: GmailSync; participation: Participation[]; onUpdate: (id: string, changes: Partial<Participation>) => void; onExplore: () => void; onOpen: (id: string) => void }
const themes = ['paper', 'ink', 'olive', 'blue']
const themeFor = (id: string) => ({ hse: 'paper', spbu: 'blue', lomonosov: 'olive', nto: 'ink' }[id] || themes[Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0) % themes.length])
export default function Applications({ gmailSync, participation, onExplore, onOpen }: Props) {
  const [filter, setFilter] = useState<'all' | 'current' | 'finished'>('all')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  const entries = filter === 'finished' ? [] : participation
  return <section className="a-page"><header className="a-heading"><span>Каждое участие — свой путь</span><h1 ref={heading} tabIndex={-1}>Мои заявки</h1><p>Текущий этап и следующий шаг — для каждой олимпиады.</p></header>
    <GmailConnection sync={gmailSync} />
    <div className="a-toolbar"><div role="group" aria-label="Фильтр заявок">{([['all', 'Все'], ['current', 'В процессе'], ['finished', 'Завершённые']] as const).map(([id, title]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{title}</button>)}</div><button className="a-add" onClick={onExplore}><Plus size={16} />Выбрать олимпиаду</button></div>
    {entries.length ? <div className="a-grid">{entries.map(entry => {
      const item = opportunities.find(o => o.id === entry.id)!
      const tracking = verifiedTracking(entry)
      const phase = tracking.phase
      const index = applicationPhases.findIndex(p => p.id === phase)
      const current = index >= 0 ? applicationPhases[index] : { title: tracking.label, action: 'Открыть сайт олимпиады', hint: trackingProviders.some(p => p.id === entry.id) ? 'Проверяем письма организатора. Когда придёт подтверждение, заявка обновится автоматически.' : 'Источник статуса этой олимпиады ещё не подключён. Без подтверждения этап не выставляем.' }
      const stages = schedules[entry.id] || []
      const nextStage = stages.find(stage => stage.kind !== 'registration' && (!stage.end || daysUntil(stage.end) >= 0))
      return <article className={`a-card a-${themeFor(entry.id)}`} key={entry.id}>
        <div className="a-card-top"><span className="a-emblem">{item.mark}</span><span>{item.organizer}<small>{item.tags.slice(0, 2).join(' · ')}</small></span><button onClick={() => onOpen(entry.id)} aria-label={`Открыть карточку: ${item.title}`}><ArrowUpRight size={20} /></button></div>
        <h2>{item.title}</h2><div className={`a-phase ${tracking.evidence ? 'is-verified' : 'is-pending'}`}><span className="a-step-number">{tracking.evidence ? <Check size={34} strokeWidth={1.7} /> : <Clock3 size={32} strokeWidth={1.5} />}</span><div><span>{tracking.evidence ? 'Подтверждено автоматически' : 'Проверяем статус'}</span><h3>{tracking.label}</h3></div></div>
        <div className="a-auto-state"><span className={`a-auto-dot ${tracking.evidence ? 'confirmed' : ''}`} />{tracking.evidence ? 'Источник — письмо организатора' : trackingProviders.some(p => p.id === entry.id) ? (gmailSync.state?.connected ? 'Gmail подключён · ждём письмо' : 'Подключи Gmail для проверки') : 'Подключение источника готовится'}</div>
        <div className="a-next"><span>На что обратить внимание</span><p>{tracking.evidence?.phase === 'account-created' ? 'Личный кабинет создан. Заявка на участие ещё не подтверждена — ждём отдельное письмо организатора.' : tracking.evidence?.phase === 'submitted' ? 'Организатор подтвердил получение заявки. Допуск к туру будет отдельным событием.' : current.hint}</p>{nextStage && tracking.evidence && !['account-created','submitted'].includes(tracking.evidence.phase) && <div className="a-date"><strong><span>В календаре олимпиады</span>{nextStage.title}</strong><span>{nextStage.dateLabel}</span></div>}</div>
        <div className="a-route" aria-label="Этапы заявки">{applicationPhases.map((p, i) => <span key={p.id} title={p.title} className={i === index ? 'current' : ''} />)}</div>
        <a className="a-action" href={item.source} target="_blank" rel="noreferrer">{tracking.evidence?.phase === 'submitted' ? 'Открыть заявку у организатора' : current.action}<span><ArrowUpRight size={19} /></span></a>{tracking.evidence ? <a className="a-evidence" href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(tracking.evidence.messageId)}`} target="_blank" rel="noreferrer">Из письма Gmail · {new Date(tracking.evidence.receivedAt).toLocaleDateString('ru-RU')} ↗</a> : <small className="a-local-note">Мы обновим карточку, когда появится подтверждение</small>}
      </article>
    })}</div> : <div className="a-empty"><span><ClipboardList size={32} /></span><h2>{participation.length ? 'В этой подборке пока тихо' : 'Первая заявка — начало большого пути'}</h2><p>{participation.length ? 'Переключись на все заявки или выбери новую олимпиаду.' : 'Выбери олимпиаду и нажми «Отслеживать». Здесь появится её отдельная карточка с этапами.'}</p><button onClick={participation.length ? () => setFilter('all') : onExplore}>{participation.length ? 'Все заявки' : 'Найти свою олимпиаду'}<ArrowRight size={18} /></button></div>}
    <p className="a-footnote">Автотрекинг работает по распознанным письмам после подключения Gmail. Неподтверждённые этапы остаются в ожидании. Точные сроки и требования — у организатора.</p>
  </section>
}
