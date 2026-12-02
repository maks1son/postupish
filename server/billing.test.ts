import assert from 'node:assert/strict'
import test from 'node:test'
import {
  POSTUPISH_PLUS_MONTHLY_PLAN,
  type YooKassaNotification
} from './billing-types.ts'
import { YooKassaBillingService } from './yookassa-service.ts'

test('billing service reports blocker and demo state when credentials are unset', () => {
  const service = new YooKassaBillingService({ shopId: undefined, secretKey: undefined })
  const status = service.getStatus()

  assert.equal(status.configured, false)
  assert.equal(status.provider, 'yookassa')
  assert.match(status.blocker ?? '', /отсутствуют shopId и secretKey/i)
  assert.equal(status.plan.priceRub, 497)
  assert.equal(status.plan.recurring, false)
  assert.equal(status.plan.isPreliminaryHypothesis, true)
})

test('cannot create payment when unconfigured without faking success', async () => {
  const service = new YooKassaBillingService({ shopId: undefined, secretKey: undefined })
  const result = await service.createPayment('user_123', 'https://example.com/app')

  assert.equal(result.status, 'blocked')
  assert.equal(result.paymentId, undefined)
  assert.match(result.blocker ?? '', /приём платежей не подключён/i)
})

test('buildPaymentPayload constructs valid YooKassa v3 payload for one-off 30-day period', () => {
  const service = new YooKassaBillingService({ shopId: 'shop_1', secretKey: 'sec_1' })
  const { idempotenceKey, payload } = service.buildPaymentPayload('user_456', 'https://shchmirv.gitverse.site/postupish/app/')

  assert.ok(idempotenceKey && idempotenceKey.length > 10)
  assert.equal(payload.amount.value, '497.00')
  assert.equal(payload.amount.currency, 'RUB')
  assert.equal(payload.capture, true)
  assert.equal(payload.confirmation.type, 'redirect')
  assert.equal(payload.confirmation.return_url, 'https://shchmirv.gitverse.site/postupish/app/')
  assert.equal(payload.metadata?.userId, 'user_456')
  assert.equal(payload.metadata?.accessDays, '30')
  assert.equal(payload.metadata?.hypothesisPrice, 'true')
})

test('client return query parameters and browser claims are strictly rejected as payment proof', () => {
  const service = new YooKassaBillingService()
  const claim = service.rejectClientPaymentClaim({ status: 'success', paid: 'true', paymentId: '2d9fa...' })

  assert.equal(claim.valid, false)
  assert.match(claim.reason, /не принимаются как подтверждение оплаты/i)
})

test('webhook handler rejects forged or incomplete notifications', async () => {
  const service = new YooKassaBillingService()

  const badEventNotification: YooKassaNotification = {
    type: 'notification',
    event: 'payment.canceled',
    object: {
      id: 'pay_cancel_1',
      status: 'canceled',
      paid: false,
      amount: { value: '497.00', currency: 'RUB' },
      created_at: new Date().toISOString()
    }
  }

  const result = await service.handleWebhook(badEventNotification)
  assert.equal(result.accessGranted, false)

  const badAmountNotification: YooKassaNotification = {
    type: 'notification',
    event: 'payment.succeeded',
    object: {
      id: 'pay_cheat_1',
      status: 'succeeded',
      paid: true,
      amount: { value: '1.00', currency: 'RUB' }, // Underpaid forged notification
      created_at: new Date().toISOString(),
      metadata: { userId: 'user_cheat' }
    }
  }

  const resultCheat = await service.handleWebhook(badAmountNotification)
  assert.equal(resultCheat.success, false)
  assert.equal(resultCheat.accessGranted, false)
  assert.match(resultCheat.message, /несовпадение суммы/i)
})

test('webhook handler grants exactly 30 days access on valid payment.succeeded', async () => {
  const service = new YooKassaBillingService()
  const userId = 'student_789'

  assert.equal(service.getUserAccess(userId).active, false)

  const validNotification: YooKassaNotification = {
    type: 'notification',
    event: 'payment.succeeded',
    object: {
      id: 'pay_valid_1',
      status: 'succeeded',
      paid: true,
      amount: { value: '497.00', currency: 'RUB' },
      created_at: new Date().toISOString(),
      metadata: {
        userId,
        planId: POSTUPISH_PLUS_MONTHLY_PLAN.id
      }
    }
  }

  const result = await service.handleWebhook(validNotification)
  assert.equal(result.success, true)
  assert.equal(result.accessGranted, true)

  const access = service.getUserAccess(userId)
  assert.equal(access.active, true)
  assert.equal(access.userId, userId)
  assert.equal(access.grantedByPaymentId, 'pay_valid_1')
  assert.ok(access.validUntil)

  const validUntilTime = new Date(access.validUntil).getTime()
  const expectedMin = Date.now() + 29 * 86400000
  const expectedMax = Date.now() + 31 * 86400000
  assert.ok(validUntilTime > expectedMin && validUntilTime < expectedMax)
})

test('plan strictly prohibits recurring auto-renewal in MVP', () => {
  assert.equal(POSTUPISH_PLUS_MONTHLY_PLAN.recurring, false)
  assert.equal(POSTUPISH_PLUS_MONTHLY_PLAN.periodDays, 30)
  assert.equal(POSTUPISH_PLUS_MONTHLY_PLAN.priceRub, 497)
})
