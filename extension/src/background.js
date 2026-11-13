/**
 * Поступишь: Трекер олимпиад
 * Background Service Worker (Manifest V3)
 * Хранит проверенные данные олимпиад, валидирует схемы доказательств,
 * обновляет бейдж расширения и передаёт данные веб-приложению «Поступишь».
 */

export const TRACKING_SEASON = '2026/2027'

export const VALID_PHASES = [
  'account-created',
  'submitted',
  'waiting-round',
  'round-submitted',
  'admitted',
  'results',
]

const PHASE_WEIGHT = {
  'account-created': 1,
  'submitted': 2,
  'waiting-round': 3,
  'round-submitted': 4,
  'admitted': 5,
  'results': 6,
}

export function isValidEvidence(item) {
  if (!item || typeof item !== 'object') return false
  if (typeof item.opportunityId !== 'string' || !item.opportunityId) return false
  if (typeof item.messageId !== 'string' || !item.messageId) return false
  if (!VALID_PHASES.includes(item.phase)) return false
  if (item.season !== TRACKING_SEASON) return false
  if (typeof item.receivedAt !== 'string') return false
  const t = Date.parse(item.receivedAt)
  if (!Number.isFinite(t)) return false
  const start = Date.parse('2026-08-01T00:00:00Z')
  const end = Date.parse('2027-08-01T00:00:00Z')
  if (t < start || t > end) return false
  return true
}

export async function getStoredEvidence() {
  const data = await chrome.storage.local.get(['postupish_verified_evidence'])
  const list = Array.isArray(data.postupish_verified_evidence) ? data.postupish_verified_evidence : []
  return list.filter(isValidEvidence)
}

export async function saveEvidence(newEvidence) {
  const existing = await getStoredEvidence()
  const map = new Map()

  for (const item of existing) {
    map.set(item.opportunityId, item)
  }

  // Обновляем только если новый этап равен или выше существующего (не деградируем результат)
  for (const item of Array.isArray(newEvidence) ? newEvidence : [newEvidence]) {
    if (!isValidEvidence(item)) continue
    const prev = map.get(item.opportunityId)
    if (!prev) {
      map.set(item.opportunityId, item)
    } else {
      const prevWeight = PHASE_WEIGHT[prev.phase] || 0
      const newWeight = PHASE_WEIGHT[item.phase] || 0
      if (newWeight >= prevWeight) {
        map.set(item.opportunityId, {
          ...prev,
          ...item,
          // сохраняем первичный шифр/ID, если в новом обновлении его нет
          participantCode: item.participantCode || prev.participantCode,
        })
      }
    }
  }

  const updated = Array.from(map.values())
  await chrome.storage.local.set({
    postupish_verified_evidence: updated,
    postupish_last_sync: new Date().toISOString(),
  })

  await updateBadge(updated.length)
  return updated
}

export async function updateBadge(count) {
  try {
    if (count > 0) {
      await chrome.action.setBadgeText({ text: String(count) })
      await chrome.action.setBadgeBackgroundColor({ color: '#ff5b4f' })
    } else {
      await chrome.action.setBadgeText({ text: '' })
    }
  } catch (err) {
    console.debug('[Postupish Tracker] Badge update error:', err)
  }
}

// Демо-набор для мгновенного аудита и демонстрации без живых логинов
export function createDemoEvidenceSet() {
  const now = new Date().toISOString()
  return [
    {
      opportunityId: 'hse',
      messageId: 'cabinet-hse-vp-2026-90412',
      receivedAt: now,
      phase: 'waiting-round',
      season: TRACKING_SEASON,
      source: 'extension-hse',
      portalName: 'Высшая проба (ВШЭ)',
      cabinetUrl: 'https://olymp.hse.ru/mmo/cabinet',
      participantCode: 'ВП-2026-90412',
      details: 'Регистрация подтверждена: Математика, Информатика. Статус: допущен к отборочному туру',
    },
    {
      opportunityId: 'spbu',
      messageId: 'cabinet-spbu-2026-3184',
      receivedAt: now,
      phase: 'submitted',
      season: TRACKING_SEASON,
      source: 'extension-spbu',
      portalName: 'Олимпиада СПбГУ',
      cabinetUrl: 'https://cabinet.spbu.ru/olympiad/',
      participantCode: 'СПбГУ-3184',
      details: 'Заявка подана. Документы участника проверены оргкомитетом',
    },
    {
      opportunityId: 'lomonosov',
      messageId: 'cabinet-msu-lom-7719',
      receivedAt: now,
      phase: 'round-submitted',
      season: TRACKING_SEASON,
      source: 'extension-lomonosov',
      portalName: 'Олимпиада «Ломоносов» (МГУ)',
      cabinetUrl: 'https://olymp.msu.ru/profile/applications',
      participantCode: 'ЛОМ-МГУ-7719',
      details: 'Работа 1-го тура отправлена на проверку. Ждём результатов',
    },
    {
      opportunityId: 'nto',
      messageId: 'cabinet-talent-nto-5501',
      receivedAt: now,
      phase: 'waiting-round',
      season: TRACKING_SEASON,
      source: 'extension-nto',
      portalName: 'НТО / Платформа «Талант»',
      cabinetUrl: 'https://talent.kruzhok.org/competitions/nto-2026',
      participantCode: 'НТО-5501-ИИ',
      details: 'Профиль: Искусственный интеллект. Команда сформирована, отборочный этап активен',
    },
  ]
}

chrome.runtime.onInstalled.addListener(async () => {
  const items = await getStoredEvidence()
  await updateBadge(items.length)
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false

  if (message.type === 'CABINET_DATA_DETECTED') {
    saveEvidence(message.payload)
      .then(updated => sendResponse({ success: true, count: updated.length }))
      .catch(err => sendResponse({ success: false, error: String(err) }))
    return true
  }

  if (message.type === 'GET_ALL_EVIDENCE') {
    getStoredEvidence()
      .then(items => {
        chrome.storage.local.get(['postupish_last_sync']).then(meta => {
          sendResponse({
            success: true,
            items,
            lastSync: meta.postupish_last_sync || null,
          })
        })
      })
      .catch(err => sendResponse({ success: false, error: String(err) }))
    return true
  }

  if (message.type === 'ENABLE_DEMO_DATA') {
    const demo = createDemoEvidenceSet()
    saveEvidence(demo)
      .then(updated => sendResponse({ success: true, count: updated.length }))
      .catch(err => sendResponse({ success: false, error: String(err) }))
    return true
  }

  if (message.type === 'CLEAR_EVIDENCE') {
    chrome.storage.local.set({ postupish_verified_evidence: [] }).then(async () => {
      await updateBadge(0)
      sendResponse({ success: true })
    })
    return true
  }

  return false
})
