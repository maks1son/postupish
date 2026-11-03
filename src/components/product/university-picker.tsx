import { useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { TiltedGridHero } from '@/components/ui/tilted-grid-hero'
import { universities, universityImages } from './universities'
import credits from '../../../public/images/campus/credits.json'
import '@/styles/universities.css'

export default function UniversityPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const [paused, setPaused] = useState(false)
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter(v => v !== id) : [...selected, id])
  return <div className="u-picker">
    <div className="u-film">
      <TiltedGridHero className="u-curved-film" images={universityImages} speed={6} tileHeight={64} axis={49} aspectRatio={1.5} curve={58} fade={7} paused={paused}
        getImageClassName={image => `u-campus-surface ${selected.includes(universities.find(u => u.name === image.alt)!.id) ? 'is-selected' : ''}`}
        onImageClick={image => { const u = universities.find(u => u.name === image.alt); if (u) toggle(u.id) }}
        renderImageOverlay={image => { const u = universities.find(u => u.name === image.alt)!; const active = selected.includes(u.id); return <div className={`u-photo-caption ${active ? 'is-selected' : ''}`}><div><small>{u.city}</small><strong>{u.name}</strong></div></div> }} />
    </div>
    <div className="u-film-controls"><span>Наведи, чтобы рассмотреть. Нажми, чтобы выбрать.</span><button onClick={() => setPaused(!paused)} aria-pressed={paused} aria-label={paused ? 'Продолжить движение фотографий' : 'Приостановить движение фотографий'}>{paused ? <Play size={15} /> : <Pause size={15} />}{paused ? 'Продолжить' : 'Пауза'}</button></div>
    <div className="u-choice-grid" role="group" aria-label="Вузы, в которые хочешь поступить">{universities.map(u => <button key={u.id} aria-pressed={selected.includes(u.id)} onClick={() => toggle(u.id)}><span>{u.name}<small>{u.fullName}</small></span><small className="u-choice-state">{selected.includes(u.id) ? 'Выбран' : 'Выбрать'}</small></button>)}</div>
    <p className="u-selected-count" role="status">{selected.length ? `На примете: ${selected.length}. Можно выбрать ещё.` : 'Можно выбрать несколько — или пока присмотреться.'}</p>
    <details className="u-credits"><summary>Фотографии и авторы</summary>{credits.filter(c => universities.some(u => u.photo === c.file)).map(c => <p key={c.file}><a href={c.source} target="_blank" rel="noreferrer">{c.alt} · {c.author}</a> · {c.license}</p>)}</details>
  </div>
}
