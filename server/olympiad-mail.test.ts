import test from 'node:test'
import assert from 'node:assert/strict'
import { recognizeOlympiadMail } from './olympiad-mail.ts'
import type { GmailMessage } from './hse-mail.ts'
function fixture(domain: string, text: string, subject: string, html=false): GmailMessage { return { id:'synthetic',internalDate:String(Date.parse('2020-10-25T12:00:00Z')),payload:{mimeType:html?'text/html':'text/plain',headers:[{name:'From',value:`noreply@${domain}`},{name:'Authentication-Results',value:`mx.google.com; dmarc=pass header.from=${domain}`},{name:'Subject',value:subject}],body:{data:Buffer.from(text).toString('base64url')}}} }
const parse = (message: GmailMessage) => recognizeOlympiadMail(message,'2020/2021')
test('SPbU account creation is not olympiad registration',()=>{const result=parse(fixture('spbu.ru','Вы зарегистрировались в личном кабинете участника Олимпиады школьников СПбГУ.','СПбГУ'));assert.equal(result?.phase,'account-created');assert.equal(result?.opportunityId,'spbu')})
test('SPbU activation instruction does not confirm signup',()=>assert.equal(parse(fixture('spbu.ru','Для подтверждения адреса перейдите по ссылке.','Олимпиада школьников СПбГУ')),null))
test('MSU application receipt recognized, not generic university news',()=>{const result=parse(fixture('olymp.msu.ru','Вы успешно подали заявку на участие в мероприятии Математика - 2020/2021. Вашей заявке присвоен уникальный номер №1234567. https://olymp.msu.ru/','Ломоносов'));assert.equal(result?.phase,'submitted');assert.equal(result?.opportunityId,'lomonosov')})
test('Lomonosov conference portal is not school olympiad',()=>assert.equal(parse(fixture('lomonosov-msu.ru','Вы успешно подали заявку на участие в мероприятии. Вашей заявке присвоен уникальный номер.','Ломоносов')),null))
test('NTO registration and Talent account are distinct',()=>{assert.equal(parse(fixture('ntcontest.ru','Вы успешно зарегистрированы на Национальную технологическую олимпиаду.','НТО'))?.opportunityId,'nto');assert.equal(parse(fixture('kruzhok.org','Ваш аккаунт на платформе Талант создан. Выберите НТО.','Добро пожаловать')),null)})
test('Polytechnic registration works in HTML-only letter',()=>assert.equal(parse(fixture('spbstu.ru','<p>Вы зарегистрированы на Политехническую олимпиаду.</p>','Политехническая олимпиада',true))?.phase,'waiting-round'))
test('explicit round submission and admission are personal facts',()=>{assert.equal(parse(fixture('spbu.ru','Ваша работа принята.','Олимпиада школьников СПбГУ'))?.phase,'round-submitted');assert.equal(parse(fixture('ntcontest.ru','Вы допущены к заключительному этапу.','НТО'))?.phase,'admitted')})
test('mass results announcement and upcoming date do not assert personal results',()=>{assert.equal(parse(fixture('spbu.ru','Результаты опубликованы, всем участникам удачи.','Олимпиада школьников СПбГУ')),null);assert.equal(parse(fixture('spbstu.ru','Вы успешно зарегистрируетесь, если заполните анкету.','Политехническая олимпиада')),null)})
test('negative, forged sender, failed DMARC and wrong season ignored',()=>{assert.equal(parse(fixture('spbu.ru','Ваша заявка отклонена.','Олимпиада школьников СПбГУ')),null);assert.equal(parse(fixture('spbu.ru.evil.example','Вы зарегистрированы на олимпиаду.','Олимпиада школьников СПбГУ')),null);const message=fixture('ntcontest.ru','Вы зарегистрированы на Национальную технологическую олимпиаду.','НТО');message.payload!.headers![1].value='mx.google.com; dmarc=fail header.from=ntcontest.ru';assert.equal(parse(message),null);assert.equal(parse(fixture('spbu.ru','Вы зарегистрированы на олимпиаду. Сезон 2019/2020.','Олимпиада школьников СПбГУ')),null)})
test('university signature and Talent NTO contest cannot masquerade as olympiad results',()=>{assert.equal(parse(fixture('msu.ru','Ваши результаты доступны. МГУ имени М. В. Ломоносова.','Результаты работы')),null);assert.equal(parse(fixture('kruzhok.org','Ваши результаты доступны.','Талант НТО')),null)})
test('conditional results and quoted earlier confirmations are not new facts',()=>{
  for (const text of ['Если ваши результаты доступны, скачайте их.', 'Когда ваши результаты будут опубликованы, мы сообщим.', '> Ваши результаты доступны.', '<blockquote>Ваши результаты доступны.</blockquote>Пока ждём.']) {
    assert.equal(parse(fixture('spbu.ru',text,'Олимпиада школьников СПбГУ', text.includes('<'))),null)
  }
})
test('a later academic year cannot update an earlier season even without a year in the letter',()=>{
  const message=fixture('spbu.ru','Вы зарегистрированы на олимпиаду.','Олимпиада школьников СПбГУ')
  message.internalDate=String(Date.parse('2021-08-01T00:00:00Z'))
  assert.equal(parse(message),null)
})
test('conditional work receipt is not a submitted work',()=>assert.equal(parse(fixture('spbu.ru','Если ваша работа принята, ожидайте результатов.','Олимпиада школьников СПбГУ')),null))
test('calendar timestamps in a letter are not mistaken for a previous academic season',()=>{
  assert.equal(parse(fixture('spbu.ru','Вы зарегистрировались в личном кабинете участника Олимпиады школьников СПбГУ. Дата: 2020-10-25.','СПбГУ'))?.phase,'account-created')
  assert.equal(parse(fixture('spbu.ru','Вы зарегистрированы на олимпиаду. Сезон 2019–20.','Олимпиада школьников СПбГУ')),null)
})
test('a help footer with if does not erase an unconditional account confirmation',()=>assert.equal(parse(fixture('spbu.ru','Вы зарегистрировались в личном кабинете участника Олимпиады школьников СПбГУ.\nЕсли вы не создавали кабинет, обратитесь в поддержку.','СПбГУ'))?.phase,'account-created'))
test('a conditional assertion split across lines still cannot become a fact',()=>assert.equal(parse(fixture('spbu.ru','Если\nваша работа принята, ждите результатов.','Олимпиада школьников СПбГУ')),null))

test('Innopolis identifies the exact profile and rejects ambiguous or generic mail', () => {
  const receipt = 'You are successfully registered for Innopolis Open.'
  const message = fixture('innopolis.ru', receipt, 'Innopolis Open — Mathematics')
  assert.equal(parse(message)?.opportunityId, 'innopolis-math')
  assert.equal(parse(message)?.phase, 'waiting-round')
  assert.equal(recognizeOlympiadMail(message, '2020/2021', 'innopolis-ai'), null)
  assert.equal(parse(fixture('innopolis.ru', receipt, 'Innopolis Open')), null)
  assert.equal(parse(fixture('innopolis.ru', receipt + '\nInnopolis Open Robotics', 'Innopolis Open Mathematics')), null)
  assert.equal(parse(fixture('innopolis.ru', 'Register for the upcoming round.', 'Innopolis Open Mathematics')), null)
})

test('Izumrud approval is an application receipt, while reminders and debut are ignored', () => {
  const approval = fixture('urfu-mailing.ru', 'Статус доступен в кабинете.', 'Заявка на участие олимпиады "Изумруд" одобрена')
  assert.equal(parse(approval)?.opportunityId, 'izumrud')
  assert.equal(parse(approval)?.phase, 'submitted')
  assert.equal(parse(fixture('urfu-mailing.ru', 'Выполните тест.', 'Олимпиада «Изумруд»')), null)
  assert.equal(parse(fixture('urfu-mailing.ru', 'Вы зарегистрированы на олимпиаду.', 'Олимпиада «Изумруд.Дебют»')), null)
  assert.equal(parse(fixture('fa.ru', 'Зарегистрируйтесь на подготовку.', 'Миссия выполнима')), null)
})
