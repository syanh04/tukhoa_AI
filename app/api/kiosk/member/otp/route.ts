import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { createUserSession, serializeUser } from '@/lib/server/auth'
import { createOtpChallenge, verifyOtpChallenge } from '@/lib/server/otp'
import { isValidVnPhone, normalizePhone } from '@/lib/server/validators'
import { recordAuditLog } from '@/lib/server/audit'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    action?: 'send' | 'verify'
    phone?: string
    challengeId?: string
    code?: string
  } | null

  if (!body) {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 })
  }

  if (body.action === 'send') {
    const rawPhone = body.phone ?? ''
    if (!isValidVnPhone(rawPhone)) {
      return NextResponse.json(
        { error: 'Số điện thoại thành viên chưa đúng định dạng Việt Nam.' },
        { status: 400 }
      )
    }

    const phone = normalizePhone(rawPhone)
    const user = await prisma.user.findUnique({ where: { phone } })
    if (!user) {
      return NextResponse.json(
        { error: 'Số điện thoại chưa đăng ký thành viên. Thử dùng 0901 234 118 hoặc đăng ký mới.' },
        { status: 404 }
      )
    }

    const otp = await createOtpChallenge({
      purpose: 'KIOSK_MEMBER',
      target: phone,
      metadata: { userId: user.id },
    })

    return NextResponse.json({ ok: true, ...otp, memberName: user.fullName })
  }

  if (body.action === 'verify') {
    if (!body.challengeId) {
      return NextResponse.json({ error: 'Vui lòng gửi mã OTP trước khi xác thực.' }, { status: 400 })
    }
    const result = await verifyOtpChallenge(body.challengeId, body.code ?? '')
    if (!result.ok) {
      return NextResponse.json(result, { status: result.statusCode })
    }

    const userId = typeof result.metadata.userId === 'string' ? result.metadata.userId : null
    const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null
    if (user) {
      await createUserSession(user.id)
      await recordAuditLog({
        category: 'PAIRING',
        actor: user.fullName,
        targetId: 'SUNRISE-A12',
        message: `Thành viên ${user.fullName} đăng nhập nhanh tại tủ Sunrise A12 bằng OTP`,
      })
    }

    return NextResponse.json({ ok: true, user: user ? serializeUser(user) : null })
  }

  return NextResponse.json({ error: 'Hành động không hợp lệ.' }, { status: 400 })
}
