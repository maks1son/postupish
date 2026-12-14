import { useEffect, useRef, useState } from 'react'
import { sitePath } from '@/lib/site-path'
import { artFor } from './art'

export const worldPoster = (subject: string) => sitePath(`images/season/${subject}.webp`)

export function WorldPoster({ subject, className }: { subject: string; className?: string }) {
  const [unavailable, setUnavailable] = useState(false)
  const [, , , glyph] = artFor(subject)
  return <div className={className} aria-hidden="true">
    {!unavailable ? <img src={worldPoster(subject)} alt="" loading="lazy" decoding="async" onError={() => setUnavailable(true)} /> : <span className="season-art-glyph">{glyph}</span>}
  </div>
}

export default function WorldView({ subject, paused }: { subject: string; paused: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const pause = useRef(paused)
  const [painted, setPainted] = useState(false)
  useEffect(() => { pause.current = paused }, [paused])
  useEffect(() => {
    let stop: (() => void) | undefined
    let cancelled = false
    const node = host.current
    if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      if (!entries[0]?.isIntersecting) return
      observer.disconnect()
      import('./world-renderer').then(module => {
        if (cancelled) return
        stop = module.mountWorld(node, subject, () => pause.current, () => setPainted(true), () => setPainted(false))
      }).catch(() => { if (!cancelled) setPainted(false) })
    }, { rootMargin: '120px' })
    observer.observe(node)
    return () => { cancelled = true; observer.disconnect(); stop?.() }
  }, [subject])
  return <div className="season-world" aria-hidden="true">
    <WorldPoster key={subject} subject={subject} className={painted ? 'season-world-poster is-painted' : 'season-world-poster'} />
    <div ref={host} className={painted ? 'season-world-render is-painted' : 'season-world-render'} />
  </div>
}
