import { useState } from 'react'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { sitePath } from '@/lib/site-path'
import '@/styles/preparation.css'
import { interestScore } from './interest-match'

const tutors = [
  { id: 'economics', name: 'Анна Соколова', subject: 'Экономика', detail: 'Разбирает спрос и предложение, рыночные равновесия и задачи на стратегию. На занятиях учит объяснять ход решения через график.', offer: 'Разбор задачи на равновесие и план подготовки', mark: 'Q ↗ P', tone: '#80551e', x: '0%', y: '50%' },
  { id: 'physics', name: 'Михаил Орлов', subject: 'Физика', detail: 'Помогает строить физическую модель до подстановки формул. Темы: механика, электрические цепи и оценка погрешностей.', offer: 'Вводный разбор задач по механике', mark: 'F = ma', tone: '#275986', x: '50%', y: '50%' },
  { id: 'math', name: 'Елена Власова', subject: 'Математика', detail: 'Учит замечать закономерности и писать доказательства. В программе — комбинаторика, теория чисел и геометрия.', offer: 'Диагностика по трём типам задач', mark: 'x² + y²', tone: '#506234', x: '100%', y: '50%' },
  { id: 'coding', name: 'Илья Морозов', subject: 'Информатика', detail: 'Разбирает графы, динамическое программирование и оценку сложности. На практикуме решение проходит серию тестов.', offer: 'Практикум по поиску пути в графе', mark: '{ a[i] }', tone: '#3f507c', x: '0%', y: '0%' },
  { id: 'biology', name: 'Софья Белова', subject: 'Биология', detail: 'Связывает ботанику, генетику и экологию через реальные задачи. Помогает читать схемы, таблицы и результаты экспериментов.', offer: 'Разбор схемы наследования признаков', mark: 'leaf', tone: '#366149', x: '50%', y: '0%' },
  { id: 'chemistry', name: 'Артём Лебедев', subject: 'Химия', detail: 'Учит выводить уравнения реакций и проверять расчёты. Разбирает растворы, качественные реакции и цепочки превращений.', offer: 'Задача на смеси с пошаговым разбором', mark: 'H₂ + O₂', tone: '#8a4637', x: '100%', y: '0%' },
  { id: 'history', name: 'Мария Волкова', subject: 'История', detail: 'Тренирует работу с картами, источниками и хронологией. Помогает связывать события и обосновывать выводы цитатами.', offer: 'Разбор исторического источника', mark: 'XVIII → XIX', tone: '#7b5825', x: '0%', y: '100%' },
  { id: 'literature', name: 'Даниил Крылов', subject: 'Литература', detail: 'Помогает увидеть композицию, голос рассказчика и детали текста. На занятиях ученики собирают аргументы для самостоятельного анализа.', offer: 'Разбор короткого рассказа', mark: '« Аа »', tone: '#793e55', x: '50%', y: '100%' },
  { id: 'robotics', name: 'Вера Котова', subject: 'Робототехника', detail: 'Ведёт от схемы до прототипа. Разбирает датчики, управление движением и способы проверить, почему модель ведёт себя неожиданно.', offer: 'Проектирование робота с датчиком линии', mark: '○─◇─○', tone: '#365e64', x: '100%', y: '100%' },
]

const demoPrices: Record<string, number> = {
  economics: 1600, physics: 1700, math: 1800, coding: 1900, biology: 1500,
  chemistry: 1600, history: 1400, literature: 1400, robotics: 1800,
}
const priceFormat = new Intl.NumberFormat('ru-RU')

const coverTitles: Record<string, string> = {
  economics: 'Рынки и стратегии',
  physics: 'Физика в задачах',
  math: 'Логика доказательств',
  coding: 'Алгоритмы и графы',
  biology: 'Живые системы',
  chemistry: 'Цепочки реакций',
  history: 'Как читать эпоху',
  literature: 'Внутри текста',
  robotics: 'От схемы к роботу',
}

const coverDetails: Record<string, string[]> = {
  economics: ['ΔQ', '↗', 'P × Q', 'D(p)', '−ΔP', '∂U'],
  physics: ['λ', '½mv²', '∿', 'Δt', 'Ω', 'p = mv'],
  math: ['x² + y²', '∑', '√2', 'a ≠ b', 'π', 'x → ∞'],
  coding: ['[0, 1]', '→', 'O(n)', '</>', 'i++', '1010'],
  biology: ['☘', 'Aa × aa', '❧', '↟', 'CO₂', '✳'],
  chemistry: ['pH', 'O₂', '⬡', '⇌', 'Na⁺', 'ΔH'],
  history: ['XVIII', '✦', '⟵', 'XIX', '⌖', '— • —'],
  literature: ['« … »', '¶', '—', 'Аа', '✎', '⁂'],
  robotics: ['PWM', '⚙', '⊕', '⌁', '5 V', '○─◇'],
}

export default function Preparation({ interests, onEditInterests }: { interests: string[]; onEditInterests: () => void }) {
  const [selected, setSelected] = useState<string | null>(null)
  const ranked = tutors.map(tutor => ({ tutor, score: interestScore([tutor.subject], interests) }))
    .sort((a, b) => b.score - a.score)
  const featured = ranked.filter(entry => entry.score > 0).slice(0, 3).map(entry => entry.tutor)

  function card(tutor: typeof tutors[number], recommended = false) {
    const id = (recommended ? 'featured-' : 'prep-') + tutor.id
    const original = tutors.indexOf(tutor) < 3
    return <article className={'prep-card' + (recommended ? ' prep-featured' : '')} key={id} style={{ '--subject-ink': tutor.tone } as React.CSSProperties}>
      <div className={`prep-frame prep-cover-${tutor.id}`}>
        <div className="prep-cover-details" aria-hidden="true">{coverDetails[tutor.id].map(symbol => <span key={symbol}>{symbol}</span>)}</div>
        <span className="prep-cover-copy"><small>{tutor.subject}</small><strong>{coverTitles[tutor.id]}</strong></span>
        <div className="prep-photo" aria-hidden="true" style={{ backgroundImage: `url("${sitePath('images/preparation/' + (original ? 'teachers.jpg' : 'teachers-extended.jpg'))}")`, backgroundSize: original ? '300% auto' : '300% 200%', backgroundPosition: tutor.x + ' ' + tutor.y }} />
        <span className="prep-frame-mark" aria-hidden="true">{tutor.mark === 'leaf' ? <svg width="44" height="23" viewBox="0 0 44 23" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 21C18 18 22 9 36 3M16 16C9 15 8 8 9 5C17 6 20 10 16 16ZM22 12C25 3 34 2 41 3C38 10 31 15 22 12Z"/></svg> : tutor.mark}</span>
      </div>
      <div className="prep-body">
        <span>{tutor.subject} · {recommended ? 'Специально для тебя' : 'Олимпиадная подготовка'}</span>
        <h3>{tutor.name}</h3>
        <p className="prep-price"><strong>{priceFormat.format(demoPrices[tutor.id])} ₽</strong> <small>за занятие · демо</small></p>
        <p>{tutor.detail}</p>
        <button onClick={() => setSelected(selected === id ? null : id)} aria-expanded={selected === id} aria-controls={id + '-offer'}>
          {selected === id ? 'Свернуть' : 'Смотреть предложение'} <ArrowUpRight size={16} aria-hidden="true" />
        </button>
        <div id={id + '-offer'} hidden={selected !== id}><strong>{tutor.offer}</strong><p>Пример занятия. Запись пока недоступна.</p></div>
      </div>
    </article>
  }

  return <section className="prep-page" aria-labelledby="prep-title">
    <header className="prep-special">
      <span><Sparkles size={17} aria-hidden="true" /> Подготовка</span>
      <h1 id="prep-title">Твои специальные предложения</h1>
      <p>{interests.length ? interests.join(' · ') : 'Подборка по твоим интересам'}</p>
      <button className="prep-interests" onClick={onEditInterests}>Настроить интересы</button>
    </header>
    {featured.length ? <div className="prep-grid">{featured.map(tutor => card(tutor, true))}</div> :
      <p>{interests.length ? 'В демокаталоге пока нет преподавателей по твоим интересам.' : 'Выбери интересы в профиле, чтобы получить подборку.'}</p>}
    <div className="prep-heading"><h2>Все преподаватели</h2><span>{tutors.length} демо-профилей</span></div>
    <div className="prep-grid">{ranked.map(({ tutor }) => card(tutor))}</div>
  </section>
}
