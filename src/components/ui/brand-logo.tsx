import { cn } from '@/lib/utils'

/** Original cap emblem paired with the same Unbounded face as the hero. */
export function BrandLogo({ className = '' }: { className?: string }) {
  return <svg className={cn('brand-logo', className)} viewBox="0 0 1600 270" role="img" aria-label="Поступишь" focusable="false">
    <title>Поступишь</title>
    <svg x="0" y="0" width="390" height="270" viewBox="100 310 400 270" aria-hidden="true">
      <image href="/brand/postupish-original.png" x="0" y="0" width="1774" height="887" />
    </svg>
    <text x="420" y="190" className="brand-logo-text" textLength="1150" lengthAdjust="spacing">поступишь</text>
  </svg>
}
