import test from 'node:test'
import assert from 'node:assert/strict'
import { recognizeHseMail, type GmailMessage } from './hse-mail.ts'
const fixture = (text: string): GmailMessage => ({ id: 'synthetic-example', internalDate: String(Date.parse('2020-09-05T12:00:00Z')), payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: 'Олимпиады <olymp@hse.ru>' }, { name: 'Authentication-Results', value: 'mx.google.com; dmarc=pass header.from=hse.ru' }, { name: 'Subject', value: 'Высшая проба' }], body: { data: Buffer.from(text).toString('base64url') } } })
const recognize = (message: GmailMessage) => recognizeHseMail(message, '2020/2021')
test('explicit successful registration with number is evidence', () => assert.equal(recognize(fixture('Вы успешно зарегистрированы. Регистрационный номер: 123456'))?.phase, 'waiting-round'))
test('account credentials alone are not registration', () => assert.equal(recognize(fixture('Ваш логин: example. Ваш пароль выслан отдельно. Завершите регистрацию.')), null))
test('reminder and generic results announcement are not personal evidence', () => { assert.equal(recognize(fixture('Успейте зарегистрироваться!')), null); assert.equal(recognize(fixture('Результаты олимпиады опубликованы.')), null) })
test('personal result availability recognized', () => assert.equal(recognize(fixture('Ваши результаты доступны в личном кабинете.'))?.phase, 'results'))
test('negative registration does not pass', () => assert.equal(recognize(fixture('Ваша регистрация не подтверждена. Регистрационный номер: 123456')), null))
test('untrusted sender and failed DMARC are ignored', () => { const message = fixture('Вы успешно зарегистрированы. Регистрационный номер: 123456'); message.payload!.headers![0].value = 'spoof@hse.ru.evil.example'; assert.equal(recognize(message), null); message.payload!.headers![0].value = 'olymp@hse.ru'; message.payload!.headers![1].value = 'mx.google.com; dmarc=fail header.from=hse.ru'; assert.equal(recognize(message), null) })
test('previous season ignored', () => { const message = fixture('Вы успешно зарегистрированы. Регистрационный номер: 123456'); message.internalDate = String(Date.parse('2019-09-05T12:00:00Z')); assert.equal(recognize(message), null) })
test('multipart plain text recognized, html-only remains unknown', () => { const message = fixture('Вы успешно зарегистрированы. Регистрационный номер: 123456'); message.payload = { mimeType: 'multipart/alternative', headers: message.payload!.headers, parts: [{ ...message.payload!, headers: undefined }] }; assert.equal(recognize(message)?.phase, 'waiting-round'); message.payload.parts![0]!.mimeType = 'text/html'; assert.equal(recognize(message), null) })
test('direct HSE olympiad registration confirmation does not need an inline number', () => assert.equal(recognize(fixture('Вы зарегистрированы на Всероссийскую олимпиаду школьников «Высшая проба».'))?.phase, 'waiting-round'))
test('conditional invitation and account signup are not direct olympiad registration', () => { assert.equal(recognize(fixture('Если вы зарегистрированы на Всероссийскую олимпиаду школьников «Высшая проба», проверьте кабинет.')), null); assert.equal(recognize(fixture('Вы зарегистрированы в личном кабинете. Выберите олимпиаду.')), null) })
test('conditional results and quoted confirmations are rejected', () => {
  for (const text of ['Когда ваши результаты будут опубликованы, мы сообщим.', 'Если ваши результаты доступны, скачайте их.', '> Вы успешно зарегистрированы. Регистрационный номер: 123456']) assert.equal(recognize(fixture(text)), null)
})
test('HSE rejects another season named in a current letter',()=>assert.equal(recognize(fixture('Вы успешно зарегистрированы. Регистрационный номер: 123456. Сезон 2019/2020.')),null))
test('wrapped conditional HSE registration is not a fact, but a separate help footer does not negate one',()=>{
  assert.equal(recognize(fixture('Если\nВы зарегистрированы на Всероссийскую олимпиаду школьников «Высшая проба».\nОжидайте следующего тура.')),null)
  assert.equal(recognize(fixture('Вы зарегистрированы на Всероссийскую олимпиаду школьников «Высшая проба».\nЕсли вы не зарегистрированы, обратитесь в поддержку.'))?.phase,'waiting-round')
})
