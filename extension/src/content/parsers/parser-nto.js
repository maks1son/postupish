/**
 * Поступишь: Парсер Национальной технологической олимпиады (НТО) / Платформа «Талант»
 * Домены: talent.kruzhok.org, ntcontest.ru
 */

(function () {
  const OPPORTUNITY_ID = 'nto'
  const PORTAL_NAME = 'Национальная технологическая олимпиада (НТО)'
  const SEASON = '2026/2027'

  function detectNtoCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isNto = /национальн(?:ая|ой|ую)\s+технологическ|нто|talent\.kruzhok\.org|ntcontest\.ru/i.test(
      document.location.href + ' ' + text
    )
    if (!isNto) return null

    const isLoggedIn =
      /личный\s+кабинет|мой\s+профиль|мои\s+соревнования|мои\s+команды|выйти/i.test(text) ||
      document.querySelector('a[href*="logout"], .user-avatar, .user-menu')

    if (!isLoggedIn) return null

    let code = null
    const match = text.match(/(?:id\s*участника|id\s*таланта|id|номер\s*команды)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `НТО-${match[1].trim()}`

    let phase = 'account-created'
    let detailText = 'Аккаунт на платформе «Талант» активен'

    if (/победител[ья]|приз[её]р|финалист\s+нто|диплом\s+финала/i.test(text)) {
      phase = 'results'
      detailText = 'Официальные результаты заключительного этапа НТО'
    } else if (/вышел\s+в\s+финал|приглаш[её]н\s+в\s+финал|допущен\s+к\s+заключительному/i.test(text)) {
      phase = 'admitted'
      detailText = 'Выход в заключительный этап НТО подтверждён'
    } else if (/решение\s+отправлено|тест\s+сдан|этап\s+заверш[её]н|баллы\s+первого\s+этапа/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Задания отборочного этапа НТО отправлены'
    } else if (/участник\s+профиля|команда\s+сформирована|вы\s+зарегистрированы\s+на\s+профиль/i.test(text)) {
      phase = 'waiting-round'
      detailText = code ? `Участие в НТО подтверждено (${code})` : 'Регистрация на профиль НТО подтверждена'
    } else if (/заявка\s+на\s+профиль\s+подана|выбор\s+сферы\s+сохран[её]н/i.test(text)) {
      phase = 'submitted'
      detailText = 'Выбран профиль НТО'
    }

    const uniqueId = code || `nto-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-nto-${uniqueId}`,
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
      const data = detectNtoCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data }, (res) => {
          if (res && res.success) {
            injectNotification(data.details)
          }
        })
      }
    } catch (err) {
      console.debug('[Postupish NTO Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
