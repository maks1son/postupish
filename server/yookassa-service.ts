import { randomUUID } from 'node:crypto'
import {
  POSTUPISH_PLUS_MONTHLY_PLAN,
  type BillingGatewayStatus,
  type BillingPlan,
  type StoredPaymentRecord,
  type UserSubscriptionAccess,
  type YooKassaNotification,
  type YooKassaPaymentRequest,
  type YooKassaPaymentResponse
} from './billing-types.ts'

export interface YooKassaConfig {
  shopId?: string
  secretKey?: string
  apiUrl?: string
}

export class YooKassaBillingService {
  private shopId?: string
  private secretKey?: string
  private apiUrl: string
  private payments = new Map<string, StoredPaymentRecord>()
  private accesses = new Map<string, UserSubscriptionAccess>()

  constructor(config: YooKassaConfig = {}) {
    this.shopId = config.shopId || process.env.YOOKASSA_SHOP_ID
    this.secretKey = config.secretKey || process.env.YOOKASSA_SECRET_KEY
    this.apiUrl = config.apiUrl || 'https://api.yookassa.ru/v3'
  }

  getStatus(): BillingGatewayStatus {
    const configured = Boolean(this.shopId && this.secretKey)
    return {
      configured,
      provider: 'yookassa',
      plan: POSTUPISH_PLUS_MONTHLY_PLAN,
      blocker: configured
        ? undefined
        : 'Платёжный шлюз ЮKassa не настроен: отсутствуют shopId и secretKey. Приём реальных платежей заблокирован.',
      message: configured
        ? 'Платёжный шлюз ЮKassa готов к работе (разовый платёж на 30 дней).'
        : 'Прототип работает в демонстрационном режиме без реальных списаний.'
    }
  }

  isConfigured(): boolean {
    return Boolean(this.shopId && this.secretKey)
  }

  buildPaymentPayload(userId: string, returnUrl: string, plan: BillingPlan = POSTUPISH_PLUS_MONTHLY_PLAN): {
    idempotenceKey: string
    payload: YooKassaPaymentRequest
  } {
    if (!userId || typeof userId !== 'string') {
      throw new Error('userId обязателен для создания платежа')
    }
    if (!returnUrl || !returnUrl.startsWith('http')) {
      throw new Error('returnUrl должен быть корректным URL')
    }

    const idempotenceKey = randomUUID()
    const payload: YooKassaPaymentRequest = {
      amount: {
        value: `${plan.priceRub}.00`,
        currency: 'RUB'
      },
      capture: true,
      confirmation: {
        type: 'redirect',
        return_url: returnUrl
      },
      description: plan.description,
      metadata: {
        userId,
        planId: plan.id,
        accessDays: String(plan.periodDays),
        hypothesisPrice: String(plan.isPreliminaryHypothesis)
      }
    }

    return { idempotenceKey, payload }
  }

  async createPayment(
    userId: string,
    returnUrl: string,
    plan: BillingPlan = POSTUPISH_PLUS_MONTHLY_PLAN
  ): Promise<{
    paymentId?: string
    confirmationUrl?: string
    status: 'pending' | 'blocked'
    blocker?: string
  }> {
    if (!this.isConfigured()) {
      return {
        status: 'blocked',
        blocker:
          'Приём платежей не подключён: отсутствуют shopId и secretKey ЮKassa. Имитация успешной оплаты запрещена правилами проекта.'
      }
    }

    const { idempotenceKey, payload } = this.buildPaymentPayload(userId, returnUrl, plan)
    const authHeader = 'Basic ' + Buffer.from(`${this.shopId}:${this.secretKey}`).toString('base64')

    const response = await fetch(`${this.apiUrl}/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotence-Key': idempotenceKey,
        Authorization: authHeader
      },
      body: JSON.stringify(payload)
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`Ошибка создания платежа в ЮKassa: ${response.status} ${errText}`)
    }

    const data = (await response.json()) as YooKassaPaymentResponse

    const record: StoredPaymentRecord = {
      id: data.id,
      userId,
      planId: plan.id,
      amountRub: plan.priceRub,
      currency: 'RUB',
      status: data.status,
      createdAt: data.created_at || new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      confirmationUrl: data.confirmation?.confirmation_url
    }
    this.payments.set(data.id, record)

    return {
      paymentId: data.id,
      confirmationUrl: data.confirmation?.confirmation_url,
      status: 'pending'
    }
  }

  /**
   * SECURITY RULE: Never trust browser return query params or hash fragments as proof of payment.
   * Client-side return URL is merely a redirect landing. The server must verify status directly.
   */
  rejectClientPaymentClaim(_clientParams: Record<string, string>): {
    valid: false
    reason: string
  } {
    return {
      valid: false,
      reason:
        'Параметры браузера и return_url не принимаются как подтверждение оплаты. Доступ выдаётся исключительно сервером на основании подтверждённого вебхука ЮKassa или прямого запроса к API провайдера.'
    }
  }

  async handleWebhook(
    notification: YooKassaNotification
  ): Promise<{
    success: boolean
    paymentId?: string
    accessGranted: boolean
    message: string
  }> {
    if (notification.type !== 'notification') {
      return {
        success: false,
        accessGranted: false,
        message: 'Некорректный тип уведомления'
      }
    }

    const payment = notification.object
    if (!payment || !payment.id) {
      return {
        success: false,
        accessGranted: false,
        message: 'Отсутствует объект платежа'
      }
    }

    if (notification.event !== 'payment.succeeded' || payment.status !== 'succeeded') {
      return {
        success: true,
        paymentId: payment.id,
        accessGranted: false,
        message: `Событие ${notification.event} со статусом ${payment.status} не активирует подписку`
      }
    }

    // Verify expected currency and amount
    if (payment.amount?.currency !== 'RUB' || payment.amount?.value !== `${POSTUPISH_PLUS_MONTHLY_PLAN.priceRub}.00`) {
      return {
        success: false,
        paymentId: payment.id,
        accessGranted: false,
        message: `Несовпадение суммы или валюты платежа: ${payment.amount?.value} ${payment.amount?.currency}`
      }
    }

    const userId = payment.metadata?.userId
    if (!userId) {
      return {
        success: false,
        paymentId: payment.id,
        accessGranted: false,
        message: 'В метаданных платежа отсутствует userId'
      }
    }

    // Idempotent grant: 30 days of access
    const existing = this.accesses.get(userId)
    const now = Date.now()
    const validUntilMs = existing && existing.validUntil && new Date(existing.validUntil).getTime() > now
      ? new Date(existing.validUntil).getTime() + POSTUPISH_PLUS_MONTHLY_PLAN.periodDays * 86400000
      : now + POSTUPISH_PLUS_MONTHLY_PLAN.periodDays * 86400000

    const validUntil = new Date(validUntilMs).toISOString()

    const access: UserSubscriptionAccess = {
      userId,
      active: true,
      planId: POSTUPISH_PLUS_MONTHLY_PLAN.id,
      validUntil,
      grantedAt: new Date().toISOString(),
      grantedByPaymentId: payment.id
    }
    this.accesses.set(userId, access)

    return {
      success: true,
      paymentId: payment.id,
      accessGranted: true,
      message: `Доступ «Поступишь+» успешно выдан до ${validUntil}`
    }
  }

  getUserAccess(userId: string): UserSubscriptionAccess {
    const access = this.accesses.get(userId)
    if (!access || !access.validUntil) {
      return {
        userId,
        active: false,
        planId: POSTUPISH_PLUS_MONTHLY_PLAN.id
      }
    }

    const isActive = new Date(access.validUntil).getTime() > Date.now()
    return {
      ...access,
      active: isActive
    }
  }
}
