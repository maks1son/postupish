/**
 * Поступишь: Трекер олимпиад
 * Скрипт всплывающего окна (Popup)
 */

const PHASE_LABELS = {
  'account-created': 'Кабинет создан',
  'submitted': 'Заявка подана',
  'waiting-round': 'Регистрация подтверждена',
  'round-submitted': 'Работа отправлена',
  'admitted': 'Допуск к финалу',
  'results': 'Результаты',
}

function formatDate(isoStr) {
  if (!isoStr) return 'недавно'
  try {
    const d = new Date(isoStr)
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  } catch (_) {
    return 'недавно'
  }
}

async function loadData() {
  chrome.runtime.sendMessage({ type: 'GET_ALL_EVIDENCE' }, (response) => {
    if (chrome.runtime.lastError) {
      console.warn('[Popup] Error:', chrome.runtime.lastError)
      return
    }

    const items = (response && response.items) || []
    const lastSync = response && response.lastSync

    renderList(items)
    updateMeta(items.length, lastSync)
  })
}

function updateMeta(count, lastSync) {
  const countEl = document.getElementById('tracked-count')
  const syncEl = document.getElementById('last-sync-time')
  if (countEl) countEl.textContent = String(count)
  if (syncEl) {
    syncEl.textContent = lastSync ? formatDate(lastSync) : 'ещё не выполнялась'
  }
}

function renderList(items) {
  const listEl = document.getElementById('evidence-list')
  const emptyEl = document.getElementById('empty-state')
  if (!listEl || !emptyEl) return

  listEl.innerHTML = ''

  if (items.length === 0) {
    emptyEl.style.display = 'flex'
    listEl.style.display = 'none'
    return
  }

  emptyEl.style.display = 'none'
  listEl.style.display = 'flex'

  for (const item of items) {
    const card = document.createElement('article')
    card.className = 'evidence-card'

    const isAdmittedOrResults = item.phase === 'admitted' || item.phase === 'results'
    const badgeClass = isAdmittedOrResults ? 'card-badge is-admitted' : 'card-badge'
    const label = PHASE_LABELS[item.phase] || item.phase

    card.innerHTML = `
      <div class="card-top">
        <h3 class="card-title">${escapeHtml(item.portalName || item.opportunityId)}</h3>
        <span class="${badgeClass}">${escapeHtml(label)}</span>
      </div>
      <p class="card-details">${escapeHtml(item.details || '')}</p>
      <div class="card-footer-meta">
        <span>${item.participantCode ? 'Шифр: ' + escapeHtml(item.participantCode) : 'Подтверждено в ЛК'}</span>
        ${item.cabinetUrl ? `<a href="${escapeHtml(item.cabinetUrl)}" target="_blank" class="card-link">Личный кабинет ↗</a>` : ''}
      </div>
    `
    listEl.appendChild(card)
  }
}

function escapeHtml(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function setupListeners() {
  const refreshBtn = document.getElementById('refresh-btn')
  if (refreshBtn) refreshBtn.addEventListener('click', loadData)

  const loadDemoBtn = document.getElementById('load-demo-btn')
  if (loadDemoBtn) {
    loadDemoBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'ENABLE_DEMO_DATA' }, () => {
        loadData()
      })
    })
  }

  const triggerDemoBtn = document.getElementById('trigger-demo-btn')
  if (triggerDemoBtn) {
    triggerDemoBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'ENABLE_DEMO_DATA' }, () => {
        loadData()
      })
    })
  }

  const clearBtn = document.getElementById('clear-btn')
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'CLEAR_EVIDENCE' }, () => {
        loadData()
      })
    })
  }

  const openAppBtn = document.getElementById('open-postupish-btn')
  if (openAppBtn) {
    openAppBtn.addEventListener('click', () => {
      // Ищем существующую вкладку
      chrome.tabs.query({ url: ['*://*.gitverse.site/postupish/*', 'http://localhost/*'] }, (tabs) => {
        if (tabs && tabs.length > 0) {
          chrome.tabs.update(tabs[0].id, { active: true })
          if (tabs[0].windowId) chrome.windows.update(tabs[0].windowId, { focused: true })
        } else {
          chrome.tabs.create({ url: 'https://shchmirv.gitverse.site/postupish/app/' })
        }
      })
    })
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setupListeners()
  loadData()
})
