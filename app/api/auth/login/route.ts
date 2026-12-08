import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { verifySecret } from '@/lib/server/crypto'
import { createUserSession, serializeUser } from '@/lib/server/auth'
import { normalizePhone } from '@/lib/server/validators'
import { recordAuditLog } from '@/lib/server/audit'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) {
    return NextResponse.json({ error: 'Dữ liệu đăng nhập không hợp lệ.' }, { status: 400 })
  }

  const mode = typeof body.mode === 'string' ? body.mode : 'password'

  if (mode === 'biometric') {
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : ''
    let user = null
    if (identifier) {
      const phone = normalizePhone(identifier)
      user = await prisma.user.findFirst({
        where: { OR: [{ phone }, { email: identifier.toLowerCase() }] },
      })
    }
    if (!user) {
      user = await prisma.user.findUnique({ where: { phone: '0901234118' } })
    }
    if (!user) {
      return NextResponse.json({ error: 'Chưa có tài khoản đã lưu sinh trắc học.' }, { status: 404 })
    }
    await createUserSession(user.id)
    await recordAuditLog({
      category: 'SECURITY',
      actor: user.fullName,
      targetId: user.phone,
      message: 'Đăng nhập thành công bằng vân tay / khuôn mặt (mô phỏng)',
    })
    return NextResponse.json({ ok: true, user: serializeUser(user) })
  }

  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!identifier || !password) {
    return NextResponse.json(
      { error: 'Vui lòng nhập đầy đủ SĐT/Gmail và mật khẩu.' },
      { status: 400 }
    )
  }

  const normalizedPhone = normalizePhone(identifier)
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ phone: normalizedPhone }, { email: identifier.toLowerCase() }],
    },
  })

  if (!user || !verifySecret(password, user.passwordHash)) {
    return NextResponse.json(
      { error: 'SĐT/Gmail hoặc mật khẩu chưa chính xác.' },
      { status: 401 }
    )
  }

  await createUserSession(user.id)
  await recordAuditLog({
    category: 'SECURITY',
    actor: user.fullName,
    targetId: user.phone,
    message: 'Đăng nhập thành viên thành công',
  })

  return NextResponse.json({ ok: true, user: serializeUser(user) })
}
