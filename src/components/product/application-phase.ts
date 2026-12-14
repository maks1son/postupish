import { participationLabels, type Participation, type ParticipationStatus } from './season-data.ts'
import { verifiedTracking } from './tracking-state.ts'

export type ApplicationPhaseOption = {
  id: NonNullable<Participation['applicationPhase']>
  title: string
  note: string
  badge: string
  status: ParticipationStatus
}

export const applicationPhaseOptions: ApplicationPhaseOption[] = [
  { id: 'documents', title: 'Планирую участие', note: 'Следить за сроками, не отмечая подачу', badge: 'В календаре', status: 'planned' },
  { id: 'registration', title: 'Регистрация пройдена', note: 'Заявка отправлена организатору', badge: 'Заявка подана', status: 'registered' },
  { id: 'waiting-round', title: 'Ожидание тура', note: 'Жду расписания или допуска', badge: 'Жду тур', status: 'registered' },
  { id: 'round', title: 'Тур пройден / Работа отправлена', note: 'Задания выполнены, работа сдана на проверку', badge: 'Работа сдана', status: 'active' },
  { id: 'waiting-results', title: 'Ожидание результатов', note: 'Жду итогов проверки', badge: 'Жду результаты', status: 'waiting' },
  { id: 'results', title: 'Результаты оглашены', note: 'Организатор опубликовал итоги', badge: 'Итоги объявлены', status: 'finished' },
  { id: 'finished', title: 'Участие завершено', note: 'Больше не планирую этапов', badge: 'Завершено', status: 'finished' },
]

export function evidenceOrigin(source?: string) {
  if (source?.startsWith('extension-')) return 'Из расширения'
  if (source?.startsWith('tracker-')) return 'Из трекера'
  return 'Из Gmail'
}

export function getEntryPhase(entry: Participation) {
  const { evidence, label, phase } = verifiedTracking(entry)
  // Opening a cabinet is not an application. Keep later manual updates editable.
  const locked = Boolean(evidence && evidence.phase !== 'account-created')
  if (evidence && (locked || entry.status === 'planned')) {
    const note = {
      'account-created': 'Создание кабинета не означает подачу заявки.',
      'submitted': 'Ждём подтверждения организатора.',
      'waiting-round': 'Следи за расписанием и условиями допуска.',
      'round-submitted': 'Работа отправлена на проверку. Результаты ещё не получены.',
      'admitted': evidence.details,
      'results': evidence.details,
    }[evidence.phase]
    return {
      evidence, locked, label, note,
      id: locked ? phase : 'documents',
      origin: evidenceOrigin(evidence.source) + (evidence.phase === 'submitted' ? ' · ждём подтверждения' : ''),
    }
  }
  const option = applicationPhaseOptions.find(o => o.id === entry.applicationPhase)
  // Old active records do not say whether the work was submitted.
  const fallback = entry.status === 'active' ? undefined : applicationPhaseOptions.find(o => o.status === entry.status)
  const id = option?.id ?? (entry.status === 'finished' ? 'finished' : fallback?.id)
  return {
    id, locked, evidence: undefined, note: undefined,
    label: option?.badge ?? (entry.status === 'planned' ? 'В календаре' : participationLabels[entry.status]),
    origin: id === 'documents' && !option ? 'Без отметки' : 'Твоя отметка',
  }
}
