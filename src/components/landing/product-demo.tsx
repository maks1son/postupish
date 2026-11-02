import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Bookmark, Check, ChevronRight, FileText, FolderOpen, Plus, Search, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { BrandLogo } from '@/components/ui/brand-logo'

export type DemoPanel = 'opportunities' | 'applications' | 'calendar' | 'portfolio' | 'documents'

const panels: { id: DemoPanel; name: string }[] = [
  { id: 'opportunities', name: 'Возможности' },
  { id: 'applications', name: 'Мои заявки' },
  { id: 'calendar', name: 'Календарь' },
  { id: 'portfolio', name: 'Портфолио' },
  { id: 'documents', name: 'Документы' },
]

const examples = [
  { title: 'Твоя первая олимпиада', type: 'Олимпиада', topic: 'Математика', tone: 'violet', text: 'Попробуй себя в любимом предмете и узнай, что получается лучше всего.' },
  { title: 'Лаборатория идей', type: 'Образовательная смена', topic: 'Наука', tone: 'pink', text: 'Погрузись в исследования, найди команду и создай собственный проект.' },
  { title: 'Проект с продолжением', type: 'Конкурс', topic: 'Технологии', tone: 'gold', text: 'Преврати свою идею в работу, которую захочется добавить в портфолио.' },
]

export function ProductDemo({ panel, onPanelChange, onClose }: {
  panel: DemoPanel | null
  onPanelChange: (panel: DemoPanel) => void
  onClose: () => void
}) {
  const [filter, setFilter] = useState('Все')
  const [saved, setSaved] = useState<string[]>([])
  const [completed, setCompleted] = useState<string[]>(['Проверить требования'])
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('Мой интерес к этому направлению начался с…')
  const [draftSaved, setDraftSaved] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const toggleSaved = (title: string) => setSaved(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title])
  const toggleCompleted = (title: string) => setCompleted(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title])

  return (
    <Dialog.Root open={panel !== null} onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="demo-overlay" />
        <Dialog.Content className="demo-dialog">
          <div className="demo-topline">
            <div className="wordmark"><BrandLogo /></div>
            <span className="demo-badge">Интерактивный концепт</span>
            <Dialog.Close className="icon-button" aria-label="Закрыть демо"><X size={21} /></Dialog.Close>
          </div>
          <Dialog.Title className="demo-title">Твоё пространство возможностей.</Dialog.Title>
          <Dialog.Description className="demo-description">Вымышленные примеры показывают идею продукта. Изменения действуют только пока открыта страница; заявки организаторам не отправляются.</Dialog.Description>
          <div className="demo-tabs" role="tablist" aria-label="Разделы демо">
            {panels.map((item, index) => <button key={item.id} id={`tab-${item.id}`} role="tab" tabIndex={panel === item.id ? 0 : -1} aria-selected={panel === item.id} aria-controls={`panel-${item.id}`} onClick={() => onPanelChange(item.id)} onKeyDown={event => {
              let nextIndex: number | undefined
              if (event.key === 'ArrowRight') nextIndex = (index + 1) % panels.length
              if (event.key === 'ArrowLeft') nextIndex = (index - 1 + panels.length) % panels.length
              if (event.key === 'Home') nextIndex = 0
              if (event.key === 'End') nextIndex = panels.length - 1
              if (nextIndex !== undefined) {
                event.preventDefault()
                onPanelChange(panels[nextIndex].id)
                document.getElementById(`tab-${panels[nextIndex].id}`)?.focus()
              }
            }}>{item.name}</button>)}
          </div>
          {panel === 'opportunities' && <div role="tabpanel" id="panel-opportunities" aria-labelledby="tab-opportunities" className="demo-body">
            <div className="demo-search"><Search size={18} /><input aria-label="Поиск примеров" placeholder="Что тебе интересно?" value={search} onChange={e => setSearch(e.target.value)} /></div>
            <div className="demo-filters" aria-label="Предмет примеров">{['Все', 'Математика', 'Наука', 'Технологии'].map(item => <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
            <div className="demo-opportunities">
              {examples.filter(item => (filter === 'Все' || item.topic === filter) && `${item.title} ${item.topic}`.toLowerCase().includes(search.toLowerCase())).map(item => <article className={`demo-opportunity ${item.tone}`} key={item.title}>
                <div className="opportunity-meta"><span>{item.type}</span><button className="icon-button" aria-label={`${saved.includes(item.title) ? 'Убрать' : 'Сохранить'} «${item.title}»`} aria-pressed={saved.includes(item.title)} onClick={() => toggleSaved(item.title)}><Bookmark size={20} fill={saved.includes(item.title) ? 'currentColor' : 'none'} /></button></div>
                <Sparkles size={36} strokeWidth={1.2} /><h3>{item.title}</h3><p>{item.text}</p><span className="example-label">Вымышленный пример · без реальных сроков</span>
              </article>)}
              {!examples.some(item => (filter === 'Все' || item.topic === filter) && `${item.title} ${item.topic}`.toLowerCase().includes(search.toLowerCase())) && <p className="demo-empty">По этому запросу примеров нет. Попробуй другой предмет.</p>}
            </div>
            <p className="demo-status" role="status">Сохранено примеров: {saved.length}</p>
          </div>}
          {panel === 'applications' && <div role="tabpanel" id="panel-applications" aria-labelledby="tab-applications" className="demo-body application-demo">
            <div><span className="eyebrow">Пример заявки</span><h3>Проект с продолжением</h3><p>Большая цель становится понятнее, когда у неё есть следующий шаг.</p><span className="small-pill"><span className="status-dot" /> Готовлю документы</span></div>
            <div className="checklist"><span className="eyebrow">Твой чек-лист</span>{['Проверить требования', 'Выбрать достижения', 'Подготовить мотивационное письмо', 'Проверить комплект документов'].map(item => <label key={item} className="checklist-item"><input type="checkbox" checked={completed.includes(item)} onChange={() => toggleCompleted(item)} /><span>{item}</span></label>)}<p role="status">Готово {completed.length} из 4 шагов</p></div>
          </div>}
          {panel === 'calendar' && <div role="tabpanel" id="panel-calendar" aria-labelledby="tab-calendar" className="demo-body calendar-demo">
            <div><span className="eyebrow">Условная неделя подготовки</span><h3>Меньше «ой».<br />Больше «успел».</h3><p>Личные задачи и этапы отбора — рядом. Реальные сроки появятся после проверки официальных источников.</p></div>
            <div className="week-list">{[['ПН', 'Проверить требования', 'Личная задача'], ['СР', 'Собрать достижения', 'Личная задача'], ['ПТ', 'Проверить заявку', 'Личная задача']].map(([day, task, label]) => <div className="week-item" key={day}><span>{day}</span><div><strong>{task}</strong><small>{label}</small></div><Check size={18} /></div>)}</div>
          </div>}
          {panel === 'portfolio' && <div role="tabpanel" id="panel-portfolio" aria-labelledby="tab-portfolio" className="demo-body">
            <div className="demo-heading"><div><span className="eyebrow">Пример портфолио</span><h3>Ты уже многое умеешь.</h3></div><FolderOpen size={35} strokeWidth={1.1} /></div>
            {['Исследовательский проект', 'Участие в школьной олимпиаде', 'Волонтёрский опыт'].map((title, index) => <div className="portfolio-example" key={title}><button aria-expanded={expanded === title} onClick={() => setExpanded(expanded === title ? null : title)}><span className="portfolio-number">0{index + 1}</span><span>{title}</span><Plus size={20} className={expanded === title ? 'is-open' : ''} /></button>{expanded === title && <p>Здесь будут описание опыта, твоя роль и подтверждающие материалы. Это демонстрационная запись; документы не загружены.</p>}</div>)}
          </div>}
          {panel === 'documents' && <div role="tabpanel" id="panel-documents" aria-labelledby="tab-documents" className="demo-body documents-demo">
            <div><FileText size={35} strokeWidth={1.2} /><h3>Мысли — твои.<br />Всё — по местам.</h3><p>Попробуй записать начало письма. Перед подготовкой текста нужно проверить требования организатора, в том числе ограничения на помощь ИИ.</p><span className="small-pill"><ShieldCheck size={15} /> Пример редактора</span></div>
            <div className="draft-editor"><label htmlFor="draft">Мотивационное письмо · черновик</label><textarea id="draft" value={draft} onChange={e => { setDraft(e.target.value); setDraftSaved(false) }} /><div className="draft-actions"><Button variant="dark" size="small" onClick={() => setDraftSaved(true)}>Сохранить в демо <ArrowRight size={15} /></Button><span role="status">{draftSaved ? 'Сохранено до перезагрузки' : `${draft.length} знаков`}</span></div></div>
          </div>}
          <div className="demo-footer"><span><ShieldCheck size={15} /> Демонстрационные данные</span><button onClick={onClose}>Вернуться на страницу <ChevronRight size={15} /></button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
