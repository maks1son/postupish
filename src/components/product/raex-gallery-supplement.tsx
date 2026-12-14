import { useState } from 'react'

const campusGallery: Partial<Record<number, { src: string; file: string }[]>> = {
  "2": [
    {
      "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3b/Main_building_of_the_Bauman_Moscow_State_Technical_University_01.jpg/960px-Main_building_of_the_Bauman_Moscow_State_Technical_University_01.jpg",
      "file": "Main_building_of_the_Bauman_Moscow_State_Technical_University_01.jpg"
    },
    {
      "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/BMSTU_Yauza.jpg/960px-BMSTU_Yauza.jpg",
      "file": "BMSTU_Yauza.jpg"
    }
  ],
  "3": [
    {
      "src": "https://upload.wikimedia.org/wikipedia/commons/1/1b/Mipt_phystech.jpg",
      "file": "Mipt_phystech.jpg"
    },
    {
      "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/E7348-MFTI-campus-view.jpg/960px-E7348-MFTI-campus-view.jpg",
      "file": "E7348-MFTI-campus-view.jpg"
    },
    {
      "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/94/E7350-MFTI-campus-view.jpg/960px-E7350-MFTI-campus-view.jpg",
      "file": "E7350-MFTI-campus-view.jpg"
    }
  ],
  "4": [
    {
      "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/0259Ca._Saint_Petersburg._Building_of_the_Twelve_Colleges.jpg/960px-0259Ca._Saint_Petersburg._Building_of_the_Twelve_Colleges.jpg",
      "file": "0259Ca._Saint_Petersburg._Building_of_the_Twelve_Colleges.jpg"
    }
  ]
}

function CampusImage({ src, file, name }: { src: string; file: string; name: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <p className="orbit-meta">Фото недоступно. <a href={'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file)} target="_blank" rel="noreferrer">Источник ↗</a></p>
  return <figure className="raex-campus-shot">
    <img src={src} alt={name} referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    <figcaption><a href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`}
      target="_blank" rel="noreferrer">Автор и лицензия ↗</a></figcaption>
  </figure>
}

export default function RaexGallerySupplement({ rank, name }: { rank: number; name: string }) {
  const [opened, setOpened] = useState(false)
  return <details className="ex-supplement" onToggle={event => setOpened(event.currentTarget.open)}>
    <summary>Фото кампуса на Wikimedia</summary>
    {opened && <div>{campusGallery[rank]?.map(photo => <CampusImage key={photo.file} {...photo} name={name} />)}</div>}
  </details>
}
