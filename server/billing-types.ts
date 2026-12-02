/**
 * Payment and Subscription Architecture Types for Postupish+
 * Target Provider: YooKassa (ЮKassa API v3)
 */

export interface YooKassaAmount {
  value: string // e.g. "497.00"
  currency: 'RUB'
}

export interface YooKassaConfirmation {
  type: 'redirect'
  return_url: string
  confirmation_url?: string
}

export type YooKassaPaymentStatus =
  | 'pending'
  | 'waiting_for_capture'
  | 'succeeded'
  | 'canceled'

export interface YooKassaPaymentRequest {
  amount: YooKassaAmount
  confirmation: YooKassaConfirmation
  capture: boolean
  description: string
  metadata?: {
    userId: string
    planId: string
    accessDays: string
    [key: string]: string
  }
}

export interface YooKassaPaymentResponse {
  id: string
  status: YooKassaPaymentStatus
  paid: boolean
  amount: YooKassaAmount
  confirmation?: {
    type: string
    confirmation_url?: string
    return_url?: string
  }
  created_at: string
  description?: string
  metadata?: Record<string, string>
  recipient?: {
    account_id: string
    gateway_id: string
  }
  refundable?: boolean
  test?: boolean
}

export interface YooKassaNotification {
  type: 'notification'
  event:
    | 'payment.succeeded'
    | 'payment.waiting_for_capture'
    | 'payment.canceled'
    | 'refund.succeeded'
  object: YooKassaPaymentResponse
}

export interface BillingPlan {
  id: string
  name: string
  priceRub: number
  periodDays: number
  isPreliminaryHypothesis: boolean
  recurring: boolean
  description: string
  benefits: string[]
}

export const POSTUPISH_PLUS_MONTHLY_PLAN: BillingPlan = {
  id: 'postupish_plus_30d',
  name: 'Поступишь+ на 30 дней',
  priceRub: 497,
  periodDays: 30,
  isPreliminaryHypothesis: true,
  recurring: false, // Strictly non-recurring one-off payment for MVP
  description: 'Разовый доступ к персональному сопровождению «Поступишь+» на 30 дней',
  benefits: [
    'Автоматическое подтверждение статусов олимпиад из подключённых источников',
    'Умные персональные уведомления перед дедлайнами и этапами',
    'Редакционный подбор олимпиад под твои интересы и целевые вузы',
    'История проверок и подтверждённые протоколы участия',
    'Помощь со структурированием комплекта документов для олимпиад'
  ]
}

export interface StoredPaymentRecord {
  id: string
  userId: string
  planId: string
  amountRub: number
  currency: 'RUB'
  status: YooKassaPaymentStatus
  createdAt: string
  expiresAt: string
  paidAt?: string
  validUntil?: string
  confirmationUrl?: string
}

export interface UserSubscriptionAccess {
  userId: string
  active: boolean
  planId: string
  validUntil?: string
  grantedAt?: string
  grantedByPaymentId?: string
}

export interface BillingGatewayStatus {
  configured: boolean
  provider: 'yookassa'
  plan: BillingPlan
  blocker?: string
  message: string
}
