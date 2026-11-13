/**
 * Поступишь: Трекер олимпиад
 * Content Script: Bridge для веб-приложения «Поступишь»
 * Обеспечивает безопасный мост между расширением и сайтом Поступишь.
 */

(function () {
  const EXTENSION_VERSION = '1.0.0'
  const EXTENSION_NAME = 'Поступишь: Трекер олимпиад'

  // Оповещаем веб-страницу о наличии расширения
  function announcePresence() {
    window.postMessage(
      {
        type: 'POSTUPISH_EXT_AVAILABLE',
        version: EXTENSION_VERSION,
        name: EXTENSION_NAME,
      },
      '*'
    )
    try {
      document.dispatchEvent(
        new CustomEvent('postupish:extension-ready', {
          detail: { version: EXTENSION_VERSION, name: EXTENSION_NAME },
        })
      )
    } catch (_) {}
  }

  // Запрашиваем актуальные данные из service worker и передаем странице
  function syncWithPage() {
    chrome.runtime.sendMessage({ type: 'GET_ALL_EVIDENCE' }, (response) => {
      if (chrome.runtime.lastError) {
        console.debug('[Postupish Bridge] Runtime error:', chrome.runtime.lastError.message)
        return
      }
      if (response && response.success) {
        window.postMessage(
          {
            type: 'POSTUPISH_SYNC_RESPONSE',
            success: true,
            evidence: response.items || [],
            lastSync: response.lastSync,
            version: EXTENSION_VERSION,
          },
          '*'
        )
      }
    })
  }

  window.addEventListener('message', (event) => {
    // Принимаем только сообщения от нашего же окна
    if (event.source !== window || !event.data || typeof event.data !== 'object') return

    if (event.data.type === 'POSTUPISH_PING') {
      announcePresence()
      return
    }

    if (event.data.type === 'POSTUPISH_SYNC_REQUEST') {
      syncWithPage()
      return
    }

    if (event.data.type === 'POSTUPISH_DEMO_TRIGGER') {
      chrome.runtime.sendMessage({ type: 'ENABLE_DEMO_DATA' }, () => {
        syncWithPage()
      })
      return
    }
  })

  // Первичное оповещение сразу и повтор через 300мс для надежной инициализации React
  announcePresence()
  setTimeout(announcePresence, 300)
  setTimeout(syncWithPage, 600)
})()
