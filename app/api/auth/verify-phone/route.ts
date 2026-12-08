import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { createUserSession, serializeUser } from '@/lib/server/auth'
import { createOtpChallenge, resendOtpChallenge, verifyOtpChallenge } from '@/lib/server/otp'
import { recordAuditLog } from '@/lib/server/audit'

export async function GET(request: NextRequest) {
  const challengeId = request.nextUrl.searchParams.get('challengeId')
  if (challengeId) {
    const ch = await prisma.phoneOtpChallenge.findUnique({ where: { id: challengeId } })
    if (ch) {
      return NextResponse.json({
        challengeId: ch.id,
        maskedPhone: `${ch.target.slice(0, 4)} ••• ${ch.target.slice(-3)}`,
        expiresAt: ch.expiresAt.getTime(),
        resendAvailableAt: ch.resendAvailableAt.getTime(),
        lockedUntil: ch.lockedUntil ? ch.lockedUntil.getTime() : 0,
        attemptsRemaining: Math.max(0, 3 - ch.failedAttempts),
        simulatedOtp: ch.code,
      })
    }
  }

  // Tạo challenge mẫu cho trường hợp mở trực tiếp /verify-phone từ thư viện màn hình
  const fallbackOtp = await createOtpChallenge({
    purpose: 'REGISTER',
    target: '0901234118',
    metadata: { fallbackDemo: true },
  })
  return NextResponse.json(fallbackOtp)
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 })
  }

  const action = typeof body.action === 'string' ? body.action : 'verify'
  const challengeId = typeof body.challengeId === 'string' ? body.challengeId : ''

  if (!challengeId) {
    return NextResponse.json({ error: 'Thiếu mã phiên xác thực OTP.' }, { status: 400 })
  }

  if (action === 'resend') {
    const res = await resendOtpChallenge(challengeId)
    if (!res.ok) {
      return NextResponse.json(res, { status: res.statusCode })
    }
    return NextResponse.json(res)
  }

  const code = typeof body.code === 'string' ? body.code : ''
  const result = await verifyOtpChallenge(challengeId, code)
  if (!result.ok) {
    return NextResponse.json(result, { status: result.statusCode })
  }

  const userId = typeof result.metadata.userId === 'string' ? result.metadata.userId : null
  let user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null

  if (!user) {
    user = await prisma.user.findUnique({ where: { phone: result.challenge.target } })
  }

  if (user) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { phoneVerified: true },
    })
    await createUserSession(user.id)
    await recordAuditLog({
      category: 'SECURITY',
      actor: user.fullName,
      targetId: user.phone,
      message: `Xác thực số điện thoại thành công và đăng nhập tài khoản`,
    })
  }

  return NextResponse.json({
    ok: true,
    verified: true,
    user: user ? serializeUser(user) : null,
  })
}
