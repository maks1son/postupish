import Header from './hero-01-utils/header'
import HeroSection from './hero-01-utils/hero'
import BrandSlider from './hero-01-utils/brand-slider'

/** Visual reconstruction from the supplied screenshots, with product-specific copy. */
export default function AgencyHeroSection({ onDemo }: { onDemo: () => void }) {
  return <div className="hero-shell">
    <Header onDemo={onDemo} navigationData={[
      { title: 'Главная', href: '#', isActive: true },
      { title: 'Твой университет', href: '#your-university' },
      { title: 'Идея', href: '#idea' },
      { title: 'Возможности', href: '#possibilities' },
      { title: 'Как работает', href: '#how-it-works' },
      { title: 'Вопросы', href: '#faq' },
    ]} />
    <HeroSection onDemo={onDemo} />
    <BrandSlider />
  </div>
}
