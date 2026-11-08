import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, Pause, Play } from 'lucide-react'
import HeroSection from '@/components/ui/hero-01-utils/hero'
import { BrandLogo } from '@/components/ui/brand-logo'
import { TiltedGridHero } from '@/components/ui/tilted-grid-hero'
import { sitePath } from '@/lib/site-path'
import credits from '../../../public/images/campus/credits.json'
import './concept.css'

const photos = credits.filter(({ file }) => ['msu-aerial.jpg', 'spbu-staircase.jpg', 'hse-atrium-wide.jpg', 'innopolis-modern.jpg'].includes(file))
const images = photos.map(({ file, alt }) => ({ src: sitePath('images/campus/' + file), alt }))
const steps = [
  { title: 'Найди своё', label: 'Поиск возможностей', detail: 'Начни с того, что тебе интересно. Открой олимпиады, гранты и конкурсы, в которых хочется попробовать себя.', note: 'Интересы → подборка', glyph: '✳' },
  { title: 'Успей подать', label: 'Календарь сезона', detail: 'Сохрани подходящее событие. Держи под рукой сроки регистрации, этапы и ссылки на правила организатора.', note: 'Событие → ближайший шаг', glyph: '↗' },
  { title: 'Собери доказательства', label: 'Портфолио и документы', detail: 'Собери дипломы и другие подтверждения в одном месте. Сверяй комплект документов с требованиями конкретного отбора.', note: 'Достижения → документы', glyph: '▤' },
]

export default function Concept() {
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const gallery = useRef<HTMLElement>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    if (gallery.current) observer.observe(gallery.current)
    return () => observer.disconnect()
  }, [])
  const current = steps[step]

  return <div className="concept">
    <header className="cv-header cv-width">
      <a href={sitePath('concept')} aria-label="Поступишь — начало"><BrandLogo /></a>
      <a href="#route" className="cv-nav">Твой маршрут <ArrowDown size={14} /></a>
      <a href={sitePath('app/')} className="cv-link">Открыть платформу <ArrowUpRight size={16} /></a>
    </header>
    <main>
      <div className="cv-first cv-width">
        <HeroSection
          onDemo={() => window.location.assign(sitePath('app/'))}
          intro="Навигатор поступления для 9–11 классов"
          title={<><span className="hero-title-line">Куда дальше?</span><span className="hero-title-line hero-title-accent">Решаешь ты.</span></>}
          description="Выбери вуз, в котором хочешь учиться. Найди олимпиады, гранты и конкурсы по своим интересам и собери из них план на сезон."
        />
        <aside className="cv-ticket">
          <div className="cv-ticket-top"><span>ПОЛЕВОЙ БЛОКНОТ</span><span>01 / 03</span></div>
          <div className="cv-diagram" aria-hidden="true">
            <svg viewBox="0 0 360 300" fill="none">
              <path d="M36 253C104 253 52 171 135 171S203 203 230 126 264 53 321 47" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" />
              <circle cx="36" cy="253" r="9" fill="currentColor" />
              <circle cx="135" cy="171" r="7" fill="currentColor" />
              <circle cx="230" cy="126" r="7" fill="currentColor" />
              <path d="M321 22Q324 44 346 47Q324 50 321 72Q318 50 296 47Q318 44 321 22Z" fill="#e52320" />
            </svg>
          </div>
          <p>Маршрут строится<br />по ходу дела.</p>
          <div className="cv-ticket-top"><span>9–11 КЛАССЫ</span><span>↗</span></div>
        </aside>
      </div>

      <section id="route" className="cv-route cv-width">
        <div className="cv-kicker">01 / Карта действий</div>
        <h2>Что можно сделать<br />уже в этом сезоне?</h2>
        <div className="cv-route-grid">
          <div className="cv-steps" role="group" aria-label="Шаги маршрута">
            {steps.map(({ title }, index) => <button key={title} type="button" aria-pressed={step === index} onClick={() => setStep(index)}><small>0{index + 1}</small>{title}<ArrowUpRight size={18} /></button>)}
          </div>
          <div className="cv-step-card" aria-live="polite">
            <div key={step} className="cv-step-content">
              <span className="cv-kicker">{current.label}</span>
              <span className="cv-glyph" aria-hidden="true">{current.glyph}</span>
              <p>{current.detail}</p><small>{current.note}</small>
            </div>
          </div>
        </div>
      </section>

      <section id="your-university" ref={gallery} className="cv-campus" aria-labelledby="cv-campus-title">
        <div className="cv-width cv-campus-heading">
          <div><div className="cv-kicker">02 / Точка назначения</div><h2 id="cv-campus-title">Где ты хочешь<br />оказаться?</h2></div>
          <p>У каждого кампуса свой ритм. Смотри шире и оставляй себе несколько вариантов.</p>
        </div>
        <TiltedGridHero images={images} className="cv-film" axis={50} tileHeight={58} aspectRatio={1.45} speed={8} curve={63} fade={9} paused={paused || !visible} />
        <div className="cv-width cv-film-controls">
          <details><summary>Фото и авторы</summary>{photos.map(photo => <p key={photo.file}><a href={photo.source}>{photo.alt} — {photo.author}</a>{' · '}{photo.licenseUrl ? <a href={photo.licenseUrl}>{photo.license}</a> : photo.license}</p>)}</details>
          <button aria-label={paused ? 'Продолжить фотоленту' : 'Приостановить фотоленту'} onClick={() => setPaused(value => !value)}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
        </div>
      </section>

      <section className="cv-finish cv-width">
        <div className="cv-kicker">03 / Правила маршрута</div>
        <div><h2>Один из путей — через олимпиаду.</h2><p>Результат олимпиады может дать право на поступление без вступительных испытаний. Всё зависит от результата и правил приёма на конкретную программу. Сроки и условия участия сверяем с официальными источниками.</p><a className="cv-link" href={sitePath('app/')}>Найти свой первый шаг <ArrowUpRight size={17} /></a></div>
      </section>
    </main>
    <footer className="cv-width cv-footer"><BrandLogo /><span>Маршруты для школьников 9–11 классов</span></footer>
  </div>
}
