import type { ReactNode } from 'react'
import { ArrowDown, ArrowUpRight, Atom, CodeXml, Palette, Sparkles } from 'lucide-react'

export default function HeroSection({ onDemo, intro, title, description }: { onDemo: () => void; intro?: string; title?: ReactNode; description?: ReactNode }) {
  return <section className="hero-section page-width" aria-labelledby="hero-heading">
    <div className="hero-intro"><span className="status-dot" /> {intro ?? 'Твой вуз. Твои люди. Твоё будущее.'}</div>
    <h1 id="hero-heading">{title ?? <><span className="hero-title-line">Вуз мечты.</span><span className="hero-title-line">Твой путь <span className="hero-title-accent">к БВИ.</span></span></>}</h1>
    <p className="hero-description">{description ?? <>Путь к поступлению без вступительных испытаний — через олимпиады.<br className="desktop-break" /> Найди свои возможности и собери маршрут к университету мечты.</>}</p>
    <div className="hero-actions">
      <button className="hero-cta" onClick={onDemo}>Начать свой путь <span><ArrowUpRight size={24} strokeWidth={1.6} /></span></button>
      <div className="hero-interests"><div className="interest-icons" aria-hidden="true"><span><Atom size={23} /></span><span><Palette size={23} /></span><span><CodeXml size={23} /></span><span><Sparkles size={22} /></span></div><p>Разные интересы.<br /><strong>Один твой маршрут.</strong></p></div>
    </div>
    <a href="#your-university" className="hero-scroll" aria-label="Посмотреть университеты"><ArrowDown size={18} /><span>Представь себя там</span></a>
  </section>
}
