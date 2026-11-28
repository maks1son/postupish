import { sitePath } from '@/lib/site-path'
import { trackingProviders } from './tracking-providers'
import { nextScheduledStage } from './opportunity-timing'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, ClipboardList, Clock, Plus, Send, Sparkles, Trophy, X } from 'lucide-react'
import { opportunities } from './opportunities-data'
import { type Participation, type ParticipationStatus } from './season-data'
import '@/styles/applications.css'
import { verifiedTracking } from './tracking-state'
import GmailConnection, { type GmailSync } from './gmail-sync'

export type ApplicationPhaseOption = {
  id: 'documents' | 'registration' | 'waiting-round' | 'round' | 'waiting-results' | 'results' | 'finished'
  title: string
  note: string
  badge: string
  status: ParticipationStatus
}

export const applicationPhaseOptions: ApplicationPhaseOption[] = [
  {
    id: 'documents',
    title: 'Планирую участие',
    note: 'В твоём календаре · следи за датами регистрации',
    badge: 'В календаре',
    status: 'planned',
  },
  {
    id: 'registration',
    title: 'Регистрация пройдена',
    note: 'Заявка подана оргкомитету',
    badge: 'Заявка подана',
    status: 'registered',
  },
  {
    id: 'waiting-round',
    title: 'Ожидание тура',
    note: 'Регистрация закрыта · ждём расписания и допуска',
    badge: 'Ожидание тура',
    status: 'registered',
  },
  {
    id: 'round',
    title: 'Тур пройден / Работа отправлена',
    note: 'Задания выполнены · работа сдана на проверку',
    badge: 'Работа сдана',
    status: 'active',
  },
  {
    id: 'waiting-results',
    title: 'Ожидание результатов',
    note: 'Идёт проверка работ оргкомитетом',
    badge: 'Проверка работ',
    status: 'waiting',
  },
  {
    id: 'results',
    title: 'Результаты оглашены',
    note: 'Итоги опубликованы на сайте организатора',
    badge: 'Итоги',
    status: 'finished',
  },
  {
    id: 'finished',
    title: 'Участие завершено',
    note: 'Сезон олимпиады подошёл к концу',
    badge: 'Завершено',
    status: 'finished',
  },
]

type Props = {
  gmailSync: GmailSync
  participation: Participation[]
  onUpdate: (id: string, changes: Partial<Participation>) => void
  onRemove: (id: string) => void
  onExplore: () => void
  onOpen: (id: string) => void
}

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
const themeFor = (id: string) =>
  ({ hse: 'paper', spbu: 'blue', lomonosov: 'olive', nto: 'ink' }[id] ||
    themes[Array.from(id).reduce((sum, c) => sum + c.charCodeAt(0), 0) % themes.length])

function getEntryPhase(entry: Participation) {
  const tracking = verifiedTracking(entry)
  if (tracking.evidence) {
    const isResults = tracking.evidence.phase === 'results'
    const isRoundSubmitted = tracking.evidence.phase === 'round-submitted'
    const isAccount = tracking.evidence.phase === 'account-created'
    const isSubmitted = tracking.evidence.phase === 'submitted'
    return {
      title: tracking.label,
      note: isAccount
        ? 'Заявка ещё не подтверждена'
        : isSubmitted
          ? 'Ждём решения организатора'
          : isRoundSubmitted
            ? 'Работа принята системой · ждём результатов проверки'
            : tracking.evidence.phase === 'waiting-round'
              ? 'Допуск подтверждён · следи за датой тура'
              : tracking.evidence.details || null,
      badge: isRoundSubmitted ? 'Этап завершён' : isResults ? 'Итоги' : 'Подтверждено в Gmail',
      isVerified: true,
      phaseId: tracking.phase,
      Icon: isRoundSubmitted ? Send : isResults ? Trophy : CheckCircle2,
    }
  }

  if (entry.applicationPhase) {
    const opt = applicationPhaseOptions.find(o => o.id === entry.applicationPhase)
    if (opt) {
      return {
        title: opt.title,
        note: opt.note,
        badge: opt.badge,
        isVerified: false,
        phaseId: opt.id,
        Icon: opt.id === 'results' ? Trophy : opt.id === 'round' ? Send : opt.id === 'registration' || opt.id === 'waiting-round' ? CheckCircle2 : Clock,
      }
    }
  }

  if (entry.status && entry.status !== 'planned') {
    const opt = applicationPhaseOptions.find(o => o.status === entry.status)
    if (opt) {
      return {
        title: opt.title,
        note: opt.note,
        badge: opt.badge,
        isVerified: false,
        phaseId: opt.id,
        Icon: opt.id === 'results' ? Trophy : opt.id === 'round' ? Send : CheckCircle2,
      }
    }
  }

  return {
    title: 'В твоём календаре',
    note: null,
    badge: 'В календаре',
    isVerified: false,
    phaseId: 'documents',
    Icon: Clock,
  }
}

export default function Applications({
  gmailSync,
  participation,
  onExplore,
  onOpen,
  onRemove,
  onUpdate,
}: Props) {
  const [filter, setFilter] = useState<'all' | 'current' | 'results'>('all')
  const [editingEntry, setEditingEntry] = useState<Participation | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])

  const entries = participation.filter(entry => {
    if (filter === 'all') return true
    const info = getEntryPhase(entry)
    if (filter === 'results') return info.phaseId === 'results' || info.phaseId === 'finished'
    return info.phaseId !== 'results' && info.phaseId !== 'finished'
  })

  return (
    <section className="a-page">
      <header className="a-heading">
        <h1 ref={heading} tabIndex={-1}>
          Мои заявки
        </h1>
      </header>

      <div className="a-sync-panels">
        <GmailConnection sync={gmailSync} />
      </div>

      <div className="a-toolbar">
        <div role="group" aria-label="Фильтр заявок">
          {([
            ['all', 'Все'],
            ['current', 'В процессе'],
            ['results', 'Результаты'],
          ] as const).map(([id, title]) => (
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {title}
            </button>
          ))}
        </div>
        <button className="a-add" onClick={onExplore}>
          <Plus size={16} />
          Выбрать олимпиаду
        </button>
      </div>

      {entries.length ? (
        <>
          <div className="a-grid">
            {entries.map(entry => {
              const item = opportunities.find(o => o.id === entry.id)!
              const phaseInfo = getEntryPhase(entry)
              const action =
                phaseInfo.phaseId === 'results'
                  ? 'Посмотреть результаты'
                  : phaseInfo.phaseId === 'round'
                    ? 'Открыть олимпиаду'
                    : 'Открыть олимпиаду'
              const nextStage = nextScheduledStage(entry.id, new Date(), true)
              const campusCover = campusCovers[item.id]
              const PhaseIcon = phaseInfo.Icon

              return (
                <article
                  className={`a-card a-${themeFor(entry.id)} a-card-interactive`}
                  key={entry.id}
                  onClick={() => setEditingEntry(entry)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setEditingEntry(entry)
                    }
                  }}
                  title="Нажмите на карточку, чтобы изменить этап или статус"
                >
                  <div className={`a-cover${campusCover ? ' a-cover-campus' : ''}`}>
                    {campusCover && (
                      <img
                        className="a-campus-photo"
                        src={sitePath(`/images/campus/${campusCover}`)}
                        alt=""
                        loading="eager"
                        decoding="async"
                      />
                    )}
                    <div className="a-card-top">
                      <span className="a-emblem">{item.mark}</span>
                      <span>{item.organizer}</span>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          onOpen(entry.id)
                        }}
                        aria-label={`Открыть карточку: ${item.title}`}
                      >
                        <ArrowUpRight size={20} />
                      </button>
                      <button
                        type="button"
                        className="a-untrack"
                        aria-label={`Перестать отслеживать: ${item.title}`}
                        onClick={e => {
                          e.stopPropagation()
                          onRemove(item.id)
                        }}
                      >
                        <X size={17} />
                      </button>
                    </div>
                    <h2>{item.title}</h2>
                    {campusCover ? (
                      <a
                        className="a-campus-credit"
                        href={sitePath('/images/campus/credits.json')}
                        target="_blank"
                        rel="noreferrer"
                        onClick={e => e.stopPropagation()}
                      >
                        Фото кампуса ↗
                      </a>
                    ) : (
                      <svg className="a-cover-pattern" viewBox="0 0 200 200" fill="none" aria-hidden="true">
                        <path d={coverPatterns[themeFor(entry.id)]} stroke="currentColor" strokeWidth="1.25" />
                      </svg>
                    )}
                  </div>

                  <div
                    className={`a-phase ${phaseInfo.isVerified ? 'is-verified' : 'is-pending'} is-phase-${phaseInfo.phaseId}`}
                  >
                    <span className="a-phase-pill">
                      <PhaseIcon size={13} aria-hidden="true" />
                      <span>{phaseInfo.badge}</span>
                    </span>
                    <h3>{phaseInfo.title}</h3>
                    {phaseInfo.note && <p>{phaseInfo.note}</p>}
                  </div>

                  {nextStage && (
                    <div className="a-calendar-line">
                      <span>По календарю · {nextStage.title}</span>
                      <strong>{nextStage.dateLabel}</strong>
                    </div>
                  )}

                  <footer className="a-card-footer">
                    <a
                      className="a-action"
                      href={item.source}
                      target="_blank"
                      rel="noreferrer"
                      onClick={e => e.stopPropagation()}
                    >
                      {action}
                      <span>
                        <ArrowUpRight size={22} />
                      </span>
                    </a>
                    {phaseInfo.isVerified ? (
                      <span className="a-evidence a-evidence-gmail">
                        Подтверждено в Gmail <Check size={14} />
                      </span>
                    ) : (
                      <span className="a-local-note">
                        {trackingProviders.some(p => p.id === entry.id) &&
                        gmailSync.state?.connected &&
                        !gmailSync.error &&
                        !gmailSync.state.error
                          ? 'Проверяем письма в почте'
                          : 'Календарь организатора'}
                      </span>
                    )}
                  </footer>
                </article>
              )
            })}
          </div>

          <p className="a-grid-hint">
            <Sparkles size={14} aria-hidden="true" />
            <span>Нажмите на карточку олимпиады, чтобы изменить этап или статус</span>
          </p>
        </>
      ) : (
        <div className="a-empty">
          <span>
            <ClipboardList size={32} />
          </span>
          <h2>{participation.length ? 'В этой подборке пока тихо' : 'Первая заявка — начало большого пути'}</h2>
          <p>
            {participation.length
              ? 'Переключись на все заявки или выбери новую олимпиаду.'
              : 'Выбери олимпиаду и нажми «Отслеживать». Здесь появится её отдельная карточка с этапами.'}
          </p>
          <button onClick={participation.length ? () => setFilter('all') : onExplore}>
            {participation.length ? 'Все заявки' : 'Найти свою олимпиаду'}
            <ArrowRight size={18} />
          </button>
        </div>
      )}

      {editingEntry &&
        (() => {
          const item = opportunities.find(o => o.id === editingEntry.id)!
          const currentInfo = getEntryPhase(editingEntry)
          return (
            <div className="a-modal-backdrop" onClick={() => setEditingEntry(null)}>
              <div
                className="a-phase-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="phase-dialog-title"
                onClick={e => e.stopPropagation()}
              >
                <header className="a-phase-dialog-header">
                  <div className="a-phase-dialog-title-group">
                    <span className="a-phase-dialog-mark">{item.mark}</span>
                    <div>
                      <h2 id="phase-dialog-title">{item.title}</h2>
                      <p>
                        Текущий этап: <strong>{currentInfo.title}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="a-phase-dialog-close"
                    onClick={() => setEditingEntry(null)}
                    aria-label="Закрыть окно выбора этапа"
                  >
                    <X size={18} />
                  </button>
                </header>

                <div className="a-phase-dialog-body">
                  <p className="a-phase-dialog-prompt">
                    Выбери текущий этап участия — карточка и календарь сразу обновятся:
                  </p>

                  <div className="a-phase-options-list" role="radiogroup" aria-label="Этапы олимпиады">
                    {applicationPhaseOptions.map(opt => {
                      const isSelected =
                        editingEntry.applicationPhase === opt.id ||
                        (!editingEntry.applicationPhase &&
                          (editingEntry.status === opt.status || (!editingEntry.status && opt.id === 'documents')))

                      return (
                        <button
                          type="button"
                          key={opt.id}
                          className={`a-phase-option-card ${isSelected ? 'is-selected' : ''}`}
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
                            onUpdate(editingEntry.id, {
                              applicationPhase: opt.id,
                              status: opt.status,
                              stages: opt.id !== 'documents' ? { registration: 'done' } : {},
                            })
                            setEditingEntry(null)
                          }}
                        >
                          <span className="a-phase-radio-indicator">
                            {isSelected && <Check size={13} strokeWidth={3} />}
                          </span>
                          <div className="a-phase-option-copy">
                            <div className="a-phase-option-row">
                              <strong>{opt.title}</strong>
                              <span className="a-phase-option-tag">{opt.badge}</span>
                            </div>
                            <small>{opt.note}</small>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {editingEntry.syncEvidence && (
                    <div className="a-phase-dialog-sync-note">
                      <span>Для этой олимпиады найдено подтверждение в Gmail.</span>
                      <button
                        type="button"
                        className="a-phase-reset-btn"
                        onClick={() => {
                          onUpdate(editingEntry.id, { applicationPhase: undefined })
                          setEditingEntry(null)
                        }}
                      >
                        Вернуть статус из Gmail
                      </button>
                    </div>
                  )}
                </div>

                <footer className="a-phase-dialog-footer">
                  <button
                    type="button"
                    className="a-phase-dialog-cancel"
                    onClick={() => setEditingEntry(null)}
                  >
                    Закрыть
                  </button>
                </footer>
              </div>
            </div>
          )
        })()}
    </section>
  )
}
