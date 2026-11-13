/**
 * Поступишь: Парсер Единой системы регистрации олимпиад (ЕСР)
 * Домен: reg.olimpiada.ru
 */

(function () {
  const PORTAL_NAME = 'Единая система регистрации (ЕСР)'
  const SEASON = '2026/2027'

  function detectEsrCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isEsr = /reg\.olimpiada\.ru|единая\s+система\s+регистрации/i.test(document.location.href + ' ' + text)
    if (!isEsr) return []

    const isLoggedIn =
      /мои\s+олимпиады|мои\s+анкеты|выйти|личный\s+кабинет/i.test(text) ||
      document.querySelector('a[href*="logout"], .user_name, .b-header-user')

    if (!isLoggedIn) return []

    const results = []
    let code = null
    const match = text.match(/(?:логин|код\s*участника|id)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `ЕСР-${match[1].trim()}`

    // ЕСР может содержать несколько активных олимпиад на странице "Мои олимпиады"
    // Проверяем ключевые блоки или строки
    const olympiadBlocks = document.querySelectorAll('.olymp-row, .olymp_item, .event-item, tr')
    if (olympiadBlocks.length > 0) {
      olympiadBlocks.forEach((row) => {
        const rowText = row.innerText || ''
        if (/московская\s+олимпиада\s+школьников|мош/i.test(rowText)) {
          results.push(makeEsrEvidence('mosh', 'Московская олимпиада школьников (МОШ)', rowText, code))
        } else if (/высший\s+пилотаж/i.test(rowText)) {
          results.push(makeEsrEvidence('hse-pilotazh', 'Конкурс «Высший пилотаж»', rowText, code))
        } else if (/всероссийская\s+олимпиада|всош/i.test(rowText)) {
          results.push(makeEsrEvidence('vsosh', 'Всероссийская олимпиада школьников', rowText, code))
        }
      })
    }

    // Если нет строчного разбиения, но есть общее упоминание в ЛК:
    if (results.length === 0) {
      if (/московская\s+олимпиада\s+школьников|мош/i.test(text)) {
        results.push(makeEsrEvidence('mosh', 'Московская олимпиада школьников (МОШ)', text, code))
      }
    }

    return results
  }

  function makeEsrEvidence(opportunityId, name, rowText, code) {
    let phase = 'waiting-round'
    let detailText = `Участие в ${name} подтверждено в ЕСР`

    if (/диплом|победитель|приз[её]р/i.test(rowText)) {
      phase = 'results'
      detailText = `Диплом / результаты ${name}`
    } else if (/приглаш[её]н\s+на\s+заключительный|допущен\s+к\s+финалу/i.test(rowText)) {
      phase = 'admitted'
      detailText = `Допуск к финалу ${name}`
    } else if (/работа\s+сдана|ответы\s+отправлены/i.test(rowText)) {
      phase = 'round-submitted'
      detailText = `Работа по ${name} отправлена`
    }

    const uniqueId = code ? `${code}-${opportunityId}` : `esr-${opportunityId}-${Date.now().toString(36)}`
    return {
      opportunityId,
      messageId: `cabinet-esr-${uniqueId}`,
      receivedAt: new Date().toISOString(),
      phase,
      season: SEASON,
      source: `extension-${opportunityId}`,
      portalName: PORTAL_NAME,
      cabinetUrl: window.location.href,
      participantCode: code || undefined,
      details: detailText,
    }
  }

  function injectNotification(count) {
    if (document.getElementById('postupish-tracker-badge')) return
    const badge = document.createElement('div')
    badge.id = 'postupish-tracker-badge'
    badge.style.cssText =
      'position:fixed;bottom:20px;right:20px;z-index:999999;background:#0f172a;color:#fff;' +
      'padding:10px 14px;border-radius:12px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.25);border:1px solid rgba(255,91,79,0.4);display:flex;align-items:center;gap:8px;'
    badge.innerHTML = `
      <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff5b4f;"></span>
      <span><strong>Поступишь:</strong> Синхронизировано из ЕСР (${count})</span>
      <button style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;margin-left:6px;" onclick="this.parentElement.remove()">✕</button>
    `
    document.body.appendChild(badge)
    setTimeout(() => {
      try { badge.remove() } catch (_) {}
    }, 6000)
  }

  function run() {
    try {
      const items = detectEsrCabinet()
      if (items.length > 0) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: items }, (res) => {
          if (res && res.success) {
            injectNotification(items.length)
          }
        })
      }
    } catch (err) {
      console.debug('[Postupish ESR Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
