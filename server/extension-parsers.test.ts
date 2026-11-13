import test from 'node:test'
import assert from 'node:assert/strict'

// Вспомогательные функции парсинга логики кабинетов (тестирование алгоритмов content-скриптов)
function parseHseStatus(text: string) {
  const isHse = /высш(?:ая|ей|ую)\s+проб[аыуе]|olymp\.hse\.ru/i.test(text)
  if (!isHse) return null

  let regCode = null
  const codeMatch = text.match(/регистрационн(?:ый|ого)?\s*(?:номер|код)[^0-9a-zа-я]{0,10}([0-9A-ZА-Я-]{4,20})/i)
  if (codeMatch) regCode = codeMatch[1].trim()

  let phase = 'account-created'
  if (/диплом\s+(?:I|II|III|1|2|3)|победител[ья]|приз[её]р|итоги\s+олимпиады/i.test(text)) {
    phase = 'results'
  } else if (/допущен[ы]?\s+к\s+заключительн|приглашен(?:ие)?\s+на\s+заключительн/i.test(text)) {
    phase = 'admitted'
  } else if (/работа\s+отправлена|тестирование\s+завершено|ответы\s+сохранены/i.test(text)) {
    phase = 'round-submitted'
  } else if (/регистрация\s+(?:успешно\s+)?подтверждена|вы\s+зарегистрированы/i.test(text) || regCode) {
    phase = 'waiting-round'
  } else if (/заявка\s+(?:направлена|подана|принята)/i.test(text)) {
    phase = 'submitted'
  }

  return { phase, regCode }
}

function parseSpbuStatus(text: string) {
  const isSpbu = /спбгу|санкт-петербургск|cabinet\.spbu\.ru/i.test(text)
  if (!isSpbu) return null

  let phase = 'account-created'
  if (/диплом\s+(?:I|II|III|1|2|3)|победител[ья]|приз[её]р/i.test(text)) {
    phase = 'results'
  } else if (/допущен[ы]?\s+к\s+заключительному\s+этапу/i.test(text)) {
    phase = 'admitted'
  } else if (/заочный\s+тур\s+пройден|тест\s+отправлен/i.test(text)) {
    phase = 'round-submitted'
  } else if (/заявка\s+одобрена|участник\s+зарегистрирован/i.test(text)) {
    phase = 'waiting-round'
  } else if (/заявка\s+подана|заявление\s+направлено/i.test(text)) {
    phase = 'submitted'
  }

  return { phase }
}

function parseLomonosovStatus(text: string) {
  const isLom = /ломоносов|olymp\.msu\.ru/i.test(text)
  if (!isLom) return null

  let phase = 'account-created'
  if (/победител[ья]|приз[её]р|диплом\s+(?:I|II|III|1|2|3)/i.test(text)) {
    phase = 'results'
  } else if (/допущен[ы]?\s+к\s+заключительному/i.test(text)) {
    phase = 'admitted'
  } else if (/работа\s+загружена|решение\s+отправлено|ответы\s+приняты/i.test(text)) {
    phase = 'round-submitted'
  } else if (/заявление\s+принято|зарегистрирован\s+на\s+олимпиаду/i.test(text)) {
    phase = 'waiting-round'
  } else if (/заявка\s+подана|заявление\s+отправлено/i.test(text)) {
    phase = 'submitted'
  }

  return { phase }
}

test('HSE parser accurately recognizes registration and participant code', () => {
  const sample = 'Личный кабинет. Межрегиональная олимпиада «Высшая проба». Регистрационный номер: 94812. Регистрация подтверждена.'
  const parsed = parseHseStatus(sample)
  assert.ok(parsed)
  assert.equal(parsed?.phase, 'waiting-round')
  assert.equal(parsed?.regCode, '94812')
})

test('HSE parser identifies admission to final round and diplomas', () => {
  const finalSample = 'Высшая проба. Поздравляем, вы допущены к заключительному этапу по профилю Математика.'
  assert.equal(parseHseStatus(finalSample)?.phase, 'admitted')

  const diplomaSample = 'Высшая проба. Поздравляем! Диплом 2 степени по профилю Информатика.'
  assert.equal(parseHseStatus(diplomaSample)?.phase, 'results')
})

test('SPbU parser distinguishes account creation, submitted application and admission', () => {
  const accountOnly = 'Личный кабинет абитуриента СПбГУ. Анкета заполнена.'
  assert.equal(parseSpbuStatus(accountOnly)?.phase, 'account-created')

  const applicationSubmitted = 'Олимпиада СПбГУ. Ваше заявление направлено в оргкомитет.'
  assert.equal(parseSpbuStatus(applicationSubmitted)?.phase, 'submitted')

  const admitted = 'Олимпиада СПбГУ. Участник успешно преодолел порог и допущен к заключительному этапу.'
  assert.equal(parseSpbuStatus(admitted)?.phase, 'admitted')
})

test('Lomonosov MSU parser detects round submission and results', () => {
  const roundSubmitted = 'Олимпиада «Ломоносов». Ваша работа загружена и принята оргкомитетом.'
  assert.equal(parseLomonosovStatus(roundSubmitted)?.phase, 'round-submitted')

  const resultsPublished = 'Олимпиада «Ломоносов». Итоги: Победитель заключительного этапа.'
  assert.equal(parseLomonosovStatus(resultsPublished)?.phase, 'results')
})
