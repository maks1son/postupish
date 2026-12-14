import { TiltedGridHero } from '@/components/ui/tilted-grid-hero'
import { universityImages } from './universities'
import { useIllustrationPause } from './orbit/motion-preference'
import campusCredits from '../../../public/images/campus/credits.json'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Heart, Search, X } from 'lucide-react'
import { sitePath } from '@/lib/site-path'
import { opportunities, type Opportunity } from './opportunities-data'
import { raexSource, raexTop100, rsoshEntries, rsoshOrder, verifiedOrganizerRanks } from './rsosh-2026'
import { LiveObject } from './orbit/live-object'
import RaexGallerySupplement from './raex-gallery-supplement'
import RaexCampusPhoto from './raex-campus-photo'

const shortNames: Partial<Record<number, string>> = {
  1: 'МГУ', 2: 'МГТУ им. Баумана', 3: 'МФТИ', 4: 'СПбГУ', 5: 'НИЯУ МИФИ', 6: 'НИУ ВШЭ',
  7: 'МГИМО', 8: 'РАНХиГС', 9: 'СПбПУ', 10: 'Финуниверситет', 11: 'Сеченовский университет',
  12: 'УрФУ', 13: 'ТПУ', 14: 'РУДН', 15: 'ИТМО', 16: 'НГУ', 17: 'МИСИС', 18: 'РЭУ им. Плеханова',
  19: 'ТГУ', 20: 'КФУ', 21: 'РНИМУ им. Пирогова', 22: 'МАИ', 23: 'СФУ', 24: 'НИУ МЭИ', 25: 'ДВФУ',
}
const aliases: Partial<Record<number, string>> = {
  1: 'MSU', 2: 'Бауманка', 3: 'Физтех MIPT', 4: 'SPBU', 6: 'Вышка HSE', 7: 'Московский государственный институт международных отношений',
  9: 'Политех', 10: 'ФУ при Правительстве РФ', 11: 'Первый мед МГМУ', 15: 'ITMO', 18: 'Плешка',
  27: 'РГУ нефти и газа', 30: 'НИУ МГСУ', 31: 'ЮФУ', 32: 'МПГУ', 33: 'МГЛУ', 36: 'ННГУ',
  37: 'РТУ МИРЭА', 38: 'ВАВТ', 40: 'РХТУ', 41: 'РГПУ', 42: 'ЮУрГУ', 44: 'МГПУ',
  45: 'Самарский университет СГАУ', 46: 'СПбГЭУ', 47: 'НГТУ', 50: 'РГГУ', 52: 'СамГМУ',
  59: 'ДГТУ', 61: 'СВФУ', 63: 'ТУСУР', 68: 'БФУ', 80: 'Московский Политех', 81: 'СГУ', 87: 'СамГТУ', 91: 'ГУУ', 99: 'МТУСИ', 100: 'УУНиТ',
}
const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const directory = raexTop100.map((name, i) => ({
  name, rank: i + 1,
  searchable: normalize([name, shortNames[i + 1], aliases[i + 1]].join(' ')),
  entries: rsoshEntries.filter(row => verifiedOrganizerRanks[row.number]?.includes(i + 1)),
}))

export function universityMatches(query: string) {
  const clean = normalize(query)
  if (/^\d+$/.test(clean)) return directory.filter(row => row.rank === Number(clean))
  const terms = clean.split(' ').filter(Boolean)
  return directory.filter(row => terms.every(term => row.searchable.includes(term)))
}

const favoriteKey = 'postupish:raex-favorites'
const campusPhotos: Partial<Record<number, string[]>> = {
  1: ['msu-1.jpg', 'msu-2.jpg', 'msu-3.jpg'],
  2: ['bauman.jpg'],
  4: ['spbu-1.jpg'],
  6: ['hse-1.jpg', 'hse-2.jpg', 'hse-3.jpg'],
  7: ['mgimo-1.jpg', 'mgimo-2.jpg', 'mgimo-3.jpg'],
  14: ['rudn-1.jpg', 'rudn-2.jpg', 'rudn-3.jpg'],
}
const miptBviNumbers = [38, 11, 35, 30, 58, 26, 52]
const miptRules = 'https://pk.mipt.ru/bachelor/2027_olympiads/'

function readFavorites(): number[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]')
    return Array.isArray(stored) ? [...new Set(stored.filter(value => Number.isInteger(value) && value >= 1 && value <= raexTop100.length))] : []
  } catch { return [] }
}

export type UniversityFilters = { universityQuery: string; onlyFavorites: boolean }
type Props = UniversityFilters & {
  previous?: string
  rank: number
  onFilter: (options: Partial<UniversityFilters>) => void
  onRankChange: (rank: number) => void
  onBack: () => void
  onOpen: (item: Opportunity) => void
}

export default function RaexUniversities({ rank, previous, universityQuery, onlyFavorites, onFilter, onRankChange, onBack, onOpen }: Props) {
  const [favorites, setFavorites] = useState(readFavorites)
  const [storageError, setStorageError] = useState(false)
  const [lastSaved, setLastSaved] = useState(0)
  const matches = universityMatches(universityQuery)
  const visible = onlyFavorites ? matches.filter(row => favorites.includes(row.rank)) : matches
  const selected = directory[rank - 1]

  function favoriteButton(place: number, showText = false) {
    const saved = favorites.includes(place)
    return <button type="button" className={'raex-favorite ex-favorite ' + (showText ? 'orbit-quiet' : 'orbit-icon')} aria-pressed={saved}
      aria-label={(saved ? 'Убрать из избранного: ' : 'В избранное: ') + raexTop100[place - 1]}
      title={saved ? 'Убрать из избранного' : 'В избранное'}
      onClick={() => {
        const next = saved ? favorites.filter(value => value !== place) : [...favorites, place]
        setFavorites(next)
        setLastSaved(saved ? 0 : place)
        try { localStorage.setItem(favoriteKey, JSON.stringify(next)); setStorageError(false) } catch { setStorageError(true) }
      }}>
      <Heart size={20} fill={saved ? 'currentColor' : 'none'} strokeWidth={1.7} aria-hidden="true" />
      {showText && (saved ? 'В избранном' : 'В избранное')}
    </button>
  }

  function olympiadList(rows: typeof rsoshEntries, group: string) {
    return <ul className="ex-school-events">{rows.map(row => {
      const item = opportunities.find(entry => entry.id === (row.existingId ?? 'rsosh-' + row.number))
      return <li key={row.number}>
        {item ? <button type="button" id={'ex-' + group + '-' + row.number} onClick={() => onOpen(item)}>
          <strong>{row.title}</strong><ArrowRight size={18} aria-hidden="true" />
        </button> : row.title}
      </li>
    })}</ul>
  }

  const alert = storageError && <p className="ex-error" role="alert">Не удалось сохранить избранное на устройстве. После ухода со страницы отметка может исчезнуть.</p>

  if (!selected) return <section className="orbit-page ex-page ex-colleges raex-page" aria-labelledby="raex-title">
    <header className="ex-intro">
      <div className="ex-intro-title">
        <button type="button" className="ex-back raex-back" onClick={onBack}><ArrowLeft size={17} /> {previous === 'catalog' ? 'К поиску' : 'Возможности'}</button>
        <h1 className="orbit-title" id="raex-title" tabIndex={-1}>Топ-100 вузов</h1>
        <button type="button" className="ex-marked" aria-label="Избранное" aria-pressed={onlyFavorites}
          onClick={() => { setLastSaved(0); onFilter({ onlyFavorites: !onlyFavorites }) }}>
          <Heart size={18} fill={onlyFavorites ? 'currentColor' : 'none'} />Избранное <span>{favorites.length}</span>
        </button>
      </div>
      <div className="ex-lens">
        <LiveObject kind="opportunities" value={onlyFavorites ? 6 : 5} count={visible.length}
          revision={'rank:' + universityQuery.length + ':' + Number(onlyFavorites) + ':' + favorites.length}
          completed={lastSaved !== 0} />
      </div>
      <div className="ex-query">
        <Search size={22} strokeWidth={1.7} />
        <input id="ex-school-search" type="search" aria-label="Поиск вузов в топ-100" placeholder="Название, сокращение или место"
          value={universityQuery} onChange={event => { setLastSaved(0); onFilter({ universityQuery: event.target.value }) }} />
        {universityQuery && <button className="orbit-icon" type="button" aria-label="Очистить поиск вузов" onClick={() => {
          onFilter({ universityQuery: '' }); document.getElementById('ex-school-search')?.focus()
        }}><X size={18} /></button>}
      </div>
    </header>
    {alert}
    <CampusStrip />
    <div className="ex-section-title">
      <h2 className="orbit-subhead">Топ-100 · RAEX 2026</h2>
      <p className="orbit-meta" role="status">Найдено: {visible.length}</p>
    </div>
    {visible.length > 0 ? <ol className="ex-ranking raex-ranking">
      {visible.map(({ name, rank: place, entries }) =>
        <li key={place} value={place}>
          <button type="button" id={'ex-school-' + place} className="raex-rank-open" onClick={() => onRankChange(place)}>
            <span className="ex-place orbit-time">{place}</span>
            <span className="ex-rank-name"><strong>{name}</strong>
              {entries.length > 0 && <small>{entries.slice(0, 2).map(row => row.title).join(' · ')}{entries.length > 2 ? ' + ещё ' + (entries.length - 2) : ''}</small>}
            </span>
            <ChevronRight className="ex-rank-arrow" size={18} aria-hidden="true" />
          </button>
          {favoriteButton(place)}
        </li>
      )}
    </ol> : <div className="ex-empty" role="status">
      <h2 className="orbit-heading">{onlyFavorites && !favorites.length ? 'Пока нет избранных вузов' : 'Такого вуза нет в списке'}</h2>
      <p>{onlyFavorites && !favorites.length ? 'Сохрани вуз сердечком рядом с названием.' : 'Уточни название или проверь сокращение.'}</p>
      <button type="button" className="orbit-quiet" onClick={() => onFilter({ onlyFavorites: false, universityQuery: '' })}>Весь рейтинг <ArrowRight size={17} /></button>
    </div>}
    <footer className="ex-foot">
      <h2 className="orbit-subhead">Как составлен рейтинг</h2>
      <p>RAEX оценивает условия обучения, востребованность выпускников у работодателей и научную деятельность вузов. Под названиями указаны только те олимпиады, для которых проверен организатор.</p>
      <a href={raexSource} target="_blank" rel="noreferrer">Рейтинг и методика RAEX <ArrowUpRight size={15} /></a>
    </footer>
  </section>

  const bvi = rank === 3 ? miptBviNumbers.map(number => rsoshEntries.find(row => row.number === number)!) : []
  const photos = campusPhotos[rank]
  const fullName = rank === 7 ? 'Московский государственный институт международных отношений МИД России' : selected.name
  return <article className="orbit-page ex-page ex-school raex-university" aria-labelledby="raex-title">
    <button className="ex-back raex-back" type="button" onClick={onBack}><ArrowLeft size={17} /> {previous === 'feed' ? 'К возможностям' : onlyFavorites ? 'К избранным вузам' : 'К рейтингу'}</button>
    <div className="ex-school-heading">
      <div>
        <h1 id="raex-title" className={'orbit-title' + ((shortNames[rank]?.length ?? Infinity) > 14 ? ' ex-long-title' : '')} tabIndex={-1}>{shortNames[rank] ?? fullName}</h1>
        {shortNames[rank] && <p className="orbit-deck">{fullName}</p>}
      </div>
      <a className="ex-school-rank" href={raexSource} target="_blank" rel="noreferrer">
        <span className="orbit-number">№ {rank}</span><span>RAEX 2026 <ArrowUpRight size={14} /></span>
      </a>
    </div>
    <div className="ex-school-commands">
      {favoriteButton(rank, true)}
      {rank === 7 && <a className="ex-link" href="https://abiturient.mgimo.ru/" target="_blank" rel="noreferrer">Приём в МГИМО <ArrowUpRight size={17} /></a>}
    </div>
    {alert}
    {rank === 7 && <p>Москва · Международные отношения, право, экономика и журналистика.</p>}
    {photos && <figure className="ex-campus">
      <div className="ex-campus-line">
        {photos.map((file, i) => <img key={file} src={sitePath('images/campus/' + file)} alt={'Кампус: ' + fullName + ', фото ' + (i + 1)} decoding="async" />)}
      </div>
      <figcaption><a href={rank === 2 ? 'https://commons.wikimedia.org/wiki/File:Main_building_of_the_Bauman_Moscow_State_Technical_University_2024-09_1726778850.jpg' : sitePath('images/campus/credits.json')} target="_blank" rel="noreferrer">
        {rank === 2 ? 'Wikimedia Commons, CC BY 4.0' : 'Фотографии и авторы'} ↗
      </a></figcaption>
    </figure>}
    <div className="ex-split ex-school-body">
      <div>
        <h2 className="orbit-heading">Олимпиады вуза</h2>
        {selected.entries.length ? olympiadList(selected.entries, 'organizer') : <p>Пока нет проверенных связей с олимпиадами.</p>}
        {bvi.length > 0 && <>
          <h2 className="orbit-subhead">БВИ по проекту правил МФТИ</h2>
          <p>В проекте на 2027 год учитываются и олимпиады других организаторов. Победителям нужен результат за 11 класс, для «Физтеха» учитывается и 10 класс. Подтверждение по профильному предмету: от 85 баллов ЕГЭ или вступительного испытания МФТИ. Проверь итоговые правила своей программы.</p>
          {olympiadList(bvi, 'bvi')}
          <a className="ex-link" href={miptRules} target="_blank" rel="noreferrer">Проект условий МФТИ <ArrowUpRight size={15} /></a>
        </>}
      </div>
      <aside>
        <h2 className="orbit-subhead">Льготы при поступлении</h2>
        <p>Вуз решает, какие дипломы дают право на приём без вступительных испытаний (БВИ) или 100 баллов по предмету. Условия зависят от программы.</p>
        {!bvi.length && <p>Условия БВИ на 2027 год пока не сверены.</p>}
        <a className="ex-link" href={rsoshOrder} target="_blank" rel="noreferrer">Перечень Минобрнауки 2026/27 <ArrowUpRight size={15} /></a>
      </aside>
    </div>
    {rank === 2 || rank === 3 || rank === 4 ? <RaexGallerySupplement rank={rank} name={fullName} /> : !photos && <RaexCampusPhoto key={rank} rank={rank} name={fullName} />}
  </article>
}

function CampusStrip() {
  const [paused, setPaused] = useIllustrationPause()
  return <div className="rank-strip">
    <TiltedGridHero images={universityImages} speed={6} tileHeight={77} axis={50} aspectRatio={1.55} curve={54} fade={6} paused={paused}
      renderImageOverlay={image => <span className="campus-name">{image.alt}</span>} />
    <div><details><summary>Фото кампусов и авторы</summary>{campusCredits.filter(c => universityImages.some(i=>i.src.endsWith('/'+c.file))).map(c=><p key={c.file}><a href={c.source} target="_blank" rel="noreferrer">{c.alt} · {c.author}</a> · {c.license}</p>)}</details>
    <button type="button" onClick={()=>setPaused(!paused)}>{paused?'Продолжить движение':'Пауза'}</button></div>
  </div>
}
