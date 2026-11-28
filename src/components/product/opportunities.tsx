import RaexUniversities from './raex-universities'
import { TiltedGridHero } from '@/components/ui/tilted-grid-hero'
import { sitePath } from '@/lib/site-path'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Award, Bookmark, Check, ChevronLeft, ChevronRight, Clock, Compass, Grid2X2, List, MapPin, Palette, BookOpen, Search, SlidersHorizontal, Sparkles, Sun, Plus, X, Atom, Cpu, Layers, Music, Brush, Sigma } from 'lucide-react'
import { checkedAt, opportunities, type Category, type Opportunity } from './opportunities-data'
import '@/styles/opportunities.css'
import { compareUpcoming, opportunityTiming } from './opportunity-timing'

type Props = { savedIds: string[]; onSave: (id: string) => void; initialItemId?: string; trackedIds: string[]; onTrack: (id: string) => void; onViewOverview: () => void }
const categories: Category[] = ['Все', 'Олимпиады', 'Конкурсы', 'Программы', 'Гранты']
const stories = [
  { id: 'spbu', kicker: 'Олимпиада · СПбГУ', theme: 'campus' },
  { id: 'nto', kicker: 'Технологии · НТО', theme: 'tech' },
  { id: 'sirius-art', kicker: 'Программы · Сириус', theme: 'art' },
]
const raexShowcaseUniversities = [
  { rank: 1, name: 'МГУ', city: 'Москва', place: '#1 RAEX', photo: '/images/campus/msu-1.jpg' },
  { rank: 2, name: 'МГТУ им. Баумана', city: 'Москва', place: '#2 RAEX', photo: '/images/campus/bauman.jpg' },
  { rank: 4, name: 'СПбГУ', city: 'Санкт-Петербург', place: '#4 RAEX', photo: '/images/campus/spbu-1.jpg' },
  { rank: 6, name: 'НИУ ВШЭ', city: 'Москва', place: '#6 RAEX', photo: '/images/campus/hse-1.jpg' },
  { rank: 7, name: 'МГИМО', city: 'Москва', place: '#7 RAEX', photo: '/images/campus/mgimo-1.jpg' },
  { rank: 14, name: 'РУДН', city: 'Москва', place: '#14 RAEX', photo: '/images/campus/rudn-1.jpg' },
  { rank: 0, name: 'Иннополис', city: 'Иннополис', place: 'ИТ-кампус', photo: '/images/campus/innopolis-1.jpg' },
]
const raexShowcaseImages = raexShowcaseUniversities.map(u => ({ src: sitePath(u.photo), alt: u.name }))
function Mark({ item }: { item: Opportunity }) { return <span className={`o-mark o-${item.tone}`} aria-hidden="true">{item.mark}</span> }
function SaveButton({ item, ids, onSave }: { item: Opportunity; ids: string[]; onSave: (id: string) => void }) {
  const selected = ids.includes(item.id)
  return <button className={`o-save ${selected ? 'is-saved' : ''}`} aria-label={`${selected ? 'Убрать из сохранённого' : 'Сохранить'}: ${item.title}`} aria-pressed={selected} onClick={() => onSave(item.id)}><Bookmark size={19} fill={selected ? 'currentColor' : 'none'} strokeWidth={1.6} /></button>
}
export default function Opportunities({ savedIds, onSave, initialItemId, trackedIds, onTrack, onViewOverview }: Props) {
  const [view, setView] = useState<'feed' | 'catalog' | 'universities' | 'detail'>(initialItemId ? 'detail' : 'feed')
  const [universityRank, setUniversityRank] = useState(0)
  const [category, setCategory] = useState<Category>('Все')
  const [detail, setDetail] = useState<Opportunity>(opportunities.find(o => o.id === initialItemId) || opportunities[0])
  const [previous, setPrevious] = useState<'feed' | 'catalog' | 'universities'>('feed')
  const [slide, setSlide] = useState(0)
  const [isHolding, setIsHolding] = useState(false)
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
    if (view !== 'feed' || isHolding || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setSlide(s => (s + 1) % stories.length), 8000)
    return () => window.clearInterval(timer)
  }, [isHolding, view, slide])
  useEffect(() => {
    if (!isHolding) return
    const onRelease = () => setIsHolding(false)
    window.addEventListener('pointerup', onRelease)
    window.addEventListener('pointercancel', onRelease)
    return () => {
      window.removeEventListener('pointerup', onRelease)
      window.removeEventListener('pointercancel', onRelease)
    }
  }, [isHolding])
  useEffect(() => { window.scrollTo({ top: view === 'feed' ? feedScroll.current : 0, behavior: 'instant' }); heading.current?.focus({ preventScroll: true }) }, [view])
  const openCatalog = (next: Category, nextTag = '', savedOnly = false) => {
    if (view === 'feed') feedScroll.current = window.scrollY
    setCategory(next); setTag(nextTag); setOnlySaved(savedOnly); setQuery(''); setView('catalog')
  }
  const openDetail = (item: Opportunity) => {
    if (view === 'feed') feedScroll.current = window.scrollY
    setPrevious(view === 'detail' ? 'feed' : view); setDetail(item); setView('detail')
  }
  const dateInfo = opportunityTiming(detail)
  const olympiads = opportunities.filter(o => o.category === 'Олимпиады').sort(compareUpcoming)
  const contests = opportunities.filter(o => o.category === 'Конкурсы')
  const programs = opportunities.filter(o => o.category === 'Программы')
  const filtered = opportunities.filter(o => (category === 'Все' || o.category === category) && (!onlySaved || savedIds.includes(o.id)) && (!tag || o.tags.includes(tag)) && `${o.title} ${o.organizer} ${o.tags.join(' ')}`.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))).sort(sort === 'name' ? (a, b) => a.title.localeCompare(b.title, 'ru') : compareUpcoming)
  if (view === 'universities') return <RaexUniversities rank={universityRank} onRankChange={setUniversityRank} onBack={() => setView('feed')} onOpen={openDetail} />
  if (view === 'detail') return <section className="o-page o-detail">
    <button className="o-back" onClick={() => setView(previous)}><ArrowLeft size={17} />{previous === 'feed' ? 'К возможностям' : 'К списку'}</button>
    <div className={`o-detail-hero o-${detail.tone}`}><div><span className="o-eyebrow">{detail.category} / {detail.organizer}</span><h1 ref={heading} tabIndex={-1}>{detail.title}</h1><p>{detail.description}</p><div className="o-detail-tags">{detail.tags.map(t => <span key={t}>{t}</span>)}</div></div><span className="o-detail-symbol" aria-hidden="true">{detail.mark}</span></div>
    <div className="o-detail-columns"><div><h2>Что сейчас важно</h2><div className="o-detail-date">{dateInfo.label}</div><p>{detail.dateNote}</p><h2>Как участвовать</h2><ol><li>Открой правила организатора.</li><li>Проверь свой класс, направление и сроки.</li><li>Подай заявку на официальном сайте.</li></ol></div><aside><button className={`o-primary ${savedIds.includes(detail.id) ? 'o-secondary' : ''}`} onClick={() => onSave(detail.id)}>{savedIds.includes(detail.id) ? <Check size={18} /> : <Bookmark size={18} />}{savedIds.includes(detail.id) ? 'Сохранено · убрать' : 'Сохранить возможность'}</button>{detail.category === 'Олимпиады' && <button className={`o-track-button ${trackedIds.includes(detail.id) ? 'tracked' : ''}`} onClick={() => trackedIds.includes(detail.id) ? onViewOverview() : onTrack(detail.id)}>{trackedIds.includes(detail.id) ? <Check size={17} /> : <Plus size={17} />}{trackedIds.includes(detail.id) ? 'Отслеживается · мои заявки' : 'Отслеживать этапы'}</button>}<a className="o-source-button" href={detail.source} target="_blank" rel="noreferrer">{detail.id.startsWith('rsosh-') ? 'Официальный перечень' : 'Сайт организатора'} <ArrowUpRight size={18} /></a><div className="o-source-note"><span>{detail.sourceKind === 'directory' ? 'Карточка олимпиады' : 'Сайт организатора'}</span><a href={detail.source} target="_blank" rel="noreferrer">{new URL(detail.source).hostname} ↗</a><small>Проверено {detail.checkedAt || checkedAt}</small><small>Условия и льготы зависят от конкретного отбора. Сохранение здесь не подаёт заявку.</small></div></aside></div>
  </section>
  if (view === 'catalog') return <section className="o-page o-catalog">
    <button className="o-back" onClick={() => setView('feed')}><ArrowLeft size={17} />К подборкам</button>
    <div className="o-page-title"><div><span className="o-eyebrow">Выбирай, что откликается</span><h1 ref={heading} tabIndex={-1}>{onlySaved ? 'Сохранённое' : tag || (category === 'Все' ? 'Все возможности' : category)}<span>.</span></h1></div><span className="o-total">{filtered.length} в подборке</span></div>
    <div className="o-catalog-tools"><div className="o-search"><Search size={19} /><input aria-label="Поиск возможностей" placeholder="Название, организатор или предмет" value={query} onChange={e => setQuery(e.target.value)} />{query && <button aria-label="Очистить поиск" onClick={() => setQuery('')}><X size={17} /></button>}</div><div className="o-layout" aria-label="Вид списка"><button aria-label="Списком" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={20} /></button><button aria-label="Карточками" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 size={18} /></button></div></div>
    <div className="o-filter-row"><div className="o-category-tabs">{categories.map(c => <button key={c} className={c === category ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>)}</div><label><SlidersHorizontal size={15} /><select aria-label="Сортировка возможностей" value={sort} onChange={e => setSort(e.target.value)}><option value="date">Сначала ближайшие</option><option value="name">По названию</option></select></label></div>
    <div className="o-active-filters">{tag && <button onClick={() => setTag('')}>{tag}<X size={13} /></button>}<button className={onlySaved ? 'active' : ''} aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)}><Bookmark size={13} />Сохранённое</button></div>
    {filtered.length ? <div className={`o-results o-results-${layout}`}>{filtered.map(item => <article key={item.id} className="o-result"><button className="o-result-main" onClick={() => openDetail(item)}><Mark item={item} /><div><small>{item.organizer}</small><h2>{item.title}</h2><p>{item.tags.slice(0, 2).join(' · ')}</p></div><span className="o-result-date">{opportunityTiming(item).label}<small>{opportunityTiming(item).status}</small></span></button><SaveButton item={item} ids={savedIds} onSave={onSave} /></article>)}</div> : <div className="o-empty"><Search size={30} strokeWidth={1.2} /><h2>{category === 'Гранты' && !query ? 'Готовим подборку грантов' : 'Пока ничего не нашли'}</h2><p>{category === 'Гранты' && !query ? 'Добавим программы после проверки условий.' : 'Попробуй другой запрос или сбрось фильтры.'}</p><button onClick={() => { setCategory('Все'); setTag(''); setOnlySaved(false); setQuery('') }}>Все возможности <ArrowRight size={16} /></button></div>}
    <p className="o-catalog-footnote">Ближайшие события — первыми. Источники и даты проверки — в карточках.</p>
  </section>
  return <section className="o-page o-feed">
    <div className="o-feed-top"><div><span className="o-eyebrow">Возможности / выбираем вместе</span><h1 ref={heading} tabIndex={-1}>Возможности</h1></div><button className="o-saved-link" onClick={() => openCatalog('Все', '', true)}><Bookmark size={17} />{savedIds.length ? `Сохранено ${savedIds.length}` : 'Сохранённое'}</button></div>
    <section
      className={`o-stories o-story-${story.theme} ${isHolding ? 'is-holding' : ''}`}
      aria-label="Главные события"
      aria-roledescription="карусель"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return
        setIsHolding(true)
      }}
      onPointerUp={() => setIsHolding(false)}
      onPointerLeave={() => setIsHolding(false)}
      onPointerCancel={() => setIsHolding(false)}
      onTouchStart={(e) => {
        touchStart.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        setIsHolding(false)
        const dx = e.changedTouches[0].clientX - touchStart.current
        if (Math.abs(dx) > 55) setSlide(s => (s + (dx < 0 ? 1 : stories.length - 1)) % stories.length)
      }}
    >
      <button
        type="button"
        className="o-story-nav o-story-nav-prev"
        aria-label="Предыдущее событие"
        onClick={(e) => {
          e.stopPropagation()
          setSlide(s => (s + stories.length - 1) % stories.length)
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <ChevronLeft size={19} strokeWidth={2.4} />
      </button>
      <button
        type="button"
        className="o-story-nav o-story-nav-next"
        aria-label="Следующее событие"
        onClick={(e) => {
          e.stopPropagation()
          setSlide(s => (s + 1) % stories.length)
        }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <ChevronRight size={19} strokeWidth={2.4} />
      </button>

      <div key={story.id} className="o-story-content">
        {story.theme === 'campus' ? (
          <>
            <div className="o-story-copy">
              <div className="o-editorial-kicker">
                <span className="o-kicker-beacon" />
                <span className="o-kicker-text">Олимпиада школьников · СПбГУ</span>
                <span className="o-kicker-badge o-badge-rsosh">I УРОВЕНЬ РСОШ</span>
              </div>
              <h2 className="o-editorial-title">Олимпиада<br /><em>СПбГУ.</em></h2>
              <p className="o-editorial-lead">
                23 профиля от точных наук до медиа. Диплом победителя даёт БВИ или 100 баллов ЕГЭ в 100+ ведущих вузов России.
              </p>
              <div className="o-story-chips">
                <div className="o-story-chip">
                  <Award size={14} className="o-chip-glyph o-glyph-gold" />
                  <div>
                    <strong>I уровень РСОШ</strong>
                    <small>БВИ и 100 баллов</small>
                  </div>
                </div>
                <div className="o-story-chip">
                  <Compass size={14} className="o-chip-glyph o-glyph-blue" />
                  <div>
                    <strong>Онлайн-отбор</strong>
                    <small>Бесплатно из любого города</small>
                  </div>
                </div>
                <div className="o-story-chip">
                  <Clock size={14} className="o-chip-glyph o-glyph-red" />
                  <div>
                    <strong>До 1 декабря</strong>
                    <small>Открыта регистрация</small>
                  </div>
                </div>
              </div>
              <button
                className="o-story-action"
                onClick={() => openDetail(opportunities.find(o => o.id === story.id)!)}
                onPointerDown={(e) => e.stopPropagation()}
              >
                Подать заявку до 1 декабря<span><ArrowUpRight size={20} /></span>
              </button>
            </div>
            <div className="o-story-visual o-visual-campus" aria-hidden="true">
              <div className="o-campus-showcase">
                <div className="o-campus-frame">
                  <img src={sitePath('/images/campus/spbu-1.jpg')} alt="" />
                  <div className="o-glass-pill o-pill-top">
                    <MapPin size={12} />
                    <span>Санкт-Петербург · Университетская наб.</span>
                  </div>
                  <div className="o-glass-card o-stat-card">
                    <div className="o-stat-num">100+</div>
                    <div className="o-stat-label">Вузов принимают<br /><strong>без экзаменов (БВИ)</strong></div>
                  </div>
                  <div className="o-glass-dock">
                    <span className="o-dock-pill">Математика</span>
                    <span className="o-dock-pill">Информатика</span>
                    <span className="o-dock-pill">Химия</span>
                    <span className="o-dock-pill">Право</span>
                    <span className="o-dock-pill">Медицина</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : story.theme === 'tech' ? (
          <>
            <div className="o-story-copy">
              <span className="o-story-kicker"><span />Технологии · НТО</span>
              <h2>Технологии.<br />Команда. <em>НТО.</em></h2>
              <p>Роботы, код и настоящая команда.</p>
              <button
                className="o-story-action"
                onClick={() => openDetail(opportunities.find(o => o.id === story.id)!)}
                onPointerDown={(e) => e.stopPropagation()}
              >
                Познакомиться с олимпиадой<span><ArrowUpRight size={22} /></span>
              </button>
            </div>
            <div className="o-story-visual o-visual-tech" aria-hidden="true">
              <div className="o-code-art">
                <span>idea → prototype</span>
                <div>create<span>( )</span></div>
                <div className="o-code-orbit">
                  <i>код</i><i>команда</i><i>проект</i>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="o-story-copy">
              <div className="o-editorial-kicker o-sirius-kicker">
                <Sparkles size={13} className="o-sirius-sparkle" />
                <span className="o-kicker-text">ОБРАЗОВАТЕЛЬНЫЙ ЦЕНТР · СИРИУС</span>
                <span className="o-kicker-badge o-badge-gold">ГРАНТ 100%</span>
              </div>
              <h2 className="o-editorial-title o-sirius-title">Твоя смена<br /><em>в Сириусе.</em></h2>
              <p className="o-editorial-lead o-sirius-lead">
                24 дня в Сочи на берегу Чёрного моря. Интенсивные программы и мастер-классы от признанных мэтров страны — полностью за счёт гранта.
              </p>
              <div className="o-story-chips">
                <div className="o-story-chip o-sirius-chip">
                  <Sun size={14} className="o-chip-glyph o-glyph-sun" />
                  <div>
                    <strong>0 ₽ всё включено</strong>
                    <small>Проезд, кампус и питание</small>
                  </div>
                </div>
                <div className="o-story-chip o-sirius-chip">
                  <MapPin size={14} className="o-chip-glyph o-glyph-coral" />
                  <div>
                    <strong>24 дня в Сочи</strong>
                    <small>Олимпийский парк у моря</small>
                  </div>
                </div>
                <div className="o-story-chip o-sirius-chip">
                  <Sparkles size={14} className="o-chip-glyph o-glyph-gold" />
                  <div>
                    <strong>Мастера страны</strong>
                    <small>Профессора МГУ, ВШЭ и консерваторий</small>
                  </div>
                </div>
              </div>
              <button
                className="o-story-action o-sirius-action"
                onClick={() => openDetail(opportunities.find(o => o.id === story.id)!)}
                onPointerDown={(e) => e.stopPropagation()}
              >
                Выбрать программу смены<span><ArrowUpRight size={20} /></span>
              </button>
            </div>
            <div className="o-story-visual o-visual-art" aria-hidden="true">
              <div className="o-sirius-showcase">
                <div className="o-sirius-frame">
                  <img src={sitePath('/images/contests/constellation.jpg')} alt="" />
                  <div className="o-glass-pill o-sirius-glass-pill o-pill-top">
                    <Sun size={12} />
                    <span>Сочи · Федеральная территория «Сириус»</span>
                  </div>
                  <div className="o-glass-card o-sirius-stat-card">
                    <div className="o-stat-num">0 ₽</div>
                    <div className="o-stat-label">Бесплатный грант<br /><strong>на обучение и проезд</strong></div>
                  </div>
                  <div className="o-glass-dock o-sirius-dock">
                    <span className="o-dock-pill">🎨 Живопись</span>
                    <span className="o-dock-pill">🎻 Музыка</span>
                    <span className="o-dock-pill">✍️ Литература</span>
                    <span className="o-dock-pill">🔬 Наука и ИИ</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="o-story-bottom">
        <div className="o-story-progress" aria-label="Выбрать главное событие">
          {stories.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Событие ${i + 1}: ${s.kicker}`}
              aria-pressed={slide === i}
              className={i === slide ? 'active' : ''}
              onClick={(e) => {
                e.stopPropagation()
                setSlide(i)
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <span style={{ animationPlayState: isHolding ? 'paused' : 'running' }} />
            </button>
          ))}
        </div>
        <div className="o-story-status">
          {isHolding && <span className="o-story-hold-pill">Пауза</span>}
        </div>
      </div>
    </section>
    <section className="raex-entry-showcase" aria-labelledby="raex-showcase-title">
      <button
        type="button"
        className="raex-entry-head"
        onClick={() => { feedScroll.current = window.scrollY; setUniversityRank(0); setView('universities') }}
      >
        <span className="raex-entry-copy">
          <small>RAEX · 2026</small>
          <strong id="raex-showcase-title">Выбери свой вуз</strong>
          <span>Топ-100 вузов России · Олимпиады и льготы</span>
        </span>
        <span className="raex-entry-arrow" aria-hidden="true">
          <ArrowUpRight size={22} />
        </span>
      </button>
      <div className="raex-entry-film">
        <TiltedGridHero
          className="raex-curved-film"
          images={raexShowcaseImages}
          speed={6.5}
          tileHeight={76}
          axis={50}
          aspectRatio={1.55}
          curve={56}
          fade={9}
          getImageClassName={() => 'raex-film-surface'}
          onImageClick={(image) => {
            const match = raexShowcaseUniversities.find(u => u.name === image.alt)
            feedScroll.current = window.scrollY
            setUniversityRank(match?.rank ?? 0)
            setView('universities')
          }}
          renderImageOverlay={(image) => {
            const match = raexShowcaseUniversities.find(u => u.name === image.alt)
            return (
              <div className="raex-film-caption">
                {match?.place && <span className="raex-film-rank">{match.place}</span>}
                <div className="raex-film-meta">
                  <small>{match?.city}</small>
                  <strong>{image.alt}</strong>
                </div>
              </div>
            )
          }}
        />
      </div>
      <button
        type="button"
        className="raex-entry-footer"
        onClick={() => { feedScroll.current = window.scrollY; setUniversityRank(0); setView('universities') }}
      >
        <span>Нажми на любой вуз, чтобы посмотреть олимпиады и льготы</span>
        <span className="raex-entry-footer-cta">Открыть Топ-100 <ArrowRight size={14} /></span>
      </button>
    </section>
    <div className="o-dashboard-pair">
      <section className="o-panel o-olympiads">
        <div className="o-panel-heading">
          <div className="o-panel-head-text">
            <span className="o-eyebrow">Календарь олимпиад · 2026/27</span>
            <h2>Все олимпиады<span className="o-olympiad-counter"> / {olympiads.length}</span></h2>
            <div className="o-olympiad-tags">
              <span className="o-olympiad-tag-pill">Перечень РСОШ</span>
              <span className="o-olympiad-tag-pill">Льготы БВИ</span>
            </div>
          </div>
          <div className="o-panel-head-art">
            <img className="o-olympiads-emblem" src={sitePath('/images/opportunities/olympiads-emblem.png')} alt="" aria-hidden="true" />
            <button aria-label="Открыть все олимпиады" onClick={() => openCatalog('Олимпиады')}>
              <ArrowUpRight size={22} />
            </button>
          </div>
        </div>
        <div className="o-short-list">
          {olympiads.slice(0, 7).map((item, i) => {
            const timing = opportunityTiming(item)
            return (
              <button className="o-short-row" key={item.id} onClick={() => openDetail(item)}>
                <span className="o-row-idx">0{i + 1}</span>
                <span className="o-row-title">
                  <span className="o-row-main-title">{item.title}</span>
                  <small className="o-row-sub">{item.organizer}</small>
                </span>
                <span className={item.date ? 'o-row-date known' : 'o-row-date'}>
                  <Clock size={11} className="o-row-clock" aria-hidden="true" />
                  <span>{timing.label}</span>
                </span>
                <ChevronRight size={15} className="o-row-chevron" />
              </button>
            )
          })}
        </div>
        <button className="o-panel-more" onClick={() => openCatalog('Олимпиады')}>
          <span>Смотреть все {olympiads.length} олимпиады</span>
          <ArrowRight size={17} />
        </button>
      </section>

      <section className="o-panel o-projects">
        <div className="o-panel-heading">
          <div>
            <span className="o-eyebrow">Больше, чем задания</span>
            <h2>Конкурсы и проекты</h2>
            <div className="o-project-tags">
              <span className="o-project-tag-pill">Команды & Проекты</span>
              <span className="o-project-tag-pill">Сириус & НТО</span>
            </div>
          </div>
          <button aria-label="Открыть все конкурсы" onClick={() => openCatalog('Конкурсы')}>
            <ArrowUpRight size={22} />
          </button>
        </div>
        <button className="o-feature-project" onClick={() => openDetail(contests[0])}>
          <img className="o-project-photo" src={sitePath('/images/contests/challenges.jpg')} alt="" loading="lazy" />
          <div className="o-project-scrim" aria-hidden="true" />
          <div className="o-project-top-row">
            <span className="o-project-badge-sirius"><Sparkles size={12} /> Сириус</span>
            <span className="o-project-badge-stage">Всероссийский конкурс</span>
          </div>
          <div className="o-project-info">
            <span className="o-project-label">Научно-технологические проекты</span>
            <span className="o-project-title">Большие <em>вызовы.</em></span>
            <p className="o-project-desc">14 направлений от ИИ и генетики до космоса и умного города</p>
          </div>
          <span className="o-project-bottom">
            <span>Знакомимся с конкурсом</span>
            <span className="o-project-arrow-pill"><ArrowUpRight size={18} /></span>
          </span>
        </button>
        <div className="o-project-mini">
          {contests.slice(1).map(item => (
            <button key={item.id} className="o-project-mini-card" onClick={() => openDetail(item)}>
              <img className="o-project-thumb" src={sitePath(`/images/contests/${item.id}.jpg`)} alt="" loading="lazy" />
              <div className="o-project-mini-content">
                <strong>{item.title}</strong>
                <small>{item.id === 'talent' ? 'Цифровые портфолио · НТО' : 'Музыка & Искусство · Сириус'}</small>
                <span className="o-project-mini-date">{item.id === 'talent' ? 'до 15 апреля' : 'до 25 ноября'}</span>
              </div>
              <span className="o-mini-arrow"><ArrowUpRight size={16} /></span>
            </button>
          ))}
        </div>
        <p className="o-project-credits">Фото: Сириус · <a href="https://sochisirius.ru/news/7661" target="_blank" rel="noreferrer">Большие вызовы</a> · <a href="https://sochisirius.ru/news/7626" target="_blank" rel="noreferrer">Созвездие</a></p>
        <button className="o-panel-more" onClick={() => openCatalog('Конкурсы')}>
          <span>Все конкурсы и проекты</span>
          <ArrowRight size={17} />
        </button>
      </section>
    </div>

    <section className="o-discover">
      <div className="o-discover-intro">
        <div className="o-discover-text">
          <span className="o-eyebrow">Навигатор направлений</span>
          <h2>По интересам<span>.</span></h2>
          <p className="o-discover-lead">Не нужно ограничивать себя чем-то одним. Выбирай свои любимые сферы — олимпиады и программы сгруппированы по предметам и индустриям.</p>
        </div>
        <div className="o-discover-art" aria-hidden="true">
          <img className="o-interests-compass-img" src={sitePath('/images/opportunities/interests-compass.png')} alt="" />
        </div>
      </div>
      <div className="o-discover-tags-grid">
        {[
          { label: 'Математика', icon: Sigma, tone: 'math', count: '18 олимпиад' },
          { label: 'Наука & Исследования', icon: Atom, tone: 'science', count: 'Физика, химия, био' },
          { label: 'Робототехника & IT', icon: Cpu, tone: 'tech', count: 'Код и инженерия' },
          { label: 'Техническое творчество', icon: Layers, tone: 'eng', count: 'Проекты и хакатоны' },
          { label: 'Дизайн & Медиа', icon: Palette, tone: 'design', count: 'Графика, архитектура' },
          { label: 'Музыка & Звук', icon: Music, tone: 'music', count: 'Исполнители и авторы' },
          { label: 'Литература & Слово', icon: BookOpen, tone: 'lit', count: 'Письмо, филология' },
          { label: 'Рисование & Арт', icon: Brush, tone: 'art', count: 'Живопись и композиция' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <button key={item.label} className={`o-interest-card o-interest-${item.tone}`} onClick={() => openCatalog('Все', item.label.split(' ')[0])}>
              <div className="o-interest-card-head">
                <span className="o-interest-icon-wrap"><Icon size={18} strokeWidth={1.8} /></span>
                <span className="o-interest-arrow"><ArrowUpRight size={16} /></span>
              </div>
              <div className="o-interest-card-body">
                <strong>{item.label}</strong>
                <small>{item.count}</small>
              </div>
            </button>
          )
        })}
      </div>
    </section>

    <section className="o-program-section">
      <div className="o-section-heading">
        <div>
          <span className="o-eyebrow">Новые люди, новые места</span>
          <h2>Образовательные программы</h2>
          <span className="o-program-subheading">Очные интенсивные смены в Образовательном центре «Сириус» (г. Сочи)</span>
        </div>
        <button onClick={() => openCatalog('Программы')}>
          <span>Все программы</span>
          <ArrowRight size={17} />
        </button>
      </div>
      <div className="o-program-grid">
        {programs.map((item, i) => {
          const programImages: Record<string, string> = {
            'sirius-science': '/images/opportunities/sirius-science.png',
            'sirius-art': '/images/opportunities/sirius-art.png',
            'sirius-literature': '/images/opportunities/sirius-literature.png',
          }
          const programThemes: Record<string, { tag: string; sub: string }> = {
            'sirius-science': { tag: '01 / Наука · Сириус', sub: 'Математика, физика, химия, ИИ' },
            'sirius-art': { tag: '02 / Искусство · Сириус', sub: 'Музыка, живопись, дизайн' },
            'sirius-literature': { tag: '03 / Литература · Сириус', sub: 'Писательское мастерство, филология' },
          }
          const meta = programThemes[item.id] || { tag: `0${i + 1} / Программа`, sub: item.tags.join(' · ') }
          const imgSrc = programImages[item.id]
          return (
            <article key={item.id} className={`o-program-card o-prog-${item.id}`}>
              <div className="o-program-card-top">
                <button type="button" className="o-program-label" aria-label={`Открыть программу: ${item.title}`} onClick={() => openDetail(item)}>
                  {meta.tag}
                </button>
                <SaveButton item={item} ids={savedIds} onSave={onSave} />
              </div>
              <div className="o-program-visual-wrap" onClick={() => openDetail(item)}>
                {imgSrc ? (
                  <img className="o-program-3d-img" src={sitePath(imgSrc)} alt={item.title} loading="eager" decoding="async" />
                ) : (
                  <Mark item={item} />
                )}
              </div>
              <button className="o-program-card-content" onClick={() => openDetail(item)}>
                <h3>{item.title}</h3>
                <p className="o-program-card-tags">{meta.sub}</p>
                <div className="o-program-card-bottom">
                  <span className="o-program-free-tag">Бесплатное участие · Сочи</span>
                  <span className="o-program-action-btn">
                    <span>{item.dateLabel}</span>
                    <ArrowUpRight size={18} />
                  </span>
                </div>
              </button>
            </article>
          )
        })}
      </div>
    </section>
    <div className="o-bottom-grid"><button className="o-grants" onClick={() => openCatalog('Гранты')}><span className="o-eyebrow">На следующем шаге</span><h2>Гранты и поддержка</h2><span>Гранты — готовим проверенную подборку <ArrowUpRight size={22} /></span></button><button className="o-everything" onClick={() => openCatalog('Все')}><Sparkles size={25} strokeWidth={1.3} /><h2>Все возможности</h2><span>Открыть весь каталог<ArrowRight size={20} /></span></button></div>
    <footer className="o-feed-footer"><span>Календарь сезона 2026/27</span><span>Сроки и условия — в карточках со ссылкой на организатора.</span><a href="https://commons.wikimedia.org/wiki/File:Twelve_collegia.jpg" target="_blank" rel="noreferrer">Фото СПбГУ: Bushy moustache · public domain ↗</a><a href="https://sozvezdiesirius.ru/" target="_blank" rel="noreferrer">Фото Сириуса: «Созвездие» ↗</a></footer>
  </section>
}
