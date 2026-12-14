import { ArrowUpRight, CalendarDays, Check, ChevronDown, Plus } from 'lucide-react'
import { eligibility } from '../season-eligibility'
import { queueGroup } from '../season-queue'
import { seasonAdmissionOnly, seasonRegistrationLinks, seasonSources } from '../season-catalog'
import { dateText } from '../orbit/personal-day'
import { getEntryPhase } from '../application-phase'
import { day, type Entry } from './desk'

export type Facts = 'profiles' | 'conditions' | 'stages'

type RowProps = {
  record: Entry
  grade: string
  now: Date
  month: string
  shown?: Facts
  toggle: (panel: Facts) => void
  calendar: (date: string, id: string) => void
  open: (id: string) => void
  track: (id: string) => void
  apply: (id: string) => void
}

export function SeasonRow({ record, grade, now, month, shown, toggle, calendar, open, track, apply }: RowProps) {
  const { id, opportunity: item, profiles, entry, timing, gradeMatch, periodStage, publicDates } = record
  const restricted = seasonAdmissionOnly.has(id)
  const directory = item.sourceKind === 'directory'
  const commonDate = publicDates?.upcoming
  const datedStage = periodStage ?? (commonDate && timing.stages.find(s => s.id === commonDate.stageId))
  const suitability = datedStage ? eligibility(record, grade, datedStage) : gradeMatch
  const suitable = suitability.fits === true
  const limited = !!grade && !suitable
  const direct = !directory && !restricted && item.category !== 'Программы' && suitable
  const register = direct && timing.registrationOpen && timing.applied === 'none'
  const registration = register ? timing.milestones.find(s => s.registration) : undefined
  const next = timing.upcoming
  const primary = registration && (!next || registration.date <= next.date) ? registration : next ?? timing.today ?? commonDate
  const noRegistrationDate = (publicDates ?? timing).registrationUnknown && primary
  const parallel = primary?.registration && primary.date === timing.today?.date
  const date = periodStage ? periodStage.start ?? periodStage.end : primary?.date
  // A stage can span months. A January hit for a Sep–Jan window should
  // open its January deadline, not the first day of a month-long filter.
  const target = periodStage && !date?.startsWith(month)
    ? periodStage.end?.startsWith(month) ? periodStage.end : month + '-01'
    : date
  const when = primary && !periodStage ? dateText(primary, now) : undefined
  const urgent = !limited && queueGroup(record) === 'urgent' && (!periodStage || (primary?.date.startsWith(month) &&
    (periodStage.end === primary.date || periodStage.start === primary.date)))
  const caption = periodStage ? periodStage.title
    : limited ? (commonDate ? commonDate.caption + ' · ' : '') + suitability.label
    : !primary && grade && timing.stages.length && !timing.eligibleStages.length ? 'Проверь условия этапов'
    : entry?.status === 'finished' ? 'Нет предстоящих действий'
    : !primary ? timing.status === 'closed' ? 'Новые этапы не объявлены' : 'Проверенной даты пока нет'
    : parallel ? 'Регистрация и сдача работы'
    : primary.caption + (primary.today ? ' · идёт сейчас' : '')
  const caution = limited || (grade && suitability.reason && !restricted) ? suitability.reason : ''
  const status = entry && getEntryPhase(entry)
  const sources = (seasonSources[id] ?? []).filter(url => url !== item.source)
  const openLabel = directory ? 'Официальный перечень' : restricted ? 'Расписание организатора'
    : limited ? 'Условия участия'
    : register ? 'Открыть регистрацию' : 'К организатору'
  const factsId = 'season-facts-' + id
  const chronology = shown === 'stages' ? timing.stages.slice().sort((a, b) =>
    (a.start ?? a.end ?? '9999-12-31').localeCompare(b.start ?? b.end ?? '9999-12-31')) : []
  const tab = (panel: Facts, title: string) => <button type="button" aria-expanded={panel === shown}
    aria-controls={panel === shown ? factsId : undefined} onClick={() => toggle(panel)}>
    {title}<ChevronDown size={14} aria-hidden />
  </button>
  return <article className="season-entry" data-opportunity={id} data-fit={suitability.state} data-urgent={urgent || undefined}
    data-status={timing.applied !== 'none' ? 'applied' : timing.status} aria-labelledby={'season-item-' + id}>
    <div className="season-entry-date">
      {date && target ? <button type="button" className="season-entry-calendar" onClick={() => calendar(target, id)}
        aria-label={item.title + ': календарь, ' + (periodStage?.dateLabel ?? day(date)) + (when?.time ? ', до ' + when.time : '')}>
        {periodStage ? <span>{periodStage.dateLabel}</span> : <>
          <time dateTime={primary?.closesAt && when?.time ? primary.closesAt : date}>
            <strong className="orbit-number">{Number(date.slice(8))}</strong> {day(date).split(' ')[1]}
          </time>
          {when?.time && <small className="season-entry-time">до {when.time}</small>}
        </>}
        <span className="season-entry-link" aria-hidden><CalendarDays size={15} /><span>В календарь</span></span>
      </button> : <span className="season-entry-undated">{limited ? 'Условия' : timing.status === 'closed' ? 'Завершено' : 'Без даты'}</span>}
    </div>
    <div className="season-entry-main">
      <h3 id={'season-item-' + id}><button type="button" onClick={() => open(id)}>{item.title}</button></h3>
      <p>{caption}{(!limited || periodStage) && suitability.label && <small className="season-grade-range"> · {suitability.label}</small>}</p>
      {caution && <small className="season-grade-note">{caution}</small>}
      {when?.localDateTime && <small className="season-entry-local">По местному времени: {when.localDateTime}</small>}
      {(status || restricted || noRegistrationDate || item.category !== 'Олимпиады') && <div className="season-entry-meta">
        {status && <span data-mark={timing.applied}>{status.origin === 'Без отметки' ? 'Отслеживается' : status.label}
          {status.origin !== 'Без отметки' && <small> · {status.origin === 'Твоя отметка' ? 'твоя отметка' : status.origin}</small>}
        </span>}
        {item.category !== 'Олимпиады' && <span>{item.category}</span>}
        {restricted && <span>Только по допуску</span>}
        {noRegistrationDate && <span>Даты регистрации нужно уточнить</span>}
      </div>}
    </div>
    <div className="season-entry-actions">
      <a className={'season-primary ' + (urgent && (primary?.today || (register && primary?.registration)) ? 'orbit-action' : 'orbit-quiet')} href={register ? seasonRegistrationLinks[id] ?? item.source : item.source}
        rel="noreferrer" target="_blank">{openLabel} <ArrowUpRight size={17} aria-hidden /></a>
      {direct && timing.applied === 'none' && <button type="button" className="season-secondary"
        onClick={() => apply(id)} aria-label={'Отметить подачу: ' + item.title}><Check size={16} aria-hidden /> Отметить подачу</button>}
    </div>
    <div className="season-facts">
      {item.category !== 'Программы' && !entry && <button type="button" className="season-secondary season-follow"
        onClick={() => track(id)} aria-label={'Отслеживать: ' + item.title}><Plus size={16} aria-hidden /> Отслеживать</button>}
      {profiles.length > 0 && tab('profiles', 'Профили' + (profiles.length > 1 ? ' · ' + profiles.length : ''))}
      {tab('conditions', 'Условия')}
      {timing.stages.length > 0 && tab('stages', 'Этапы')}
    </div>
    {shown && <div id={factsId} className="season-facts-open">
      {shown === 'profiles' && <ul aria-label="Профили">{profiles.map((p, index) => <li key={p.title + index}>
        {p.source ? <a href={p.source} target="_blank" rel="noreferrer">{p.title} ↗</a> : p.title}
        {p.note && <small> · {p.note}</small>}
        {grade && gradeMatch.ineligibleProfiles.includes(p.title) && <small> · другой класс</small>}
        {grade && gradeMatch.conditionalProfiles.includes(p.title) && <small> · проверь условия участия</small>}
        {grade && gradeMatch.unknownProfiles.includes(p.title) && <small> · класс нужно уточнить</small>}
        {p.level && <small> · {p.level} уровень РСОШ</small>}
      </li>)}</ul>}
      {shown === 'conditions' && <>
        <p><strong>{item.category} · {item.organizer}</strong></p>
        {item.dateNote && <p>{item.dateNote}</p>}
        {sources.length > 0 && <ul aria-label="Официальные источники">{sources.map((url, i) => <li key={url}>
          <a href={url} target="_blank" rel="noreferrer">Источник {i + 1} · {new URL(url).hostname} ↗</a>
        </li>)}</ul>}
      </>}
      {shown === 'stages' && <ul aria-label="Этапы">{chronology.map((s, index) => {
        const rule = grade && eligibility(record, grade, s).reason
        return <li key={s.id + index}>
          {s.title}<small> · {s.dateLabel}</small>
          {rule && rule !== caution && <small className="season-grade-note"> · {rule}</small>}
        </li>
      })}</ul>}
    </div>}
  </article>
}
