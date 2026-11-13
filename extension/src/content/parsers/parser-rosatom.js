/**
 * Поступишь: Парсер личного кабинета олимпиады «Росатом» (НИЯУ МИФИ)
 * Домены: org.mephi.ru, olymp.mephi.ru
 */

(function () {
  const OPPORTUNITY_ID = 'rosatom'
  const PORTAL_NAME = 'Олимпиада «Росатом» (МИФИ)'
  const SEASON = '2026/2027'

  function detectRosatomCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isRosatom = /росатом|mephi\.ru|org\.mephi/i.test(document.location.href + ' ' + text)
    if (!isRosatom) return null

    const isLoggedIn =
      /личный\s+кабинет|мои\s+олимпиады|выйти|регистрационная\s+карточка/i.test(text) ||
      document.querySelector('a[href*="logout"], .user-info')

    if (!isLoggedIn) return null

    let code = null
    const match = text.match(/(?:номер\s+участника|id\s*участника|регистрационный\s*номер)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `МИФИ-${match[1].trim()}`

    let phase = 'account-created'
    let detailText = 'Личный кабинет МИФИ активен'

    if (/победител[ья]|приз[её]р|диплом\s+(?:I|II|III|1|2|3)|результаты\s+олимпиады/i.test(text)) {
      phase = 'results'
      detailText = 'Официальные результаты олимпиады «Росатом»'
    } else if (/допущен[ы]?\s+к\s+заключительному/i.test(text)) {
      phase = 'admitted'
      detailText = 'Допуск к заключительному этапу подтверждён'
    } else if (/ответы\s+отправлены|отборочный\s+тур\s+пройден/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Отборочный тур сдан'
    } else if (/зарегистрирован|допущен\s+к\s+участию/i.test(text)) {
      phase = 'waiting-round'
      detailText = code ? `Регистрация подтверждена (${code})` : 'Регистрация подтверждена'
    } else if (/заявка\s+подана/i.test(text)) {
      phase = 'submitted'
      detailText = 'Заявка подана'
    }

    const uniqueId = code || `rosatom-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-rosatom-${uniqueId}`,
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

  function run() {
    try {
      const data = detectRosatomCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data })
      }
    } catch (err) {
      console.debug('[Postupish Rosatom Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
