import { useState, type KeyboardEvent } from 'react'
import { ArrowUpRight, Check, ChevronDown, Plus } from 'lucide-react'
import { sitePath } from '@/lib/site-path'
import { universities } from './universities'
import { opportunities } from './opportunities-data'
import type { Participation } from './season-data'
import { seasonTiming } from './season-status'
import { eligibility } from './season-eligibility'
import type { SeasonFamilyId } from './season-taxonomy'
import type { SeasonAudience } from './season-audience'
import { effectiveEntry } from './tracking-state'
import { useOverviewView } from './orbit/personal-view'
import { dateText } from './orbit/personal-day'
import UniversityPicker from './university-picker'
import credits from '../../../public/images/campus/credits.json'

type Props = {
  selected: string[]
  onChange: (ids: string[]) => void
  onOpen: (id: string, focus?: readonly SeasonFamilyId[]) => void
  audience?: SeasonAudience
  grade?: string
  participation?: Participation[]
  now?: Date
}

export default function UniversityDashboard({ selected, onChange, onOpen, grade, participation, audience, now = new Date() }: Props) {
  const [editing, setEditing] = useState(false)
  const [active, setActive] = useOverviewView<string>('university', 'all', ['all', ...selected])
  const [expanded, setExpanded] = useOverviewView<boolean>('universities', false)
  const choices = universities.filter(u => selected.includes(u.id))
  const current = choices.find(u => u.id === active)
  const activeId = current?.id || 'all'
  const tabs = [{ id: 'all', name: 'Все вузы' }, ...choices]
  const selectTab = (id: string) => { setActive(id); setExpanded(false) }
  const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1
    if (next < 0) return
    event.preventDefault()
    selectTab(tabs[next].id)
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus()
  }
  const seen = new Set<string>()
  const events = (current ? [current] : choices).flatMap(u => opportunities.flatMap(item => {
    if (!(u.opportunityIds as readonly string[]).includes(item.id) || seen.has(item.id)) return []
    seen.add(item.id)
    const match = audience?.get(item.id)
    const decision = eligibility(match ?? item, grade)
    const entry = participation?.find(p => p.id === item.id)
    const upcoming = decision.fits === true
      ? seasonTiming(match ?? item.id, entry && effectiveEntry(entry), now, grade).upcoming
      : undefined
    const caption = decision.fits === true ? upcoming?.caption || 'Нет предстоящих дат' : decision.reason || decision.label
    return [{ item, university: u.name, upcoming, caption, subjects: match?.familyIds }]
  })).sort((a, b) => (a.upcoming?.date || '9999').localeCompare(b.upcoming?.date || '9999'))
  const cover = current || choices[0]
  const credit = credits.find(c => c.file === cover?.photo)
  return <section className="my-uni" aria-labelledby="my-universities-title">
    <header className="my-heading">
      <h2 className="orbit-heading" id="my-universities-title">Мои вузы</h2>
      <button className="my-link" onClick={() => setEditing(!editing)} aria-expanded={editing}>
        {editing ? <Check size={17} /> : <Plus size={17} />}{editing ? 'Готово' : 'Выбрать вузы'}
      </button>
    </header>
    {editing ? <UniversityPicker selected={selected} onChange={onChange} /> : cover ? <>
      <div className="my-filters my-uni-tabs" role="tablist" aria-label="События выбранных вузов">
        {tabs.map((tab, index) => <button key={tab.id} id={'u-tab-' + tab.id} role="tab" aria-selected={activeId === tab.id}
          aria-controls="u-board-panel" tabIndex={activeId === tab.id ? 0 : -1} onKeyDown={event => navigateTabs(event, index)}
          onClick={() => selectTab(tab.id)}>{tab.name}{tab.id === 'all' && <span>{choices.length}</span>}</button>)}
      </div>
      <div id="u-board-panel" className="my-uni-board" role="tabpanel" aria-labelledby={'u-tab-' + activeId}>
        <figure>
          <img src={sitePath('images/campus/' + cover.photo)} alt={credit?.alt || cover.name} loading="lazy" />
          <figcaption>{cover.name}{credit && <> · <a href={credit.source} target="_blank" rel="noreferrer">{credit.author}</a>{' '}
            <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a></>}</figcaption>
        </figure>
        <div>
          {events.length ? events.slice(0, expanded ? undefined : 2).map(({ item, university, upcoming, caption, subjects }) => {
            const when = upcoming && dateText(upcoming, now, true)
            return <div key={item.id} className="my-entry">
              <button className="my-entry-open" data-day-return={'university:' + item.id} onClick={() => onOpen(item.id, subjects)}>
                <span className="my-copy">
                  <strong>{item.title}</strong>
                  <small>{!current && university + ' · '}{caption}</small>
                </span>
                {when && <span className="my-time orbit-time">{when.day}{when.time && <small>{when.time}</small>}</span>}
                <ArrowUpRight size={17} />
              </button>
            </div>
          }) : <p className="orbit-meta">В подборке пока нет событий этого вуза.</p>}
          {events.length > 2 && <button className="my-link my-expand" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? 'Свернуть' : 'Ещё ' + (events.length - 2)} <ChevronDown size={16} />
          </button>}
        </div>
      </div>
    </> : <p className="orbit-meta">Выбери вузы, чтобы видеть здесь их олимпиады и ближайшие этапы.</p>}
  </section>
}
