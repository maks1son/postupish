import { sitePath } from '@/lib/site-path'
import { cn } from '@/lib/utils'

/** The app asset keeps the original pixels inside the viewBox plus a 24 px sampling margin. */
export function BrandLogo({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  return <svg className={cn('brand-logo', className)} viewBox="100 310 1595 270" role="img" aria-label="Поступишь" focusable="false">
    <title>Поступишь</title>
    <image href={sitePath(compact ? '/images/orbit/mark.webp' : '/brand/postupish-original.png')} x="0" y="0" width="1774" height="887" />
  </svg>
}
