import { prisma } from './prisma'
import { generateOtp } from './crypto'
import { maskPhone } from './validators'

export const OTP_MAX_ATTEMPTS = 3
export const OTP_LOCK_MS = 15 * 60_000
export const OTP_TTL_MS = 4 * 60_000 + 12_000
export const OTP_RESEND_COOLDOWN_MS = 30_000

export async function createOtpChallenge(params: {
  purpose: 'REGISTER' | 'KIOSK_SEND' | 'KIOSK_MEMBER' | 'TRACK_VERIFY' | 'LOGIN'
  target: string
  metadata?: Record<string, unknown>
}) {
  const now = Date.now()
  const code = generateOtp()

  const challenge = await prisma.phoneOtpChallenge.create({
    data: {
      purpose: params.purpose,
      target: params.target,
      code,
      expiresAt: new Date(now + OTP_TTL_MS),
      resendAvailableAt: new Date(now + OTP_RESEND_COOLDOWN_MS),
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
    },
  })

  return {
    challengeId: challenge.id,
    target: challenge.target,
    maskedPhone: maskPhone(challenge.target),
    expiresAt: challenge.expiresAt.getTime(),
    resendAvailableAt: challenge.resendAvailableAt.getTime(),
    attemptsRemaining: OTP_MAX_ATTEMPTS,
    // Trả về mã mô phỏng để người dùng thử nghiệm thuận tiện khi chưa nối cổng SMS thật
    simulatedOtp: challenge.code,
  }
}

export async function resendOtpChallenge(challengeId: string) {
  const challenge = await prisma.phoneOtpChallenge.findUnique({ where: { id: challengeId } })
  if (!challenge) {
    return { ok: false as const, statusCode: 404, error: 'Không tìm thấy phiên xác thực OTP.' }
  }

  const now = Date.now()
  if (challenge.lockedUntil && challenge.lockedUntil.getTime() > now) {
    return {
      ok: false as const,
      statusCode: 423,
      lockedUntil: challenge.lockedUntil.getTime(),
      error: 'Phiên xác thực tạm khoá 15 phút do nhập sai mã quá nhiều lần.',
    }
  }

  if (challenge.resendAvailableAt.getTime() > now) {
    return {
      ok: false as const,
      statusCode: 429,
      resendAvailableAt: challenge.resendAvailableAt.getTime(),
      error: 'Vui lòng đợi hết thời gian đếm ngược trước khi gửi lại mã.',
    }
  }

  const newCode = generateOtp()
  const updated = await prisma.phoneOtpChallenge.update({
    where: { id: challenge.id },
    data: {
      code: newCode,
      expiresAt: new Date(now + OTP_TTL_MS),
      resendAvailableAt: new Date(now + OTP_RESEND_COOLDOWN_MS),
    },
  })

  return {
    ok: true as const,
    statusCode: 200,
    challengeId: updated.id,
    maskedPhone: maskPhone(updated.target),
    expiresAt: updated.expiresAt.getTime(),
    resendAvailableAt: updated.resendAvailableAt.getTime(),
    attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - updated.failedAttempts),
    simulatedOtp: updated.code,
  }
}

export async function verifyOtpChallenge(challengeId: string, submittedCode: string) {
  const challenge = await prisma.phoneOtpChallenge.findUnique({ where: { id: challengeId } })
  if (!challenge) {
    return { ok: false as const, statusCode: 404, error: 'Phiên xác thực OTP không tồn tại hoặc đã hết hạn.' }
  }

  const now = Date.now()
  if (challenge.lockedUntil && challenge.lockedUntil.getTime() > now) {
    return {
      ok: false as const,
      statusCode: 423,
      locked: true,
      lockedUntil: challenge.lockedUntil.getTime(),
      attemptsRemaining: 0,
      error: 'Tài khoản tạm khoá 15 phút do nhập sai mã quá nhiều lần.',
    }
  }

  // Mở khóa tự động nếu đã qua 15 phút
  let failedAttempts = challenge.failedAttempts
  if (challenge.lockedUntil && challenge.lockedUntil.getTime() <= now) {
    failedAttempts = 0
    await prisma.phoneOtpChallenge.update({
      where: { id: challenge.id },
      data: { failedAttempts: 0, lockedUntil: null },
    })
  }

  const cleaned = submittedCode.replace(/\D/g, '')
  if (!/^\d{6}$/.test(cleaned)) {
    return {
      ok: false as const,
      statusCode: 400,
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - failedAttempts),
      error: 'Vui lòng nhập đủ 6 chữ số OTP.',
    }
  }

  if (challenge.expiresAt.getTime() <= now) {
    return {
      ok: false as const,
      statusCode: 410,
      expired: true,
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - failedAttempts),
      error: 'Mã OTP đã hết hạn. Vui lòng gửi lại mã mới.',
    }
  }

  if (cleaned !== challenge.code) {
    const nextFailed = failedAttempts + 1
    const shouldLock = nextFailed >= OTP_MAX_ATTEMPTS
    const lockedUntil = shouldLock ? new Date(now + OTP_LOCK_MS) : null

    await prisma.phoneOtpChallenge.update({
      where: { id: challenge.id },
      data: { failedAttempts: nextFailed, lockedUntil },
    })

    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextFailed)
    return {
      ok: false as const,
      statusCode: shouldLock ? 423 : 401,
      locked: shouldLock,
      lockedUntil: lockedUntil ? lockedUntil.getTime() : 0,
      attemptsRemaining: remaining,
      error: shouldLock
        ? 'Tài khoản tạm khoá 15 phút do nhập sai mã quá nhiều lần.'
        : `Mã không chính xác. Bạn còn ${remaining} lần thử.`,
    }
  }

  const verified = await prisma.phoneOtpChallenge.update({
    where: { id: challenge.id },
    data: { verifiedAt: new Date(now) },
  })

  return {
    ok: true as const,
    statusCode: 200,
    challenge: verified,
    metadata: verified.metadata ? (JSON.parse(verified.metadata) as Record<string, unknown>) : {},
  }
}
