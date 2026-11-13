/**
 * Поступишь: Парсер портала олимпиад МГУ («Ломоносов»)
 * Домен: olymp.msu.ru
 */

(function () {
  const OPPORTUNITY_ID = 'lomonosov'
  const PORTAL_NAME = 'Олимпиада «Ломоносов» (МГУ)'
  const SEASON = '2026/2027'

  function detectLomonosovCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isLom = /ломоносов|olymp\.msu\.ru/i.test(document.location.href + ' ' + text)
    if (!isLom) return null

    const isLoggedIn =
      /личный\s+кабинет|мои\s+заявки|мои\s+олимпиады|выйти|подать\s+заявление/i.test(text) ||
      document.querySelector('a[href*="logout"], .user-block, .profile-nav')

    if (!isLoggedIn) return null

    let code = null
    const match = text.match(/(?:заявка\s*№|id\s*участника|номер\s*заявления)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `ЛОМ-${match[1].trim()}`

    let phase = 'account-created'
    let detailText = 'Личный кабинет на портале МГУ активен'

    if (/победител[ья]|приз[её]р|диплом\s+(?:I|II|III|1|2|3)|результаты\s+олимпиады/i.test(text)) {
      phase = 'results'
      detailText = 'Опубликованы результаты олимпиады «Ломоносов»'
    } else if (/допущен[ы]?\s+к\s+заключительному|пропуск\s+на\s+заключительный/i.test(text)) {
      phase = 'admitted'
      detailText = 'Допуск к заключительному этапу подтверждён'
    } else if (/работа\s+загружена|решение\s+отправлено|ответы\s+приняты|на\s+проверке/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Работа отборочного этапа загружена и принята'
    } else if (/заявление\s+принято|зарегистрирован\s+на\s+олимпиаду|статус:\s*допущен\s+к\s+отбору/i.test(text)) {
      phase = 'waiting-round'
      detailText = code ? `Регистрация подтверждена (${code})` : 'Регистрация на олимпиаду «Ломоносов» подтверждена'
    } else if (/заявка\s+подана|заявление\s+отправлено/i.test(text)) {
      phase = 'submitted'
      detailText = 'Заявление на участие подано'
    }

    const uniqueId = code || `lom-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-lomonosov-${uniqueId}`,
      receivedAt: new Date().toISOString(),
      phase,
      season: SEASON,
      source: `extension-${OPPORTUNITY_ID}`,
      portalName: PORTAL_NAME,
      cabinetUrl: window.location.href,
      participantCode: code || undefined,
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
      const data = detectLomonosovCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data }, (res) => {
          if (res && res.success) {
            injectNotification(data.details)
          }
        })
      }
    } catch (err) {
      console.debug('[Postupish Lomonosov Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
