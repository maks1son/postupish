import { ArrowUpRight, Check, FileText, Folder, GraduationCap, Plus } from 'lucide-react'
import type { DemoPanel } from './product-demo'

/** Small editorial views of the product, deliberately using readable native UI. */
export function FeaturePreview({ type }: { type: DemoPanel }) {
  return <div className={`feature-preview preview-${type}`} aria-hidden="true">
    {type === 'opportunities' && <div className="preview-window">
      <div className="preview-window-heading"><span>Твой фокус</span><span className="preview-tiny-dot" /></div>
      <div className="preview-subjects"><span className="is-active">Математика</span><span>IT</span><span>Наука</span></div>
      <div className="preview-match"><span className="preview-match-icon"><GraduationCap size={24} strokeWidth={1.25} /></span><div><strong>Найти свою олимпиаду</strong><span>Начало большого маршрута</span></div><ArrowUpRight size={16} /></div>
    </div>}
    {type === 'calendar' && <div className="preview-window">
      <div className="preview-window-heading"><span>Твоя неделя</span><span className="preview-muted">Личный план</span></div>
      <div className="preview-week">{['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((day, i) => <div key={day} className={i === 2 ? 'is-active' : ''}><span>{day}</span><i /></div>)}</div>
      <div className="preview-event"><i /><div><strong>Подготовить заявку</strong><span>Оставь время на важное</span></div><Check size={15} /></div>
    </div>}
    {type === 'portfolio' && <div className="preview-window preview-achievement">
      <div className="preview-window-heading"><span>Мои достижения</span><Plus size={14} /></div>
      <div className="preview-achievement-main"><span className="preview-monogram">Аа</span><div><strong>Мой первый проект</strong><span>Идея → исследование → результат</span></div></div>
      <div className="preview-proof"><FileText size={13} /><span>Диплом, работа или сертификат</span><Check size={13} /></div>
    </div>}
    {type === 'applications' && <div className="preview-board">
      {[{ title: 'Выбрать', text: 'Моя олимпиада', tag: 'Цель определена', checked: true }, { title: 'Подготовить', text: 'Мои документы', tag: 'Следующий шаг', checked: false }, { title: 'Отправить', text: 'Моя заявка', tag: 'Всё по плану', checked: false }].map((step, i) => <div className="preview-board-column" key={step.title}><div className="preview-board-label"><span>0{i + 1}</span>{step.title}</div><div className="preview-board-task"><Folder size={20} strokeWidth={1.25} /><strong>{step.text}</strong><span className={step.checked ? 'preview-tag is-done' : 'preview-tag'}>{step.checked && <Check size={10} />}{step.tag}</span></div></div>)}
    </div>}
    {type === 'documents' && <div className="preview-window preview-document">
      <div className="preview-window-heading"><span>Мотивационное письмо</span><span className="preview-muted">Черновик</span></div>
      <div className="preview-document-text">Хочу учиться тому,<br />что меня <em>вдохновляет.</em><span className="preview-caret" /></div>
      <div className="preview-writing-lines"><i /><i /><i /></div>
    </div>}
  </div>
}
