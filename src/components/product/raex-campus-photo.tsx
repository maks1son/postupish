import { useEffect, useState } from 'react'

const articleAliases: Partial<Record<number, string>> = {
  3: 'Московский физико-технический институт',
  5: 'Национальный исследовательский ядерный университет «МИФИ»',
  7: 'МГИМО',
  8: 'Российская академия народного хозяйства и государственной службы',
  15: 'Университет ИТМО',
}

type CampusPhoto = { thumbnail: { source: string }; pageimage: string }

export default function RaexCampusPhoto({ rank, name }: { rank: number; name: string }) {
  const [requested, setRequested] = useState(false)
  const [photo, setPhoto] = useState<CampusPhoto>()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!requested) return
    const controller = new AbortController()
    const title = articleAliases[rank] ?? name.replace(/ \(национальный исследовательский университет\)$/i, '')
    const params = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*',
      titles: title, redirects: '1', prop: 'pageimages|pageprops',
      pithumbsize: '640', pilicense: 'free',
    })
    fetch(`https://ru.wikipedia.org/w/api.php?${params}`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Campus photo unavailable')
        return response.json()
      })
      .then(data => {
        const page = data.query?.pages?.[0]
        const source = page?.thumbnail?.source
        if (typeof source === 'string' &&
          /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(source) &&
          typeof page.pageimage === 'string' &&
          /\.(jpe?g|webp|avif)$/i.test(page.pageimage) &&
          !('disambiguation' in (page.pageprops ?? {}))) {
          setPhoto(page)
        }
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [rank, name, requested])

  if (!requested) return <button type="button" className="ex-link" onClick={() => setRequested(true)}>Найти фото в Википедии</button>
  if (loading) return <p className="raex-photo-status" role="status">Ищем фото вуза…</p>
  if (!photo) return <p className="raex-photo-status">Фото вуза пока недоступно.</p>
  return <div className="ex-supplement ex-wiki">
    <img src={photo.thumbnail.source} alt={name} decoding="async" referrerPolicy="no-referrer" onError={() => setPhoto(undefined)} />
    <a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo.pageimage)}`} target="_blank" rel="noreferrer">Фото, автор и лицензия ↗</a>
  </div>
}
