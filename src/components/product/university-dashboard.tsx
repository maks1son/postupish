import { useState, type KeyboardEvent } from 'react'
import { ArrowUpRight, Check, GraduationCap, Settings2 } from 'lucide-react'
import { universities } from './universities'
import { checkedAt, opportunities } from './opportunities-data'
import { daysUntil, schedules } from './season-data'
import { sitePath } from '@/lib/site-path'
import UniversityPicker from './university-picker'

export default function UniversityDashboard({ selected, onChange, onOpen }: { selected: string[]; onChange: (ids: string[]) => void; onOpen: (id: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [active, setActive] = useState('all')
  const [expanded, setExpanded] = useState(false)
  const choices = universities.filter(u => selected.includes(u.id))
  const current = choices.find(u => u.id === active)
  const activeId = current?.id || 'all'
  const tabs = [{ id: 'all', name: 'Все вузы' }, ...choices]
  const selectTab = (id: string) => { setActive(id); setExpanded(false) }
  const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1
    if (next < 0) return
    event.preventDefault(); selectTab(tabs[next].id)
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus()
  }
  const events = (current ? [current] : choices).flatMap(u => opportunities.filter(o => (u.opportunityIds as readonly string[]).includes(o.id)).map(o => {
    const stage = schedules[o.id]?.find(s => (s.end && daysUntil(s.end) >= 0) || (s.start && daysUntil(s.start) >= 0))
    const date = stage?.start && daysUntil(stage.start) >= 0 ? stage.start : stage?.end || o.date
    const expired = !!date && daysUntil(date) < 0
    return { ...o, university: u.name, label: stage ? `${stage.title} · ${stage.dateLabel}` : expired ? 'Срок прошёл · ждём новый календарь' : o.dateLabel, sort: expired ? '9999' : date || '9998' }
  })).sort((a,b) => a.sort.localeCompare(b.sort))
  const cover = current || choices[0]
  return <section className="u-dashboard" aria-labelledby="my-universities-title"><header className="u-dashboard-heading"><div><span className="v-eyebrow">Туда, где хочется быть</span><h2 id="my-universities-title">Мои вузы<span>.</span></h2></div><button onClick={() => setEditing(!editing)} aria-expanded={editing}>{editing ? <Check size={16} /> : <Settings2 size={16} />}{editing ? 'Готово' : 'Выбрать вузы'}</button></header>
    {editing && <div className="u-dashboard-editor"><h3>Куда бы ты хотел поступить?</h3><UniversityPicker selected={selected} onChange={onChange} /></div>}
    {cover ? <div className="u-compact-board">
      <div className="u-board-tabs" role="tablist" aria-label="События выбранных вузов">{tabs.map((tab,index) => <button key={tab.id} id={`u-tab-${tab.id}`} role="tab" aria-selected={activeId === tab.id} aria-controls="u-board-panel" tabIndex={activeId === tab.id ? 0 : -1} onKeyDown={event => navigateTabs(event,index)} onClick={() => selectTab(tab.id)}>{tab.name}{tab.id === 'all' && <span>{choices.length}</span>}</button>)}</div>
      <div id="u-board-panel" className="u-board-content" role="tabpanel" aria-labelledby={`u-tab-${activeId}`}>
        <div className="u-board-cover" key={cover.id}><img src={sitePath(`images/campus/${cover.photo}`)} alt="" loading="lazy" /><div><small>{current ? current.city : 'Твои ориентиры'}</small><h3>{current ? current.name : 'Следующий шаг — ближе'}</h3></div><GraduationCap size={23} /></div>
        <div className="u-board-agenda">{events.length ? <>{events.slice(0,expanded ? undefined : 2).map(o => <button className="u-agenda-event" key={o.id} onClick={() => onOpen(o.id)}><span className="u-agenda-mark">{o.mark}</span><span className="u-agenda-copy"><strong>{o.title}</strong><small>{!current && `${o.university} · `}{o.label}</small></span><ArrowUpRight size={18} /></button>)}{events.length > 2 && <button className="u-board-more" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>{expanded ? 'Свернуть' : `Показать ещё · ${events.length - 2}`}<span>{expanded ? '−' : '+'}</span></button>}<p className="u-board-source">Подборка проверена {checkedAt} · источники в карточках</p></> : <div className="u-no-events"><strong>Календарь ещё пополняется</strong><p>Пока нет проверенных событий этого вуза.</p></div>}</div>
      </div>
    </div> : !editing && <button className="u-dashboard-empty" onClick={() => setEditing(true)}><GraduationCap size={26} /><span><strong>Сначала — вуз мечты</strong><small>Выбери вузы, чтобы видеть их олимпиады рядом.</small></span><ArrowUpRight size={21} /></button>}
  </section>
}
