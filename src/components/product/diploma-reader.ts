import { readDiplomaFields, type DiplomaFields } from './diploma-fields'

const maxPages = 8
const maxPixels = 5_000_000

export async function inspectDiploma(file: File, progress: (message: string) => void, signal: AbortSignal) {
  let worker: Awaited<ReturnType<typeof import('tesseract.js').createWorker>> | undefined
  const pages: string[] = []
  const fallbackFields: DiplomaFields[] = []
  const visualText: string[] = []
  let totalPages = 1
  const terminate = () => { void worker?.terminate() }
  signal.addEventListener('abort', terminate, { once: true })
  async function recognize(image: HTMLCanvasElement) {
    signal.throwIfAborted()
    if (!worker) {
      progress('Загружаем распознавание текста…')
      const [{ createWorker }, { default: workerPath }, { default: corePath }] = await Promise.all([
        import('tesseract.js'),
        import('tesseract.js/dist/worker.min.js?url'),
        import('tesseract.js-core/tesseract-core-lstm.wasm.js?url'),
      ])
      signal.throwIfAborted()
      worker = await createWorker('rus', 1, {
        workerPath,
        corePath,
        langPath: new URL(import.meta.env.BASE_URL + 'ocr/', location.origin).href,
        workerBlobURL: false,
        logger: message => {
          if (!signal.aborted && message.status === 'recognizing text') progress(`Распознаём страницу ${pages.length + 1} · ${Math.round(message.progress * 100)}%`)
        },
        errorHandler: () => { /* The caller displays a recoverable message. */ },
      })
      signal.throwIfAborted()
    }
    const first = (await worker.recognize(image)).data.text
    const fields = readDiplomaFields(first)
    if (fields.kind && fields.title && fields.result && fields.year) return first

    const context = image.getContext('2d')
    if (!context) return first
    signal.throwIfAborted()
    progress('Усиливаем контраст и проверяем текст ещё раз…')
    const pixels = context.getImageData(0, 0, image.width, image.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const luminance = .2126 * pixels.data[i] + .7152 * pixels.data[i + 1] + .0722 * pixels.data[i + 2]
      const gray = (luminance - 128) * 1.45 + 142
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = gray
    }
    context.putImageData(pixels, 0, 0)
    const second = (await worker.recognize(image)).data.text
    fallbackFields.push(readDiplomaFields(second))
    return first.trim() ? first : second
  }

  try {
    if (/\.pdf$/i.test(file.name)) {
      const [pdf, { default: pdfWorker }] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ])
      pdf.GlobalWorkerOptions.workerSrc = pdfWorker
      const loading = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableXfa: false })
      try {
        const document = await loading.promise
        totalPages = document.numPages
        for (let number = 1; number <= Math.min(totalPages, maxPages); number++) {
          signal.throwIfAborted()
          progress(`Читаем страницу ${number} из ${Math.min(totalPages, maxPages)}…`)
          const page = await document.getPage(number)
          const content = await page.getTextContent()
          const text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim()
          const embedded = readDiplomaFields(text)
          if (embedded.kind && embedded.title && embedded.year && embedded.result) {
            pages.push(text)
          } else {
            const base = page.getViewport({ scale: 1 })
            const viewport = page.getViewport({ scale: Math.min(2.5, Math.sqrt(maxPixels / (base.width * base.height))) })
            const canvas = window.document.createElement('canvas')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            try {
              await page.render({ canvas, viewport }).promise
              const rendered = await recognize(canvas)
              if (text && rendered.trim()) {
                fallbackFields.push(readDiplomaFields(rendered))
                visualText.push(rendered)
              }
              pages.push(text || rendered)
            } finally {
              canvas.width = canvas.height = 0
            }
          }
          page.cleanup()
        }
      } finally {
        await loading.destroy()
      }
    } else {
      const bitmap = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      try {
        const scale = Math.min(1, Math.sqrt(maxPixels / (bitmap.width * bitmap.height)))
        canvas.width = Math.max(1, Math.round(bitmap.width * scale))
        canvas.height = Math.max(1, Math.round(bitmap.height * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas unavailable')
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        pages.push(await recognize(canvas))
      } finally {
        bitmap.close()
        canvas.width = canvas.height = 0
      }
    }
    signal.throwIfAborted()
    const text = pages.join('\n\n').trim()
    const fields = readDiplomaFields(text)
    for (const key of Object.keys(fields) as (keyof DiplomaFields)[]) {
      if (fields[key]) continue
      const alternatives = [...new Set(fallbackFields.map(result => result[key]).filter(Boolean))]
      if (alternatives.length === 1) fields[key] = alternatives[0]
    }
    const seasons = [...new Set(fallbackFields.map(result => result.year).filter(year => year.includes('/')))]
    if (seasons.length === 1 && seasons[0].split('/').includes(fields.year)) fields.year = seasons[0]
    return { fields, text: [text, ...visualText].filter(Boolean).join('\n\n'), limited: totalPages > maxPages }
  } finally {
    signal.removeEventListener('abort', terminate)
    await worker?.terminate()
  }
}
