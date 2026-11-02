import { Atom, CircleDollarSign, Flag, Lightbulb, Trophy } from 'lucide-react'

/** Category strip adapts the reference's brand row without inventing partners. */
export default function BrandSlider() {
  const categories = [
    { label: 'олимпиады', icon: Trophy, color: 'category-blue' },
    { label: 'гранты', icon: CircleDollarSign, color: 'category-orange' },
    { label: 'конкурсы', icon: Lightbulb, color: 'category-teal' },
    { label: 'смены', icon: Flag, color: 'category-sky' },
    { label: 'проекты', icon: Atom, color: 'category-rose' },
  ]
  return <div className="category-section page-width">
    <div className="category-caption"><span />Каждому интересу — свои возможности<span /></div>
    <div className="category-list">{categories.map(({ label, icon: Icon, color }) => <div className={color} key={label}><Icon size={31} strokeWidth={2.1} /><span>{label}</span></div>)}</div>
  </div>
}
