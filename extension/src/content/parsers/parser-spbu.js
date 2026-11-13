/**
 * Поступишь: Парсер личного кабинета СПбГУ (Олимпиада школьников СПбГУ)
 * Домены: cabinet.spbu.ru, olympic.spbu.ru, sch-olymp.spbu.ru
 */

(function () {
  const OPPORTUNITY_ID = 'spbu'
  const PORTAL_NAME = 'Олимпиада СПбГУ'
  const SEASON = '2026/2027'

  function detectSpbuCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isSpbu = /спбгу|санкт-петербургск|olympic\.spbu\.ru|cabinet\.spbu\.ru/i.test(document.location.href + ' ' + text)
    if (!isSpbu) return null

    const isLoggedIn =
      /личный\s+кабинет|мои\s+заявления|поданные\s+заявки|выйти|анкета\s+участника/i.test(text) ||
      document.querySelector('a[href*="logout"], .user-info, .account-summary')

    if (!isLoggedIn) return null

    let code = null
    const match = text.match(/(?:номер\s+анкеты|анкета\s*№|id\s*участника)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `СПбГУ-${match[1].trim()}`

    let phase = 'account-created'
    let detailText = 'Личный кабинет СПбГУ зарегистрирован'

    if (/диплом\s+(?:I|II|III|1|2|3)|победител[ья]|приз[её]р|итоги\s+олимпиады/i.test(text)) {
      phase = 'results'
      detailText = 'Опубликованы официальные результаты СПбГУ'
    } else if (/допущен[ы]?\s+к\s+заключительному\s+этапу|проходной\s+балл\s+преодол[её]н/i.test(text)) {
      phase = 'admitted'
      detailText = 'Допуск к заключительному этапу подтверждён'
    } else if (/заочный\s+тур\s+пройден|тест\s+отправлен|ответы\s+на\s+проверке/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Отборочный этап выполнен и отправлен'
    } else if (/заявка\s+одобрена|участник\s+зарегистрирован|допуск\s+к\s+отборочному/i.test(text)) {
      phase = 'waiting-round'
      detailText = code ? `Регистрация подтверждена (${code})` : 'Регистрация на Олимпиаду СПбГУ подтверждена'
    } else if (/заявка\s+подана|заявление\s+направлено|документы\s+на\s+проверке/i.test(text)) {
      phase = 'submitted'
      detailText = 'Заявка на олимпиаду принята к рассмотрению'
    }

    const uniqueId = code || `spbu-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-spbu-${uniqueId}`,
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
      const data = detectSpbuCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data }, (res) => {
          if (res && res.success) {
            injectNotification(data.details)
          }
        })
      }
    } catch (err) {
      console.debug('[Postupish SPbU Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
