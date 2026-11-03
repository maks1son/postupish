import { sitePath } from '@/lib/site-path'
import { cn } from '@/lib/utils'

/** Uses the supplied artwork unchanged; the viewBox trims only its whitespace. */
export function BrandLogo({ className = '' }: { className?: string }) {
  return <svg className={cn('brand-logo', className)} viewBox="100 310 1595 270" role="img" aria-label="Поступишь" focusable="false">
    <title>Поступишь</title>
    <image href={sitePath('/brand/postupish-original.png')} x="0" y="0" width="1774" height="887" />
  </svg>
}
