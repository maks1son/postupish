import { Check, Plus } from 'lucide-react'
import { sitePath } from '@/lib/site-path'
import { universities } from './universities'
import credits from '../../../public/images/campus/credits.json'

export default function UniversityPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(v => v !== id) : [...selected, id])
  return <div className="ex-picker">
    <div className="ex-picker-grid" role="group" aria-label="Вузы, в которые хочешь поступить">
      {universities.map(u => {
        const chosen = selected.includes(u.id)
        return <button type="button" key={u.id} aria-pressed={chosen} onClick={() => toggle(u.id)}
          aria-label={u.name + ', ' + u.fullName + ', ' + u.city} title={u.fullName}>
          <img width="66" height="62" decoding="async" alt="" src={sitePath('images/campus/' + u.photo)} />
          <span>{u.name}<small>{u.city.split(' · ')[0]}</small></span>
          {chosen ? <Check aria-hidden="true" size={18} /> : <Plus aria-hidden="true" size={17} />}
        </button>
      })}
    </div>
    <div className="ex-picker-meta">
      <p className="orbit-meta" role="status">{selected.length ? 'Выбрано: ' + selected.length : 'Можно выбрать несколько'}</p>
      <details className="ex-credits"><summary>Фотографии и авторы</summary>
        {credits.filter(c => universities.some(u => u.photo === c.file)).map(c =>
          <p key={c.file}><a href={c.source} target="_blank" rel="noreferrer">{c.alt} · {c.author}</a> · {c.license}</p>
        )}
      </details>
    </div>
  </div>
}
