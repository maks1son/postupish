import RaexGallerySupplement from './raex-gallery-supplement'
import RaexCampusPhoto from './raex-campus-photo'
import { useState } from 'react'
import { sitePath } from '@/lib/site-path'
import { ArrowLeft, ArrowUpRight, ChevronRight, Heart, Search } from 'lucide-react'
import { opportunities, type Opportunity } from './opportunities-data'
import { raexSource, raexTop100, rsoshEntries, rsoshOrder, verifiedOrganizerRanks } from './rsosh-2026'

const universityAliases: Record<number, string> = {
  1: 'МГУ', 2: 'МГТУ Бауманка', 3: 'МФТИ Физтех', 4: 'СПбГУ',
  5: 'МИФИ', 6: 'ВШЭ НИУ ВШЭ', 7: 'МГИМО', 8: 'РАНХиГС', 9: 'СПбПУ Политех',
}
const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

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

export default function RaexUniversities({ rank, onRankChange, onBack, onOpen }: {
  rank: number
  onRankChange: (rank: number) => void
  onBack: () => void
  onOpen: (item: Opportunity) => void
}) {
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(favoriteKey) ?? '[]')
      return Array.isArray(stored) ? stored.filter(value => Number.isInteger(value) && value >= 1 && value <= raexTop100.length) : []
    } catch {
      return []
    }
  })
  const [onlyFavorites, setOnlyFavorites] = useState(false)

  const [query, setQuery] = useState('')
  const terms = normalize(query).split(' ').filter(Boolean)
  const matches = raexTop100.map((name, index) => ({ name, place: index + 1 })).filter(({ name, place }) => {
    const searchable = normalize(name + ' ' + (universityAliases[place] ?? ''))
    return terms.every(term => searchable.includes(term))
  })
  const visible = onlyFavorites ? matches.filter(({ place }) => favorites.includes(place)) : matches

  function favoriteButton(place: number, showText = false) {
    const saved = favorites.includes(place)
    return <button type="button" className="raex-favorite" aria-pressed={saved}
      aria-label={`${saved ? 'Убрать из избранного' : 'В избранное'}: ${raexTop100[place - 1]}`}
      onClick={() => {
        const next = saved ? favorites.filter(value => value !== place) : [...favorites, place]
        setFavorites(next)
        try { localStorage.setItem(favoriteKey, JSON.stringify(next)) } catch { /* Keep the current session usable. */ }
      }}>
      <Heart size={24} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
      {showText && (saved ? 'В избранном' : 'В избранное')}
    </button>
  }

  function changeRank(place: number) {
    onRankChange(place)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const organized = rsoshEntries.filter(row => verifiedOrganizerRanks[row.number]?.includes(rank))
  const bvi = rank === 3 ? miptBviNumbers.map(number => rsoshEntries.find(row => row.number === number)!) : []

  function olympiadList(rows: typeof rsoshEntries) {
    return <ul className="raex-olympiads">{rows.map(row => {
      const item = opportunities.find(entry => entry.id === (row.existingId ?? `rsosh-${row.number}`))
      return <li key={row.number}><button disabled={!item} onClick={() => item && onOpen(item)}>
        <strong>{row.title}</strong><ArrowUpRight size={16} aria-hidden="true" />
      </button></li>
    })}</ul>
  }

  return <section className="o-page o-catalog raex-page" aria-labelledby="raex-title">
    <button className="raex-back" onClick={() => rank ? changeRank(0) : onBack()}>
      <ArrowLeft size={18} /> {rank ? 'К рейтингу' : 'Возможности'}
    </button>
    {rank === 0 ? <>
      <header className="raex-heading">
        <span className="o-eyebrow">RAEX · 2026</span>
        <h1 id="raex-title">Топ-100 <em>вузов России</em></h1>
        <button className="raex-favorite" aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}>
          <Heart size={18} aria-hidden="true" /> Избранное
        </button>
      </header>
      <label className="raex-search">
        <Search size={19} aria-hidden="true" />
        <input type="search" aria-label="Поиск вузов в топ-100" placeholder="Найти вуз в топ-100"
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {visible.length > 0 ? <ol className="raex-ranking">
        {visible.map(({ name, place }) =>
          <li key={place} value={place} data-band={place <= 10 ? "top10" : place <= 20 ? "top20" : undefined}>
            <button className="raex-rank-open" onClick={() => changeRank(place)}>
              <span className="raex-place">{place}</span><strong>{name}</strong><ChevronRight size={18} aria-hidden="true" />
            </button>
            {favoriteButton(place)}
          </li>
        )}
      </ol> : <p className="raex-search-empty" role="status">
        {!matches.length ? 'В топ-100 такого вуза нет.' : terms.length ? 'В избранном такого вуза нет.' : 'Нажми на сердечко рядом с вузом, чтобы сохранить его.'}
      </p>}
      <footer className="raex-university">
        <h2>Как составлен рейтинг</h2>
        <p>RAEX оценивает условия для получения качественного образования, востребованность выпускников у работодателей и научно-исследовательскую деятельность вузов.</p>
        <a href={raexSource} target="_blank" rel="noreferrer">Рейтинг и методика RAEX ↗</a>
      </footer>
    </> : <section className="raex-university" aria-labelledby="raex-title">
      <span className="o-eyebrow">№ {rank} · RAEX 2026</span>
      <h1 id="raex-title">{rank === 7 ? "Московский государственный институт международных отношений МИД России" : raexTop100[rank - 1]}</h1>
      {rank === 7 && <p>Москва · Международные отношения, право, экономика и журналистика. <a href="https://abiturient.mgimo.ru/" target="_blank" rel="noreferrer">Приём в МГИМО ↗</a></p>}
      {favoriteButton(rank, true)}
      {campusPhotos[rank] || rank === 3 ? <div className="raex-campus">
        {campusPhotos[rank]?.slice(0, 1).map((photo, index) => <img key={photo} src={sitePath(`/images/campus/${photo}`)} alt={`Кампус вуза, фото ${index + 1}`} />)}
        <RaexGallerySupplement rank={rank} name={raexTop100[rank - 1]} />
        {campusPhotos[rank]?.slice(1).map((photo, index) => <img key={photo} src={sitePath(`/images/campus/${photo}`)} alt={`Кампус вуза, фото ${index + 2}`} />)}
        {campusPhotos[rank] && <a href={rank === 2 ? "https://commons.wikimedia.org/wiki/File:Main_building_of_the_Bauman_Moscow_State_Technical_University_2024-09_1726778850.jpg" : sitePath('/images/campus/credits.json')} target="_blank" rel="noreferrer">{rank === 2 ? "Фото: Wikimedia Commons, CC BY 4.0" : "Источники фотографий"} ↗</a>}
      </div> : <RaexCampusPhoto key={rank} rank={rank} name={raexTop100[rank - 1]} />}
      <h3>Олимпиады, которые проводит вуз</h3>
      {organized.length ? olympiadList(organized) : <p>Связи с олимпиадами для этого вуза ещё не сверены.</p>}
      <h3>Льготы при поступлении</h3>
      <p>Минобрнауки утверждает перечень и уровни олимпиад. Вуз определяет, какие дипломы дают БВИ или 100 баллов на конкретных программах.</p>
      {bvi.length ? <>
        <p>В проекте правил МФТИ на 2027 год перечислены дипломы для БВИ. Сюда входят олимпиады других организаторов, например МГУ. Для победителей нужен результат за 11 класс, для «Физтеха» учитывается и 10 класс. Подтверждение по профильному предмету — от 85 баллов ЕГЭ или вступительного испытания МФТИ. Проверь итоговые правила и свою программу.</p>
        {olympiadList(bvi)}
        <a href={miptRules} target="_blank" rel="noreferrer">Проект условий МФТИ ↗</a>
      </> : <p>Условия БВИ на сезон 2027 пока не сверены. Проверь правила приёма по своей программе.</p>}
      <a href={rsoshOrder} target="_blank" rel="noreferrer">Перечень Минобрнауки 2026/27 ↗</a>
    </section>}
  </section>
}
