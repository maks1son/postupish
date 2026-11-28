import { sitePath } from '@/lib/site-path'
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Pause, Play } from 'lucide-react'
import { TiltedGridHero } from '@/components/ui/tilted-grid-hero'
import credits from '../../../public/images/campus/credits.json'

const campusImages = [
  { src: sitePath('/images/campus/msu-1.jpg'), alt: 'Панорамный вид главного здания МГУ на закате' },
  { src: sitePath('/images/campus/hse-1.jpg'), alt: 'Главный корпус НИУ ВШЭ на Покровке' },
  { src: sitePath('/images/campus/spbu-1.jpg'), alt: 'Здание Двенадцати коллегий СПбГУ' },
  { src: sitePath('/images/campus/innopolis-1.jpg'), alt: 'Современный кампус Университета Иннополис' },
  { src: sitePath('/images/campus/rudn-1.jpg'), alt: 'Главный корпус и фонтан РУДН' },
  { src: sitePath('/images/campus/mgimo-1.jpg'), alt: 'Главный вход МГИМО МИД России' },
]

export default function UniversityGallery() {
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '100px' })
    if (sectionRef.current) observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])

  return <section ref={sectionRef} id="your-university" className="university-section" aria-labelledby="university-heading">
    <TiltedGridHero images={campusImages} speed={6} tileHeight={29} aspectRatio={1.55} curve={78} axis={56} fade={10} className="campus-gallery" data-paused={paused || !visible}>
      <div className="campus-heading"><span className="eyebrow">Представь: ты уже здесь.</span><h2 id="university-heading">Тот самый вуз.<br /><em>И ты — его часть.</em></h2></div>
      <div className="campus-bottom"><p>Первая пара. Свои люди. Совсем другой масштаб.<br />Всё это начинается с твоего решения поступить.</p><a href="#idea" className="campus-next">От мечты — к маршруту <ArrowDown size={15} /></a></div>
      <button className="campus-pause" onClick={() => setPaused(value => !value)} aria-pressed={paused} aria-label={paused ? 'Продолжить ленту фотографий' : 'Приостановить ленту фотографий'}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>
    </TiltedGridHero>
    <div className="campus-source-bar page-width"><span>МГУ · НИУ ВШЭ · Иннополис</span><details><summary>Фотографии и авторы</summary><div className="photo-credits"><p>Фотографии показывают университетскую атмосферу. Упоминание вузов не означает партнёрство с проектом.</p>{credits.filter(credit => campusImages.some(image => image.src.endsWith(`/${credit.file}`))).map(credit => <div key={credit.file}><a href={credit.source} target="_blank" rel="noreferrer">{credit.alt} — {credit.author}</a><span> · </span>{credit.licenseUrl ? <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> : <span>{credit.license}</span>}</div>)}<span>Фото показаны с кадрированием и лёгкой цветокоррекцией. Источники и сведения о правах — по ссылкам выше.</span></div></details></div>
  </section>
}
