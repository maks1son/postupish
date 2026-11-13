/**
 * Поступишь: Парсер личного кабинета олимпиады «Изумруд» (УрФУ)
 * Домен: dovuz.urfu.ru
 */

(function () {
  const OPPORTUNITY_ID = 'izumrud'
  const PORTAL_NAME = 'Олимпиада «Изумруд» (УрФУ)'
  const SEASON = '2026/2027'

  function detectIzumrudCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isIzumrud = /изумруд|urfu\.ru|dovuz\.urfu/i.test(document.location.href + ' ' + text)
    if (!isIzumrud) return null

    const isLoggedIn =
      /личный\s+кабинет|мои\s+олимпиады|выйти|профиль/i.test(text) ||
      document.querySelector('a[href*="logout"], .user-profile')

    if (!isLoggedIn) return null

    let code = null
    const match = text.match(/(?:номер\s+участника|id\s*участника)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `ИЗУМРУД-${match[1].trim()}`

    let phase = 'account-created'
    let detailText = 'Личный кабинет УрФУ активен'

    if (/победител[ья]|приз[её]р|диплом\s+(?:I|II|III|1|2|3)|результаты\s+олимпиады/i.test(text)) {
      phase = 'results'
      detailText = 'Опубликованы официальные результаты «Изумруд»'
    } else if (/допущен[ы]?\s+к\s+заключительному/i.test(text)) {
      phase = 'admitted'
      detailText = 'Допуск к заключительному этапу подтверждён'
    } else if (/ответы\s+отправлены|отборочный\s+тур\s+пройден/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Отборочный тур олимпиады сдан'
    } else if (/зарегистрирован|заявка\s+одобрена/i.test(text)) {
      phase = 'waiting-round'
      detailText = code ? `Регистрация подтверждена (${code})` : 'Регистрация подтверждена'
    } else if (/заявка\s+подана/i.test(text)) {
      phase = 'submitted'
      detailText = 'Заявка подана'
    }

    const uniqueId = code || `izumrud-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-izumrud-${uniqueId}`,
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
      const data = detectIzumrudCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data })
      }
    } catch (err) {
      console.debug('[Postupish Izumrud Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
