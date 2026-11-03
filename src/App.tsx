import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, CalendarDays, Check, FileText, FolderOpen, GraduationCap, Plus, ScanLine, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import { OriginButton } from '@/components/ui/origin-button'
import { ProductDemo, type DemoPanel } from '@/components/landing/product-demo'
import AgencyHeroSection from '@/components/ui/hero-01'
import UniversityGallery from '@/components/landing/university-gallery'

const features = [
  { id: 'opportunities' as const, number: '01', title: 'Твои возможности', text: 'Олимпиады, гранты, конкурсы и смены. Найди то, от чего загорятся глаза.', tags: ['олимпиады', 'гранты', 'конкурсы'], theme: 'gold', icon: Search },
  { id: 'calendar' as const, number: '02', title: 'Всё вовремя', text: 'Важные даты — на виду. А следующий шаг — всегда под рукой.', tags: ['дедлайны', 'напоминания', 'этапы'], theme: 'lilac', icon: CalendarDays },
  { id: 'portfolio' as const, number: '03', title: 'Есть чем гордиться', text: 'Проекты, дипломы и личные победы. Собери историю своих достижений.', tags: ['достижения', 'проекты', 'дипломы'], theme: 'rose', icon: GraduationCap },
  { id: 'applications' as const, number: '04', title: 'От идеи — к заявке', text: 'Выбери цель. Разложи подготовку на шаги. Собери всё нужное в одном месте и двигайся в своём темпе.', tags: ['статусы заявок', 'чек-листы', 'личный план'], theme: 'blue', icon: FolderOpen },
  { id: 'documents' as const, number: '05', title: 'Слова найдутся', text: 'Требования, черновики и документы. Чтобы рассказать о себе — по делу и своим голосом.', tags: ['документы', 'структура', 'подготовка'], theme: 'orange', icon: FileText },
]

const faqs = [
  { question: 'Для кого «Поступишь»?', answer: 'Мы проектируем платформу для школьников России, 9–11 классов: тех, кто уже знает своё направление, и тех, кто пока присматривается к возможностям.' },
  { question: 'Откуда будут браться условия и дедлайны?', answer: 'Из официальных источников: сайтов организаторов, положений и правил конкретного сезона. В карточке возможности планируем показывать ссылку и дату проверки. Неопубликованные или противоречивые условия должны быть отмечены отдельно.' },
  { question: 'Нужно ли уже иметь портфолио?', answer: 'Начать можно с любого опыта: школьного проекта, участия в конкурсе или волонтёрства. Важны твоя роль, результат и подтверждающие материалы. Портфолио будет расти вместе с тобой.' },
  { question: 'А если я ещё не выбрал вуз?', answer: 'Можно начать с интересов: изучать направления и форматы, пробовать новое и постепенно уточнять свои планы. Выбирать университет сразу необязательно.' },
  { question: 'Здесь только олимпиады?', answer: 'В концепции также есть конкурсы, гранты и образовательные смены. Можно выбрать формат, который подходит твоим интересам и целям.' },
  { question: 'Можно уже пользоваться платформой?', answer: 'Пока доступен интерактивный концепт: можно посмотреть пример каталога, отметить шаги заявки и попробовать редактор черновика. Это демонстрация будущего продукта. Регистрация, реальные заявки и хранение документов ещё не подключены.' },
]

export default function App() {
  const [demoPanel, setDemoPanel] = useState<DemoPanel | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target) }
    }), { threshold: 0.08 })
    pageRef.current?.querySelectorAll('.reveal').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={pageRef}>
      <a className="skip-link" href="#idea">К содержимому</a>
      <main>
        <AgencyHeroSection onDemo={() => setDemoPanel('opportunities')} />
        <UniversityGallery />
        <section id="idea" className="about-section page-width reveal">
          <p className="eyebrow">01 — Знакомимся</p>
          <div className="about-grid">
            <h2 className="about-title">Хочешь<br />в тот самый<br /><span>вуз</span>?</h2>
            <div className="about-copy">
              <h2>Однажды скажешь:<br /><span>«Я поступил».</span></h2>
              <p>Найди свои олимпиады и собери путь в вуз мечты — от первого шага до поступления.</p>
              <OriginButton onClick={() => setDemoPanel('opportunities')}>Посмотреть, как это работает <ArrowUpRight size={19} /></OriginButton>
              <details className="bvi-detail"><summary>Как работает путь к БВИ?</summary><p>Право на БВИ зависит от олимпиадного результата и правил выбранного вуза, программы и года приёма. Для ряда олимпиад требуется подтверждающий результат ЕГЭ. Проверяй условия своего набора.</p><a href="https://ba.hse.ru/trajectory" target="_blank" rel="noreferrer">Пример: официальные траектории НИУ ВШЭ ↗</a><span>Источник проверен 2 ноября 2026 года.</span></details>
            </div>
          </div>
          <div className="section-tail"><span>Будущее ближе, чем кажется.</span><ArrowDown size={18} /><span>Листай — здесь всё о тебе</span></div>
        </section>

        <section id="possibilities" className="features-section page-width">
          <div className="section-heading reveal"><div><p className="eyebrow">02 — Что внутри</p><h2>Всё сложится<span className="lime-dot">.</span></h2></div><p>Когда возможности, планы и достижения<br className="desktop-break" /> наконец собираются в одном месте.</p></div>
          <div className="features-grid">
            {features.map(feature => <button key={feature.id} className={`feature-card feature-${feature.theme} reveal`} onClick={() => setDemoPanel(feature.id)} aria-label={`${feature.title} — открыть демо`}>
              <div className="feature-top"><span className="feature-number">{feature.number}</span><ArrowUpRight className="feature-arrow" size={23} /></div>
              <h3>{feature.title}</h3>
              <div className="feature-bottom"><p>{feature.text}</p></div>
            </button>)}
          </div>
        </section>

        <section className="benefits-section page-width">
          <div className="section-heading reveal"><div><p className="eyebrow">03 — С опорой на главное</p><h2>Спокойно.<br className="mobile-break" /> Ты справишься<span className="lime-dot">.</span></h2></div><p>Меньше открытых вкладок.<br />Больше ясности в том, что делать дальше.</p></div>
          <div className="benefits-grid reveal">
            <article className="benefit-card"><span className="lime-icon"><ScanLine size={20} /></span><h3>Вуз — в мечтах.<br />Путь — перед тобой.</h3><div className="benefit-rule" /><p>Держи в фокусе то, ради чего стараешься: своё направление, свой университет и первый день в новой жизни.</p><span className="benefit-foot">Твоя цель. Твой собственный маршрут.</span></article>
            <article className="benefit-card"><span className="lime-icon"><ShieldCheck size={20} /></span><h3>Уверенность<br />в деталях.</h3><div className="benefit-rule" /><p>Для условий и дедлайнов — официальные источники, конкретный сезон и дата проверки. Чтобы важное можно было перепроверить.</p><span className="benefit-foot">Принцип, на котором строим продукт.</span></article>
          </div>
        </section>

        <section id="how-it-works" className="journey-section page-width">
          <div className="section-heading reveal"><div><p className="eyebrow">04 — От интереса к действию</p><h2>Твой следующий шаг.</h2></div><p>Большие планы начинаются<br />с маленького «попробую».</p></div>
          <div className="journey-grid">
            <button className="journey-card journey-find reveal" onClick={() => setDemoPanel('opportunities')}>
              <div className="journey-visual"><div className="visual-label">Возможности / пример интерфейса</div><div className="search-sticker"><Search size={19} /><span>То самое, что тебе интересно</span></div><div className="mini-opportunity mini-first"><span>Олимпиада</span><Sparkles size={30} /><strong>А если<br />попробовать?</strong><small>Вымышленный пример</small></div><div className="mini-opportunity mini-second"><span>Образовательная смена</span><GraduationCap size={32} /><strong>Найти<br />своих.</strong><small>Вымышленный пример</small></div><span className="floating-star">✳</span></div>
              <div className="journey-caption"><h3>Найди то, что откликается</h3><ArrowUpRight size={22} /></div><p>По интересам, направлению и твоим планам.</p>
            </button>
            <button className="journey-card journey-plan reveal" onClick={() => setDemoPanel('applications')}>
              <div className="journey-visual"><div className="visual-label">Мои заявки / пример интерфейса</div><div className="mini-board"><div className="mini-board-top"><span className="tiny-logo"><BrandLogo /></span><span>Мой маршрут</span></div><h4>Одна цель.<br />Понятные шаги.</h4><div className="mini-task done"><Check size={15} /><span>Выбрать возможность</span></div><div className="mini-task done"><Check size={15} /><span>Проверить требования</span></div><div className="mini-task"><span className="empty-check" /><span>Рассказать о себе</span><span className="task-status">В процессе</span></div><div className="mini-board-footer"><span>Пример подготовки</span><span>02 / 03</span></div></div><div className="goal-sticker"><ArrowUpRight size={26} /><span>Всё получится.</span></div></div>
              <div className="journey-caption"><h3>Двигайся к своей цели</h3><ArrowUpRight size={22} /></div><p>Задачи, документы и этапы — перед глазами.</p>
            </button>
          </div>
        </section>

        <section id="faq" className="faq-section page-width reveal" aria-labelledby="faq-heading"><div><p className="eyebrow">05 — Кстати</p><h2 id="faq-heading">Есть<br />вопросы<span className="lime-dot">?</span></h2><svg className="faq-dialogue" viewBox="0 0 340 240" fill="none" aria-hidden="true">
            <g transform="rotate(-5 125 80)"><rect x="13" y="15" width="229" height="128" rx="22" fill="#252522"/><circle cx="36" cy="39" r="4" fill="#f4786c"/><text x="49" y="43" fill="#bfbfb6" fontSize="9" fontFamily="Golos Text, Arial">МНОГО ВОПРОСОВ — ЭТО НОРМАЛЬНО</text><path d="M32 55h190" stroke="#494940"/><text x="32" y="85" fill="#fff" fontSize="19" fontWeight="500" letterSpacing="-.5" fontFamily="Golos Text, Arial">С чего начать, если</text><text x="32" y="110" fill="#fff" fontSize="19" fontWeight="500" letterSpacing="-.5" fontFamily="Golos Text, Arial">хочется большего?</text></g>
            <g transform="rotate(4 220 163)"><rect x="97" y="105" width="229" height="124" rx="22" fill="#f4786c"/><rect x="114" y="122" width="72" height="20" rx="10" fill="#ffffff55"/><text x="125" y="135" fill="#71372f" fontSize="8" fontWeight="500" fontFamily="Golos Text, Arial">ПЕРВЫЙ ШАГ</text><text x="115" y="168" fill="#292420" fontSize="20" fontWeight="550" letterSpacing="-.6" fontFamily="Golos Text, Arial">С того, что тебе</text><text x="115" y="193" fill="#292420" fontSize="20" fontWeight="550" letterSpacing="-.6" fontFamily="Golos Text, Arial">интересно.</text><path d="M116 212h82m7 0h22" stroke="#a34c40" strokeLinecap="round"/><circle cx="298" cy="198" r="13" fill="#fff"/><path d="m293 203 10-10m-10 0h10v10" stroke="#292420" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></g>
          </svg></div><div className="faq-list">{faqs.map((faq, index) => <article key={faq.question} className={openFaq === index ? 'faq-item is-open' : 'faq-item'}><h3><button id={`faq-button-${index}`} aria-expanded={openFaq === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpenFaq(openFaq === index ? null : index)}>{faq.question}<Plus size={23} /></button></h3><div id={`faq-answer-${index}`} role="region" aria-labelledby={`faq-button-${index}`} hidden={openFaq !== index}><p>{faq.answer}</p></div></article>)}</div></section>

        <section className="closing-section" aria-labelledby="closing-heading">
          <div className="page-width">
            <p className="eyebrow closing-eyebrow">06 — Твой первый шаг</p>
            <h2 id="closing-heading">Твой <span>вуз</span> ближе,<br />когда есть план.</h2>
            <div className="closing-cards">
              <article className="closing-card">
                <img className="closing-photo" src="/images/campus/msu-aerial.jpg" alt="" loading="lazy" />
                <h3>Найди свою возможность</h3>
                <ul><li>Олимпиады, конкурсы, гранты и смены</li><li>Выбор по твоим интересам и целям</li><li>Условия из официальных источников</li></ul>
                <button className="closing-cta" onClick={() => setDemoPanel('opportunities')}>Найти возможность <span><ArrowUpRight size={20} /></span></button>
              </article>
              <article className="closing-card">
                <img className="closing-photo" src="/images/campus/hse-walkways.jpg" alt="" loading="lazy" />
                <h3>Собери свой маршрут</h3>
                <ul><li>Понятные шаги к большой цели</li><li>Заявки и важные даты в одном месте</li><li>Достижения и документы под рукой</li></ul>
                <button className="closing-cta" onClick={() => setDemoPanel('applications')}>Построить маршрут <span><ArrowUpRight size={20} /></span></button>
              </article>
            </div>
            <p className="closing-demo-note">Попробуй интерактивный концепт. Примеры в демо — вымышленные.</p>
          </div>
        </section>
      </main>

      <footer className="site-footer page-width"><a className="wordmark" href="#" aria-label="Поступишь, в начало"><BrandLogo /></a><span>Твой следующий шаг.</span><a href="#idea">Наверх <ArrowUpRight size={15} /></a></footer>
      <ProductDemo panel={demoPanel} onPanelChange={setDemoPanel} onClose={() => setDemoPanel(null)} />
    </div>
  )
}
