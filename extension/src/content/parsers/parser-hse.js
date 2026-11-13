/**
 * Поступишь: Парсер личного кабинета НИУ ВШЭ («Высшая проба»)
 * Домены: olymp.hse.ru, my.hse.ru
 */

(function () {
  const OPPORTUNITY_ID = 'hse'
  const PORTAL_NAME = 'Высшая проба (ВШЭ)'
  const SEASON = '2026/2027'

  function detectHseCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const html = document.body ? document.body.innerHTML || '' : ''

    // Проверяем, относится ли страница к «Высшей пробе»
    const isHseOlymp = /высш(?:ая|ей|ую)\s+проб[аыуе]|olymp\.hse\.ru/i.test(document.location.href + ' ' + text)
    if (!isHseOlymp) return null

    // Проверяем авторизацию (наличие личного кабинета / профиля участника)
    const isLoggedIn =
      /личный\s+кабинет|профиль\s+участника|мои\s+олимпиады|мои\s+заявки|выйти|регистрационн/i.test(text) ||
      document.querySelector('.user-profile, .user-name, #logout-btn, a[href*="logout"]')

    if (!isLoggedIn) return null

    // Извлечение регистрационного номера / ID участника
    let regCode = null
    const codeMatch = text.match(/регистрационн(?:ый|ого)?\s*(?:номер|код)[^0-9a-zа-я]{0,10}([0-9A-ZА-Я-]{4,20})/i)
    if (codeMatch) {
      regCode = codeMatch[1].trim()
    } else {
      const idMatch = text.match(/ID(?:\s*участника)?[:\s#№]+([0-9]{4,12})/i)
      if (idMatch) regCode = `ВП-${idMatch[1].trim()}`
    }

    // Определение этапа (phase)
    let phase = 'account-created'
    let detailText = 'Личный кабинет ВШЭ активен'

    if (/диплом\s+(?:I|II|III|1|2|3)\s+степени|победител[ья]|приз[её]р|итоги\s+олимпиады|итоговые\s+баллы/i.test(text)) {
      phase = 'results'
      detailText = 'Опубликованы результаты / статус диплома'
    } else if (/допущен[ы]?\s+к\s+заключительн|приглашен(?:ие)?\s+на\s+заключительн/i.test(text)) {
      phase = 'admitted'
      detailText = 'Подтверждён допуск к заключительному этапу'
    } else if (/работа\s+отправлена|тестирование\s+завершено|ответы\s+сохранены|отборочный\s+тур\s+выполнен/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Работа отборочного тура отправлена'
    } else if (/регистрация\s+(?:успешно\s+)?подтверждена|вы\s+зарегистрированы|статус:\s*зарегистрирован/i.test(text) || regCode) {
      phase = 'waiting-round'
      detailText = regCode ? `Регистрация подтверждена (№ ${regCode})` : 'Регистрация на олимпиаду подтверждена'
    } else if (/заявка\s+(?:направлена|подана|принята)/i.test(text)) {
      phase = 'submitted'
      detailText = 'Заявка на олимпиаду подана'
    }

    const uniqueId = regCode || `hse-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-hse-${uniqueId}`,
      receivedAt: new Date().toISOString(),
      phase,
      season: SEASON,
      source: `extension-${OPPORTUNITY_ID}`,
      portalName: PORTAL_NAME,
      cabinetUrl: window.location.href,
      participantCode: regCode || undefined,
      details: detailText,
    }
  }

  function injectNotification(details) {
    if (document.getElementById('postupish-tracker-badge')) return
    const badge = document.createElement('div')
    badge.id = 'postupish-tracker-badge'
    badge.style.cssText =
      'position:fixed;bottom:20px;right:20px;z-index:999999;background:#0f172a;color:#fff;' +
      'padding:10px 14px;border-radius:12px;font-family:system-ui,-apple-system,sans-serif;font-size:13px;' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.25);border:1px solid rgba(255,91,79,0.4);display:flex;align-items:center;gap:8px;'
    badge.innerHTML = `
      <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff5b4f;"></span>
      <span><strong>Поступишь:</strong> ${details}</span>
      <button style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:14px;margin-left:6px;" onclick="this.parentElement.remove()">✕</button>
    `
    document.body.appendChild(badge)
    setTimeout(() => {
      try { badge.remove() } catch (_) {}
    }, 6000)
  }

  function run() {
    try {
      const data = detectHseCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data }, (res) => {
          if (res && res.success) {
            injectNotification(data.details)
          }
        })
      }
    } catch (err) {
      console.debug('[Postupish HSE Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
