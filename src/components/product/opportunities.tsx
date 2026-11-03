import { sitePath } from '@/lib/site-path'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, Check, ChevronLeft, ChevronRight, Grid2X2, List, Pause, Play, Search, SlidersHorizontal, Sparkles, Plus, X } from 'lucide-react'
import { byDate, checkedAt, opportunities, type Category, type Opportunity } from './opportunities-data'
import '@/styles/opportunities.css'

type Props = { savedIds: string[]; onSave: (id: string) => void; initialItemId?: string; trackedIds: string[]; onTrack: (id: string) => void; onViewOverview: () => void }
const categories: Category[] = ['Все', 'Олимпиады', 'Конкурсы', 'Программы', 'Гранты']
const stories = [
  { id: 'spbu', kicker: 'Олимпиада · СПбГУ', title: <>Олимпиада<br /><em>СПбГУ.</em></>, subtitle: 'От математики до журналистики.', label: 'Регистрация до 1 декабря', theme: 'campus' },
  { id: 'nto', kicker: 'Технологии · НТО', title: <>Технологии.<br />Команда. <em>НТО.</em></>, subtitle: 'Роботы, код и настоящая команда.', label: 'Познакомиться с олимпиадой', theme: 'tech' },
  { id: 'sirius-art', kicker: 'Программы · Сириус', title: <>Программы<br /><em>Сириуса.</em></>, subtitle: 'Музыка, искусство и новые открытия.', label: 'Узнать о программах', theme: 'art' },
]
function Mark({ item }: { item: Opportunity }) { return <span className={`o-mark o-${item.tone}`} aria-hidden="true">{item.mark}</span> }
function SaveButton({ item, ids, onSave }: { item: Opportunity; ids: string[]; onSave: (id: string) => void }) {
  const selected = ids.includes(item.id)
  return <button className={`o-save ${selected ? 'is-saved' : ''}`} aria-label={`${selected ? 'Убрать из сохранённого' : 'Сохранить'}: ${item.title}`} aria-pressed={selected} onClick={() => onSave(item.id)}><Bookmark size={19} fill={selected ? 'currentColor' : 'none'} strokeWidth={1.6} /></button>
}
export default function Opportunities({ savedIds, onSave, initialItemId, trackedIds, onTrack, onViewOverview }: Props) {
  const [view, setView] = useState<'feed' | 'catalog' | 'detail'>(initialItemId ? 'detail' : 'feed')
  const [category, setCategory] = useState<Category>('Все')
  const [detail, setDetail] = useState<Opportunity>(opportunities.find(o => o.id === initialItemId) || opportunities[0])
  const [previous, setPrevious] = useState<'feed' | 'catalog'>('feed')
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const [interacting, setInteracting] = useState(false)
  const [query, setQuery] = useState('')
  const [layout, setLayout] = useState<'list' | 'grid'>('list')
  const [sort, setSort] = useState('date')
  const [onlySaved, setOnlySaved] = useState(false)
  const [tag, setTag] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const touchStart = useRef(0)
  const feedScroll = useRef(0)
  const story = stories[slide]
  useEffect(() => {
    if (view !== 'feed' || paused || interacting || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setSlide(s => (s + 1) % stories.length), 8000)
    return () => window.clearInterval(timer)
  }, [paused, interacting, view, slide])
  useEffect(() => { window.scrollTo({ top: view === 'feed' ? feedScroll.current : 0, behavior: 'instant' }); heading.current?.focus({ preventScroll: true }) }, [view])
  const openCatalog = (next: Category, nextTag = '', savedOnly = false) => {
    if (view === 'feed') feedScroll.current = window.scrollY
    setCategory(next); setTag(nextTag); setOnlySaved(savedOnly); setQuery(''); setView('catalog')
  }
  const openDetail = (item: Opportunity) => {
    if (view === 'feed') feedScroll.current = window.scrollY
    setPrevious(view === 'catalog' ? 'catalog' : 'feed'); setDetail(item); setView('detail')
  }
  const olympiads = opportunities.filter(o => o.category === 'Олимпиады').sort(byDate)
  const contests = opportunities.filter(o => o.category === 'Конкурсы')
  const programs = opportunities.filter(o => o.category === 'Программы')
  const filtered = opportunities.filter(o => (category === 'Все' || o.category === category) && (!onlySaved || savedIds.includes(o.id)) && (!tag || o.tags.includes(tag)) && `${o.title} ${o.organizer} ${o.tags.join(' ')}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).sort(sort === 'name' ? (a, b) => a.title.localeCompare(b.title, 'ru') : byDate)
  if (view === 'detail') return <section className="o-page o-detail">
    <button className="o-back" onClick={() => setView(previous)}><ArrowLeft size={17} />{previous === 'feed' ? 'К возможностям' : 'К списку'}</button>
    <div className={`o-detail-hero o-${detail.tone}`}><div><span className="o-eyebrow">{detail.category} / {detail.organizer}</span><h1 ref={heading} tabIndex={-1}>{detail.title}</h1><p>{detail.description}</p><div className="o-detail-tags">{detail.tags.map(t => <span key={t}>{t}</span>)}</div></div><span className="o-detail-symbol" aria-hidden="true">{detail.mark}</span></div>
    <div className="o-detail-columns"><div><h2>Что сейчас важно</h2><div className="o-detail-date">{detail.dateLabel}</div><p>{detail.dateNote}</p><h2>Как участвовать</h2><ol><li>Открой правила организатора.</li><li>Проверь свой класс, направление и сроки.</li><li>Подай заявку на официальном сайте.</li></ol></div><aside><button className={`o-primary ${savedIds.includes(detail.id) ? 'o-secondary' : ''}`} onClick={() => onSave(detail.id)}>{savedIds.includes(detail.id) ? <Check size={18} /> : <Bookmark size={18} />}{savedIds.includes(detail.id) ? 'Сохранено · убрать' : 'Сохранить возможность'}</button>{detail.category === 'Олимпиады' && <button className={`o-track-button ${trackedIds.includes(detail.id) ? 'tracked' : ''}`} onClick={() => trackedIds.includes(detail.id) ? onViewOverview() : onTrack(detail.id)}>{trackedIds.includes(detail.id) ? <Check size={17} /> : <Plus size={17} />}{trackedIds.includes(detail.id) ? 'Отслеживается · открыть обзор' : 'Отслеживать этапы'}</button>}<a className="o-source-button" href={detail.source} target="_blank" rel="noreferrer">Сайт организатора <ArrowUpRight size={18} /></a><div className="o-source-note"><span>Официальный источник</span><a href={detail.source} target="_blank" rel="noreferrer">{new URL(detail.source).hostname} ↗</a><small>Проверено {checkedAt}</small><small>Условия и льготы зависят от конкретного отбора. Сохранение здесь не подаёт заявку.</small></div></aside></div>
  </section>
  if (view === 'catalog') return <section className="o-page o-catalog">
    <button className="o-back" onClick={() => setView('feed')}><ArrowLeft size={17} />К подборкам</button>
    <div className="o-page-title"><div><span className="o-eyebrow">Выбирай, что откликается</span><h1 ref={heading} tabIndex={-1}>{onlySaved ? 'Сохранённое' : tag || (category === 'Все' ? 'Все возможности' : category)}<span>.</span></h1></div><span className="o-total">{filtered.length} в подборке</span></div>
    <div className="o-catalog-tools"><div className="o-search"><Search size={19} /><input aria-label="Поиск возможностей" placeholder="Название, организатор или предмет" value={query} onChange={e => setQuery(e.target.value)} />{query && <button aria-label="Очистить поиск" onClick={() => setQuery('')}><X size={17} /></button>}</div><div className="o-layout" aria-label="Вид списка"><button aria-label="Списком" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={20} /></button><button aria-label="Карточками" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 size={18} /></button></div></div>
    <div className="o-filter-row"><div className="o-category-tabs">{categories.map(c => <button key={c} className={c === category ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div><label><SlidersHorizontal size={15} /><select aria-label="Сортировка возможностей" value={sort} onChange={e => setSort(e.target.value)}><option value="date">Сначала ближайшие</option><option value="name">По названию</option></select></label></div>
    <div className="o-active-filters">{tag && <button onClick={() => setTag('')}>{tag}<X size={13} /></button>}<button className={onlySaved ? 'active' : ''} aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)}><Bookmark size={13} />Сохранённое</button></div>
    {filtered.length ? <div className={`o-results o-results-${layout}`}>{filtered.map(item => <article key={item.id} className="o-result"><button className="o-result-main" onClick={() => openDetail(item)}><Mark item={item} /><div><small>{item.organizer}</small><h2>{item.title}</h2><p>{item.tags.slice(0, 2).join(' · ')}</p></div><span className="o-result-date">{item.dateLabel}<small>{item.date ? 'По календарю' : 'Без точной даты'}</small></span></button><SaveButton item={item} ids={savedIds} onSave={onSave} /></article>)}</div> : <div className="o-empty"><Search size={30} strokeWidth={1.2} /><h2>{category === 'Гранты' && !query ? 'Готовим подборку грантов' : 'Пока ничего не нашли'}</h2><p>{category === 'Гранты' && !query ? 'Добавим программы после проверки условий.' : 'Попробуй другой запрос или сбрось фильтры.'}</p><button onClick={() => { setCategory('Все'); setTag(''); setOnlySaved(false); setQuery('') }}>Все возможности <ArrowRight size={16} /></button></div>}
    <p className="o-catalog-footnote">Точные даты — первыми. События без подтверждённого срока — ниже. Подборка проверена {checkedAt}.</p>
  </section>
  return <section className="o-page o-feed">
    <div className="o-feed-top"><div><span className="o-eyebrow">Возможности / выбираем вместе</span><h1 ref={heading} tabIndex={-1}>Возможности</h1></div><button className="o-saved-link" onClick={() => openCatalog('Все', '', true)}><Bookmark size={17} />{savedIds.length ? `Сохранено ${savedIds.length}` : 'Сохранённое'}</button></div>
    <section className={`o-stories o-story-${story.theme}`} aria-label="Главные события" aria-roledescription="карусель" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocusCapture={() => setInteracting(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false) }} onTouchStart={e => { touchStart.current = e.touches[0].clientX }} onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touchStart.current; if (Math.abs(dx) > 55) setSlide(s => (s + (dx < 0 ? 1 : stories.length - 1)) % stories.length) }}>
      <div key={story.id} className="o-story-content"><div className="o-story-copy"><span className="o-story-kicker"><span />{story.kicker}</span><h2>{story.title}</h2><p>{story.subtitle}</p><button className="o-story-action" onClick={() => openDetail(opportunities.find(o => o.id === story.id)!)}>{story.label}<span><ArrowUpRight size={22} /></span></button></div><div className="o-story-visual" aria-hidden="true">{story.theme === 'campus' ? <><img src={sitePath('/images/campus/spbu.jpg')} alt="" /><span className="o-photo-label">Санкт-Петербург</span></> : story.theme === 'tech' ? <div className="o-code-art"><span>idea → prototype</span><div>create<span>( )</span></div><div className="o-code-orbit"><i>код</i><i>команда</i><i>проект</i></div></div> : <div className="o-type-art"><span>А</span><em>а</em><small>Найди свой язык.</small></div>}</div></div>
      <div className="o-story-bottom"><div className="o-story-progress" aria-label="Выбрать главное событие">{stories.map((s, i) => <button key={s.id} aria-label={`Событие ${i + 1}: ${s.kicker}`} aria-pressed={slide === i} className={i === slide ? 'active' : ''} onClick={() => setSlide(i)}><span style={{ animationPlayState: paused || interacting ? 'paused' : 'running' }} /></button>)}</div><div className="o-story-controls"><span>0{slide + 1} / 0{stories.length}</span><button aria-label={paused ? 'Включить перелистывание' : 'Остановить перелистывание'} onClick={() => setPaused(!paused)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button><button aria-label="Предыдущее событие" onClick={() => setSlide((slide + stories.length - 1) % stories.length)}><ChevronLeft size={20} /></button><button aria-label="Следующее событие" onClick={() => setSlide((slide + 1) % stories.length)}><ChevronRight size={20} /></button></div></div>
    </section>
    <div className="o-dashboard-pair"><section className="o-panel o-olympiads"><div className="o-panel-heading"><div><span className="o-eyebrow">На календаре</span><h2>Все олимпиады<span> / {olympiads.length}</span></h2></div><button aria-label="Открыть все олимпиады" onClick={() => openCatalog('Олимпиады')}><ArrowUpRight size={22} /></button></div><div className="o-short-list">{olympiads.slice(0, 7).map((item, i) => <button className="o-short-row" key={item.id} onClick={() => openDetail(item)}><span className="o-row-index">0{i + 1}</span><span className="o-row-title">{item.title}<small>{item.organizer}</small></span><span className={item.date ? 'o-row-date known' : 'o-row-date'}>{item.dateLabel}</span><ChevronRight size={15} /></button>)}</div><button className="o-panel-more" onClick={() => openCatalog('Олимпиады')}>Смотреть все олимпиады <ArrowRight size={17} /></button></section>
    <section className="o-panel o-projects"><div className="o-panel-heading"><div><span className="o-eyebrow">Больше, чем задания</span><h2>Конкурсы и проекты</h2></div><button aria-label="Открыть все конкурсы" onClick={() => openCatalog('Конкурсы')}><ArrowUpRight size={22} /></button></div><button className="o-feature-project" onClick={() => openDetail(contests[0])}><span className="o-project-label">Научно-технологические проекты</span><span className="o-project-title">Большие<br /><em>вызовы.</em></span><span className="o-project-bottom">Сириус / знакомимся с конкурсом <ArrowUpRight size={22} /></span></button><div className="o-project-mini">{contests.slice(1).map(item => <button key={item.id} onClick={() => openDetail(item)}><Mark item={item} /><span>{item.title}<small>{item.tags[0]}</small></span><ArrowUpRight size={17} /></button>)}</div><button className="o-panel-more" onClick={() => openCatalog('Конкурсы')}>Все конкурсы <ArrowRight size={17} /></button></section></div>
    <section className="o-discover"><div><span className="o-eyebrow">Не нужно выбирать что-то одно</span><h2>По интересам</h2></div><div className="o-discover-tags">{['Математика', 'Литература', 'Техническое творчество', 'Музыка', 'Робототехника', 'Рисование', 'Дизайн', 'Наука'].map((t, i) => <button key={t} className={`o-interest-${i % 3}`} onClick={() => openCatalog('Все', t)}>{t}<ArrowUpRight size={15} /></button>)}</div></section>
    <section className="o-program-section"><div className="o-section-heading"><div><span className="o-eyebrow">Новые люди, новые места</span><h2>Образовательные программы</h2></div><button onClick={() => openCatalog('Программы')}>Все программы <ArrowRight size={17} /></button></div><div className="o-program-grid">{programs.map((item, i) => <article key={item.id} className={`o-program-card o-${item.tone}`}><div className="o-program-card-top"><span>0{i + 1} / Программы</span><SaveButton item={item} ids={savedIds} onSave={onSave} /></div><button onClick={() => openDetail(item)}><h3>{item.title}</h3><span className="o-program-card-bottom">{item.dateLabel}<ArrowUpRight size={21} /></span></button></article>)}</div></section>
    <div className="o-bottom-grid"><button className="o-grants" onClick={() => openCatalog('Гранты')}><span className="o-eyebrow">На следующем шаге</span><h2>Гранты и поддержка</h2><span>Гранты — готовим проверенную подборку <ArrowUpRight size={22} /></span></button><button className="o-everything" onClick={() => openCatalog('Все')}><Sparkles size={25} strokeWidth={1.3} /><h2>Все возможности</h2><span>Открыть весь каталог<ArrowRight size={20} /></span></button></div>
    <footer className="o-feed-footer"><span>Подборка / {checkedAt}</span><span>Сроки и условия — в карточках со ссылкой на организатора.</span><a href="https://commons.wikimedia.org/wiki/File:Twelve_collegia.jpg" target="_blank" rel="noreferrer">Фото СПбГУ: Bushy moustache · public domain ↗</a></footer>
  </section>
}
