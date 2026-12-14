import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react'
import { interestOptions } from '../opportunities-data'
import { seasonFamilies } from '../season-taxonomy'

// Keep the full catalogue intact; only the first-visit shortlist is editorial.
const subjects = [...interestOptions.slice(0, 7), 'Экономика', ...interestOptions.slice(7).filter(item => item !== 'Экономика')]
const firstInterests = subjects.slice(0, 12)
const searchKey = (value: string) => value.toLocaleLowerCase('ru').replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, '')
// Use the season's own vocabulary as a fallback, not as extra stored interests.
const subjectHints = seasonFamilies.map(family => ({
  label: [family.title, ...family.subjects].find(name => subjects.includes(name)),
  terms: [family.title, ...family.subjects, ...family.aliases].map(searchKey),
}))

type Props = {
  selected: string[]
  onToggle: (name: string) => void
  /** In the profile, keep the previous list in reach while the student edits it. */
  compact?: boolean
  previous?: readonly string[]
}

export function InterestChoices({ selected, onToggle, compact = false, previous = [] }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [search, setSearch] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  const id = compact ? 'my-interest-choices' : 'interest-options'
  const personal = [...new Set([...previous, ...selected])]
  const shortlist = compact ? (personal.length ? personal : subjects.slice(0, 6)) : [...firstInterests, ...personal]
  const everything = compact ? [...previous, ...subjects, ...selected] : [...subjects, ...personal]
  const options = [...new Set(expanded ? everything : shortlist)]
  const hiddenCount = subjects.filter(item => !options.includes(item)).length
  const query = searchKey(search)
  const direct = query ? options.filter(item => searchKey(item).includes(query)) : options
  const useHints = query.length > 1 && direct.length === 0
  const results = useHints
    ? options.filter(name => subjectHints.some(hint => hint.label === name && hint.terms.some(term => term.includes(query))))
    : direct
  const pendingFocus = useRef<'button' | 'field' | null>(null)
  useLayoutEffect(() => {
    // Restore focus in the same commit, before a quick tap on the input.
    if (!pendingFocus.current) return
    const target = pendingFocus.current === 'button' ? more.current : field.current
    pendingFocus.current = null
    if (!target) return
    target.focus({ preventScroll: true })
    const { top, bottom } = target.getBoundingClientRect()
    if (top < 64 || bottom > innerHeight - 8) target.scrollIntoView({ behavior: 'instant', block: 'nearest' })
  }, [expanded])
  const showAll = (keyboard = false) => {
    // Expanding the choices shouldn't also summon the phone keyboard.
    pendingFocus.current = expanded || (!keyboard && matchMedia('(pointer: coarse)').matches) ? 'button' : 'field'
    setSearch('')
    setExpanded(!expanded)
  }
  const toggle = (
    <button type="button" ref={more} className={compact ? 'my-link my-expand' : 'p-more-interests'}
      aria-expanded={expanded} aria-controls={id} onClick={event => showAll(event.detail === 0)}>
      {expanded ? 'Свернуть' : compact ? 'Все интересы' : 'Ещё ' + hiddenCount}
      {compact ? <ChevronDown size={16} aria-hidden="true" /> : !expanded && <Plus size={15} aria-hidden="true" />}
    </button>
  )
  return <>
    {expanded && <div className="orbit-interest-search" role="search" aria-label="Поиск по интересам">
      <div className="orbit-interest-field">
        <Search size={18} aria-hidden="true" />
        <input ref={field} type="search" autoComplete="off" aria-label="Найти интерес" placeholder="Найти интерес"
          value={search} onChange={event => setSearch(event.target.value)} aria-controls={id}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.preventDefault()
              if (search) setSearch('')
              else showAll()
            }
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              // Filtering must never submit the surrounding profile form.
              event.preventDefault()
              if (results.length === 1 && !selected.includes(results[0])) onToggle(results[0])
            }
          }} />
        {search && <button className="orbit-icon" type="button" aria-label="Очистить поиск по интересам"
          onClick={() => { setSearch(''); field.current?.focus({ preventScroll: true }) }}>
          <X size={17} aria-hidden="true" />
        </button>}
      </div>
      {toggle}
    </div>}
    <div className={compact ? 'my-choices' : 'p-subjects'} id={id}>
      {query && <span className="orbit-sr" role="status">Найдено интересов: {results.length}</span>}
      {results.map(interest => {
        const chosen = selected.includes(interest)
        return <button type="button" aria-pressed={chosen} className={chosen ? 'is-selected' : ''} key={interest} onClick={() => onToggle(interest)}>
          {chosen ? <Check size={17} aria-hidden="true" /> : compact && <Plus size={17} aria-hidden="true" />}<span>{interest}</span>
        </button>
      })}
      {!results.length && <p className="orbit-meta">Совпадений нет. Ниже можно добавить свой вариант.</p>}
      {useHints && results.length > 0 && <p className="orbit-meta orbit-interest-hint">
        {results.length === 1 && results[0] === 'Экономика' ? 'В этом направлении есть финграм и предпринимательство.' : 'Близкие направления сезона'}
      </p>}
    </div>
    {!expanded && hiddenCount > 0 && toggle}
  </>
}
