import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useState } from 'react'

export type NavigationSection = { title: string; href: string; isActive?: boolean }

export default function Header({ navigationData, onDemo }: { navigationData: NavigationSection[]; onDemo: () => void }) {
  const [open, setOpen] = useState(false)
  return <header className="site-header page-width">
    <a className="wordmark" href="#" aria-label="Поступишь, в начало"><span className="brand-symbol">п</span>поступишь<span className="brand-star">✳</span></a>
    <span className="header-label">Твой путь в вуз мечты.</span>
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="menu-toggle" aria-label="Открыть меню"><Menu size={24} strokeWidth={1.5} /></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="menu-overlay" />
        <Dialog.Content className="menu-drawer">
          <div className="drawer-top"><a href="#" className="wordmark" onClick={() => setOpen(false)}>поступишь<span className="brand-star">✳</span></a><Dialog.Close className="menu-toggle" aria-label="Закрыть меню"><X size={22} /></Dialog.Close></div>
          <Dialog.Title className="sr-only">Меню сайта</Dialog.Title>
          <Dialog.Description className="sr-only">Навигация по лендингу «Поступишь»</Dialog.Description>
          <nav aria-label="Навигация по сайту">{navigationData.map((item, index) => <a key={item.href} href={item.href} onClick={() => setOpen(false)}><span>0{index + 1}</span>{item.title}<ArrowUpRight size={23} /></a>)}</nav>
          <button className="hero-cta" onClick={() => { setOpen(false); onDemo() }}>Посмотреть демо <span><ArrowUpRight size={21} /></span></button>
          <div className="drawer-footer"><p>Большие планы.<br />Твой собственный путь.</p><span>Веб-платформа / 9—11 класс</span></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </header>
}
