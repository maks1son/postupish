/**
 * Поступишь: Парсер личного кабинета Политехнической олимпиады (СПбПУ)
 * Домен: olymp.spbstu.ru
 */

(function () {
  const OPPORTUNITY_ID = 'polytech'
  const PORTAL_NAME = 'Политехническая олимпиада (СПбПУ)'
  const SEASON = '2026/2027'

  function detectPolytechCabinet() {
    const text = document.body ? document.body.innerText || '' : ''
    const isPoly = /политехническ|spbstu\.ru|olymp\.spbstu/i.test(document.location.href + ' ' + text)
    if (!isPoly) return null

    const isLoggedIn =
      /личный\s+кабинет|мои\s+олимпиады|выйти|профиль\s+участника/i.test(text) ||
      document.querySelector('a[href*="logout"], .user-info')

    if (!isLoggedIn) return null

    let code = null
    const match = text.match(/(?:номер\s+участника|id\s*участника)[:\s#№]*([0-9A-ZА-Я-]{3,15})/i)
    if (match) code = `СПбПУ-${match[1].trim()}`

    let phase = 'account-created'
    let detailText = 'Личный кабинет СПбПУ активен'

    if (/диплом\s+(?:I|II|III|1|2|3)|победител[ья]|приз[её]р|итоги\s+олимпиады/i.test(text)) {
      phase = 'results'
      detailText = 'Опубликованы официальные результаты СПбПУ'
    } else if (/допущен[ы]?\s+к\s+заключительному\s+этапу/i.test(text)) {
      phase = 'admitted'
      detailText = 'Допуск к заключительному этапу подтверждён'
    } else if (/отборочный\s+тур\s+заверш[её]н|тест\s+сдан/i.test(text)) {
      phase = 'round-submitted'
      detailText = 'Отборочный этап выполнен'
    } else if (/зарегистрирован|допуск\s+к\s+отборочному/i.test(text)) {
      phase = 'waiting-round'
      detailText = code ? `Регистрация подтверждена (${code})` : 'Регистрация подтверждена'
    } else if (/заявка\s+подана/i.test(text)) {
      phase = 'submitted'
      detailText = 'Заявка подана'
    }

    const uniqueId = code || `polytech-${Date.now().toString(36)}`
    return {
      opportunityId: OPPORTUNITY_ID,
      messageId: `cabinet-polytech-${uniqueId}`,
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
      const data = detectPolytechCabinet()
      if (data) {
        chrome.runtime.sendMessage({ type: 'CABINET_DATA_DETECTED', payload: data })
      }
    } catch (err) {
      console.debug('[Postupish Polytech Parser]', err)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run)
  } else {
    run()
  }
})()
