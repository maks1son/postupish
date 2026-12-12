import { sitePath } from '@/lib/site-path'
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, CalendarDays, Check, FileText, FolderOpen, GraduationCap, Plus, ScanLine, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { BrandLogo } from '@/components/ui/brand-logo'
import { OriginButton } from '@/components/ui/origin-button'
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
  { question: 'Можно уже пользоваться платформой?', answer: 'Да, кнопки на этой странице открывают продукт. Доступны знакомство, обзор, возможности и мои заявки. Данные сохраняются локально в браузере; некоторые разделы ещё разрабатываются. Заявки организаторам платформа не отправляет.' },
]

export default function App() {
  const openProduct = () => window.location.assign(sitePath('app/'))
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
        <AgencyHeroSection onDemo={() => openProduct()} />
        <UniversityGallery />
        <section id="idea" className="about-section page-width reveal">
          <p className="eyebrow">01 — Знакомимся</p>
          <div className="about-grid">
            <h2 className="about-title">Хочешь<br />в тот самый<br /><span>вуз</span>?</h2>
            <div className="about-copy">
              <h2>Однажды скажешь:<br /><span>«Я поступил».</span></h2>
              <p>Найди свои олимпиады и собери путь в вуз мечты — от первого шага до поступления.</p>
              <OriginButton onClick={() => openProduct()}>Посмотреть, как это работает <ArrowUpRight size={19} /></OriginButton>
              <details className="bvi-detail"><summary>Как работает путь к БВИ?</summary><p>Право на БВИ зависит от олимпиадного результата и правил выбранного вуза, программы и года приёма. Для ряда олимпиад требуется подтверждающий результат ЕГЭ. Проверяй условия своего набора.</p><a href="https://ba.hse.ru/trajectory" target="_blank" rel="noreferrer">Пример: официальные траектории НИУ ВШЭ ↗</a><span>Источник проверен 2 ноября 2026 года.</span></details>
            </div>
          </div>
          <div className="section-tail"><span>Будущее ближе, чем кажется.</span><ArrowDown size={18} /><span>Листай — здесь всё о тебе</span></div>
        </section>

        <section id="possibilities" className="features-section page-width">
          <div className="section-heading reveal"><div><p className="eyebrow">02 — Что внутри</p><h2>Всё сложится<span className="lime-dot">.</span></h2></div><p>Когда возможности, планы и достижения<br className="desktop-break" /> наконец собираются в одном месте.</p></div>
          <div className="features-grid">
            {features.map(feature => <button key={feature.id} className={`feature-card feature-${feature.theme} reveal`} onClick={() => openProduct()} aria-label={`${feature.title} — перейти в продукт`}>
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
            <button className="journey-card journey-find reveal" onClick={() => openProduct()}>
              <div className="journey-visual"><div className="visual-label">Возможности / пример интерфейса</div><div className="search-sticker"><Search size={19} /><span>То самое, что тебе интересно</span></div><div className="mini-opportunity mini-first"><span>Олимпиада</span><Sparkles size={30} /><strong>А если<br />попробовать?</strong><small>Вымышленный пример</small></div><div className="mini-opportunity mini-second"><span>Образовательная смена</span><GraduationCap size={32} /><strong>Найти<br />своих.</strong><small>Вымышленный пример</small></div><span className="floating-star">✳</span></div>
              <div className="journey-caption"><h3>Найди то, что откликается</h3><ArrowUpRight size={22} /></div><p>По интересам, направлению и твоим планам.</p>
            </button>
            <button className="journey-card journey-plan reveal" onClick={() => openProduct()}>
              <div className="journey-visual"><div className="visual-label">Мои заявки / пример интерфейса</div><div className="mini-board"><div className="mini-board-top"><span className="tiny-logo"><BrandLogo /></span><span>Мой маршрут</span></div><h4>Одна цель.<br />Понятные шаги.</h4><div className="mini-task done"><Check size={15} /><span>Выбрать возможность</span></div><div className="mini-task done"><Check size={15} /><span>Проверить требования</span></div><div className="mini-task"><span className="empty-check" /><span>Рассказать о себе</span><span className="task-status">В процессе</span></div><div className="mini-board-footer"><span>Пример подготовки</span><span>02 / 03</span></div></div><div className="goal-sticker"><ArrowUpRight size={26} /><span>Всё получится.</span></div></div>
              <div className="journey-caption"><h3>Двигайся к своей цели</h3><ArrowUpRight size={22} /></div><p>Задачи, документы и этапы — перед глазами.</p>
            </button>
          </div>
        </section>

        <section id="faq" className="faq-section page-width reveal" aria-labelledby="faq-heading"><div><p className="eyebrow">05 — Кстати</p><h2 id="faq-heading">Есть<br />вопросы<span className="lime-dot">?</span></h2><svg className="faq-dialogue" viewBox="0 0 340 240" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="faq-ink" x1="35" y1="15" x2="220" y2="150" gradientUnits="userSpaceOnUse"><stop stopColor="#44443e"/><stop offset="1" stopColor="#20201e"/></linearGradient>
              <linearGradient id="faq-coral" x1="130" y1="95" x2="305" y2="225" gradientUnits="userSpaceOnUse"><stop stopColor="#ffa093"/><stop offset="1" stopColor="#ec6558"/></linearGradient>
              <linearGradient id="faq-pearl" x1="90" y1="45" x2="135" y2="115" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset="1" stopColor="#d4d4c9"/></linearGradient>
            </defs>
            <g transform="rotate(-6 120 85)">
              <path d="M38 18h155a23 23 0 0 1 23 23v72a23 23 0 0 1-23 23h-82l-40 26v-26H38a23 23 0 0 1-23-23V41a23 23 0 0 1 23-23Z" fill="url(#faq-ink)" stroke="#51514a"/>
              <path d="M39 24h146" stroke="#ffffff26" strokeLinecap="round"/>
              <circle cx="37" cy="39" r="2" fill="#f4786c"/><circle cx="45" cy="39" r="2" fill="#78786f"/><circle cx="53" cy="39" r="2" fill="#78786f"/>
              <path d="M94 65c0-13 10-21 24-21s25 8 25 20c0 18-25 20-25 36" stroke="#00000045" strokeWidth="12" strokeLinecap="round" transform="translate(3 4)"/>
              <path d="M94 65c0-13 10-21 24-21s25 8 25 20c0 18-25 20-25 36" stroke="url(#faq-pearl)" strokeWidth="11" strokeLinecap="round"/>
              <circle cx="118" cy="117" r="6" fill="url(#faq-pearl)"/>
            </g>
            <g transform="rotate(5 225 160)">
              <path d="M145 100h157a23 23 0 0 1 23 23v66a23 23 0 0 1-23 23h-24v20l-34-20h-99a23 23 0 0 1-23-23v-66a23 23 0 0 1 23-23Z" fill="url(#faq-coral)" stroke="#e77c6c"/>
              <path d="M146 106h142" stroke="#ffffff66" strokeLinecap="round"/>
              <circle cx="226" cy="157" r="34" stroke="#a43f3030" strokeWidth="1"/>
              <circle cx="226" cy="157" r="29" fill="#ffffff30" stroke="#ffffff55"/>
              <path d="m211 158 11 11 23-26" stroke="#a33e3460" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" transform="translate(1 3)"/>
              <path d="m211 158 11 11 23-26" stroke="#fffaf5" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M143 191h18m6 0h7" stroke="#9b493c70" strokeWidth="2" strokeLinecap="round"/>
            </g>
          </svg></div><div className="faq-list">{faqs.map((faq, index) => <article key={faq.question} className={openFaq === index ? 'faq-item is-open' : 'faq-item'}><h3><button id={`faq-button-${index}`} aria-expanded={openFaq === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpenFaq(openFaq === index ? null : index)}><span className="faq-index">{String(index + 1).padStart(2, '0')}</span><span className="faq-question">{faq.question}</span><span className="faq-toggle"><Plus size={19} /></span></button></h3><div className="faq-answer" id={`faq-answer-${index}`} role="region" aria-labelledby={`faq-button-${index}`} aria-hidden={openFaq !== index} inert={openFaq !== index}><div className="faq-answer-inner"><p>{faq.answer}</p></div></div></article>)}</div></section>

        <section className="closing-section" aria-labelledby="closing-heading">
          <div className="page-width">
            <p className="eyebrow closing-eyebrow">06 — Твой первый шаг</p>
            <h2 id="closing-heading">Твой <span>вуз</span> ближе,<br />когда есть план.</h2>
            <div className="closing-cards">
              <article className="closing-card">
                <div className="closing-card-header">
                  <img className="closing-photo" src={sitePath('/images/campus/msu-1.jpg')} alt="" loading="lazy" />
                  <span className="closing-card-badge">Пример возможности</span>
                </div>
                <h3>Найди свою возможность</h3>
                <ol className="closing-steps">
                  <li className="closing-step-item">
                    <span className="closing-step-num">1</span>
                    <div className="closing-step-body">
                      <strong>Каталог 55+ направлений</strong> — олимпиады РСОШ, хакатоны, гранты и научные смены
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">2</span>
                    <div className="closing-step-body">
                      <strong>Точные льготы приёма 2026</strong> — поступление БВИ, 100 баллов ЕГЭ и до +10 баллов ИД
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">3</span>
                    <div className="closing-step-body">
                      <strong>Персональные фильтры</strong> — быстрый подбор по классам (9–11), предметам и вузам мечты
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">4</span>
                    <div className="closing-step-body">
                      <strong>Официальные источники</strong> — проверенные правила организаторов и прямые регламенты
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">5</span>
                    <div className="closing-step-body">
                      <strong>Автоматический трекинг</strong> — напоминания о регистрации, подтверждение шифров и туров
                    </div>
                  </li>
                </ol>
                <button className="closing-cta" onClick={() => openProduct()}>Найти возможность <span><ArrowUpRight size={20} /></span></button>
              </article>
              <article className="closing-card">
                <div className="closing-card-header">
                  <img className="closing-photo" src={sitePath('/images/campus/hse-1.jpg')} alt="" loading="lazy" />
                  <span className="closing-card-badge">Пример маршрута</span>
                </div>
                <h3>Собери свой маршрут</h3>
                <ol className="closing-steps">
                  <li className="closing-step-item">
                    <span className="closing-step-num">1</span>
                    <div className="closing-step-body">
                      <strong>Целевые университеты</strong> — выбор факультетов и программ в твоём персональном списке
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">2</span>
                    <div className="closing-step-body">
                      <strong>Личный календарь сезона</strong> — расписание отборочных туров, дедлайнов и финалов
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">3</span>
                    <div className="closing-step-body">
                      <strong>Единый трекер заявок</strong> — контроль регистрации, отправки работ и публикации списков
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">4</span>
                    <div className="closing-step-body">
                      <strong>Портфолио достижений</strong> — надёжное хранение сканов грамот, дипломов и подтверждений
                    </div>
                  </li>
                  <li className="closing-step-item">
                    <span className="closing-step-num">5</span>
                    <div className="closing-step-body">
                      <strong>Финальный комплект</strong> — готовая доказательная база для зачисления в вуз мечты
                    </div>
                  </li>
                </ol>
                <button className="closing-cta" onClick={() => openProduct()}>Построить маршрут <span><ArrowUpRight size={20} /></span></button>
              </article>
            </div>
            <p className="closing-demo-note">Твой путь начинается здесь. Открой своё пространство поступления.</p>
          </div>
        </section>
      </main>

      <footer className="site-footer page-width"><a className="wordmark" href="#" aria-label="Поступишь, в начало"><BrandLogo /></a><span>Твой следующий шаг.</span><a href="#idea">Наверх <ArrowUpRight size={15} /></a></footer>
    </div>
  )
}
