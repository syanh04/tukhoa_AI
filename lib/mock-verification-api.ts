export type VerificationMethod = 'qr-otp' | 'id'
export type VerificationStatus = 'pending' | 'locked' | 'verified'
export type VerificationAction = 'confirm-order-code' | 'verify-otp' | 'resend-otp' | 'scan-id'

type DemoOrder = { declaredValue: number }
type VerificationSession = {
  failedAttempts: number
  lockedUntil: number
  codeExpiresAt: number
  resendAvailableAt: number
  orderCodeConfirmed: boolean
  verifiedMethod: VerificationMethod | null
}

const demoOrders: Record<string, DemoOrder> = {
  'TL-2058': { declaredValue: 3_200_000 },
  'TL-6205': { declaredValue: 6_200_000 },
}

const sessions = new Map<string, VerificationSession>()
const demoOtp = '482913'
const maxAttempts = 3
const lockDurationMs = 15 * 60_000
const otpDurationMs = 4 * 60_000 + 12_000
const resendDelayMs = 30_000

function getSession(orderId: string) {
  const now = Date.now()
  let session = sessions.get(orderId)

  if (!session) {
    session = {
      failedAttempts: 0,
      lockedUntil: 0,
      codeExpiresAt: now + otpDurationMs,
      resendAvailableAt: now + resendDelayMs,
      orderCodeConfirmed: false,
      verifiedMethod: null,
    }
    sessions.set(orderId, session)
  }

  if (session.lockedUntil > 0 && session.lockedUntil <= now) {
    session.failedAttempts = 0
    session.lockedUntil = 0
  }

  return session
}

export function isMockOrder(orderId: string) {
  return Object.prototype.hasOwnProperty.call(demoOrders, orderId)
}

export function getMockVerification(orderId: string) {
  const order = demoOrders[orderId]
  if (!order) return null

  const session = getSession(orderId)
  const highValue = order.declaredValue > 5_000_000
  const status: VerificationStatus = session.verifiedMethod
    ? 'verified'
    : session.lockedUntil > Date.now()
      ? 'locked'
      : 'pending'

  return {
    orderId,
    declaredValue: order.declaredValue,
    highValue,
    requiredMethod: highValue ? 'id' as const : 'qr-otp' as const,
    status,
    verifiedMethod: session.verifiedMethod,
    orderCodeConfirmed: session.orderCodeConfirmed,
    attemptsRemaining: Math.max(0, maxAttempts - session.failedAttempts),
    lockedUntil: session.lockedUntil,
    otpExpiresAt: session.codeExpiresAt,
    resendAvailableAt: session.resendAvailableAt,
    maskedPhone: '09xx xxx 214',
    demoOtp,
    demo: true as const,
  }
}

export type MockVerificationSnapshot = NonNullable<ReturnType<typeof getMockVerification>>

type ActionResult = {
  statusCode: number
  snapshot: MockVerificationSnapshot
  error?: string
}

export function transitionMockVerification(orderId: string, action: VerificationAction, value = ''): ActionResult | null {
  const order = demoOrders[orderId]
  if (!order) return null

  const session = getSession(orderId)
  const highValue = order.declaredValue > 5_000_000
  const makeResult = (statusCode = 200, error?: string): ActionResult => ({
    statusCode,
    snapshot: getMockVerification(orderId)!,
    ...(error ? { error } : {}),
  })

  if (session.verifiedMethod) return makeResult()

  if (session.lockedUntil > Date.now()) {
    return makeResult(423, 'Đơn đang tạm khóa 15 phút sau nhiều lần xác minh không thành công.')
  }

  if (highValue && action !== 'scan-id') {
    return makeResult(403, 'Đơn hàng trên 5 triệu bắt buộc xác minh bằng CCCD gắn chip.')
  }

  if (action === 'scan-id') {
    session.verifiedMethod = 'id'
    return makeResult()
  }

  if (action === 'resend-otp') {
    if (Date.now() < session.resendAvailableAt) {
      return makeResult(429, 'Vui lòng đợi hết thời gian đếm ngược trước khi gửi lại mã.')
    }
    session.codeExpiresAt = Date.now() + otpDurationMs
    session.resendAvailableAt = Date.now() + resendDelayMs
    return makeResult()
  }

  if (action === 'confirm-order-code') {
    const normalizedCode = value.trim().toUpperCase().replace(/[- ]/g, '')
    const normalizedOrderId = orderId.replace(/-/g, '')
    if (normalizedCode !== normalizedOrderId) {
      session.failedAttempts += 1
      if (session.failedAttempts >= maxAttempts) session.lockedUntil = Date.now() + lockDurationMs
      return makeResult(session.lockedUntil ? 423 : 401, 'Mã đơn chưa khớp. Hãy kiểm tra lại mã trên thông báo nhận hàng.')
    }
    session.orderCodeConfirmed = true
    return makeResult()
  }

  if (action === 'verify-otp') {
    if (!/^\d{6}$/.test(value)) return makeResult(400, 'Nhập đủ 6 chữ số OTP.')
    if (Date.now() >= session.codeExpiresAt) return makeResult(410, 'OTP đã hết hạn. Hãy gửi lại mã mới.')
    if (value !== demoOtp) {
      session.failedAttempts += 1
      if (session.failedAttempts >= maxAttempts) session.lockedUntil = Date.now() + lockDurationMs
      return makeResult(session.lockedUntil ? 423 : 401, 'OTP chưa đúng. Kiểm tra mã và thử lại.')
    }
    session.verifiedMethod = 'qr-otp'
    return makeResult()
  }

  return makeResult(400, 'Thao tác xác minh không hợp lệ.')
}
