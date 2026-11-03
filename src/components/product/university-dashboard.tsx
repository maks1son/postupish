import { useState } from 'react'
import { ArrowUpRight, Check, GraduationCap, Settings2 } from 'lucide-react'
import { universities } from './universities'
import { checkedAt, opportunities } from './opportunities-data'
import { daysUntil, schedules } from './season-data'
import { sitePath } from '@/lib/site-path'
import UniversityPicker from './university-picker'

export default function UniversityDashboard({ selected, onChange, onOpen }: { selected: string[]; onChange: (ids: string[]) => void; onOpen: (id: string) => void }) {
  const [editing, setEditing] = useState(false)
  const choices = universities.filter(u => selected.includes(u.id))
  return <section className="u-dashboard" aria-labelledby="my-universities-title"><header className="u-dashboard-heading"><div><span className="v-eyebrow">Туда, где хочется быть</span><h2 id="my-universities-title">Мои вузы<span>.</span></h2></div><button onClick={() => setEditing(!editing)} aria-expanded={editing}>{editing ? <Check size={16} /> : <Settings2 size={16} />}{editing ? 'Готово' : 'Выбрать вузы'}</button></header>
    {editing && <div className="u-dashboard-editor"><h3>Куда бы ты хотел поступить?</h3><UniversityPicker selected={selected} onChange={onChange} /></div>}
    {choices.length ? <div className="u-dashboard-grid">{choices.map(u => {
      const events = opportunities.filter(o => (u.opportunityIds as readonly string[]).includes(o.id)).sort((a, b) => Number(!!a.date && daysUntil(a.date) < 0) - Number(!!b.date && daysUntil(b.date) < 0))
      return <article className="u-university-card" key={u.id}><div className="u-university-cover"><img src={sitePath(`images/campus/${u.photo}`)} alt="" loading="lazy" /><div><small>{u.city}</small><h3>{u.name}</h3></div></div><div className="u-university-events">{events.length ? events.map(o => {
        const stage = schedules[o.id]?.find(s => (s.end && daysUntil(s.end) >= 0) || (s.start && daysUntil(s.start) >= 0))
        const label = stage ? `${stage.title} · ${stage.dateLabel}` : o.date && daysUntil(o.date) < 0 ? 'Указанный срок прошёл · ждём новый календарь' : o.dateLabel
        return <button key={o.id} onClick={() => onOpen(o.id)}><span><strong>{o.title}</strong><small>{label}</small></span><ArrowUpRight size={18} /></button>
      }) : <div className="u-no-events"><GraduationCap size={22} /><strong>Календарь ещё пополняется</strong><p>Пока нет проверенных событий этого вуза в подборке.</p></div>}</div>{events.length > 0 && <p className="u-source-note">Из подборки · проверено {checkedAt}<br />Источники и условия — в карточках событий.</p>}</article>
    })}</div> : !editing && <button className="u-dashboard-empty" onClick={() => setEditing(true)}><GraduationCap size={28} /><span><strong>Сначала — вуз мечты</strong><small>Выбери несколько вузов, чтобы видеть их олимпиады рядом.</small></span><ArrowUpRight size={21} /></button>}
    {choices.length > 0 && <p className="u-dashboard-note">События вузов, которые ты выбрал. Льготы при поступлении зависят от правил вуза, программы и года приёма.</p>}
  </section>
}
