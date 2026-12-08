import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'
import { hashSecret, verifySecret } from '@/lib/server/crypto'
import { recordAuditLog } from '@/lib/server/audit'

export async function GET() {
  const { user } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 })
  }

  return NextResponse.json({
    enabled: user.duressEnabled,
    hasNormalPin: Boolean(user.normalPinHash),
    hasDuressPin: Boolean(user.duressPinHash),
  })
}

export async function PUT(request: NextRequest) {
  const { user } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 })
  }

  const body = (await request.json().catch(() => null)) as {
    normalPin?: string
    duressPin?: string
    enabled?: boolean
  } | null

  if (!body) {
    return NextResponse.json({ error: 'Dữ liệu cài đặt không hợp lệ.' }, { status: 400 })
  }

  const normalPin = (body.normalPin ?? '').replace(/\D/g, '')
  const duressPin = (body.duressPin ?? '').replace(/\D/g, '')
  const enabled = Boolean(body.enabled)

  if (normalPin && !/^\d{6}$/.test(normalPin)) {
    return NextResponse.json({ error: 'Mã PIN thông thường phải gồm đúng 6 chữ số.' }, { status: 400 })
  }
  if (duressPin && !/^\d{6}$/.test(duressPin)) {
    return NextResponse.json({ error: 'Mã PIN ép buộc phải gồm đúng 6 chữ số.' }, { status: 400 })
  }
  if (normalPin && duressPin && normalPin === duressPin) {
    return NextResponse.json(
      { error: 'Mã PIN ép buộc phải khác với mã PIN thông thường.' },
      { status: 400 }
    )
  }

  if (enabled && !duressPin && !user.duressPinHash) {
    return NextResponse.json(
      { error: 'Cần nhập mã PIN ép buộc (6 số) để bật chế độ an toàn.' },
      { status: 400 }
    )
  }

  if (duressPin && user.normalPinHash && verifySecret(duressPin, user.normalPinHash)) {
    return NextResponse.json(
      { error: 'Mã PIN ép buộc không được trùng với mã PIN thông thường đang lưu.' },
      { status: 400 }
    )
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      duressEnabled: enabled,
      ...(normalPin ? { normalPinHash: hashSecret(normalPin) } : {}),
      ...(duressPin ? { duressPinHash: hashSecret(duressPin) } : {}),
    },
  })

  await recordAuditLog({
    category: 'SECURITY',
    actor: user.fullName,
    targetId: user.phone,
    message: enabled
      ? 'Đã bật và mã hoá lưu cài đặt Chế độ Ép buộc (Duress PIN)'
      : 'Đã cập nhật cài đặt mã an toàn (Duress PIN đang tắt)',
  })

  return NextResponse.json({
    ok: true,
    enabled: updated.duressEnabled,
    hasNormalPin: Boolean(updated.normalPinHash),
    hasDuressPin: Boolean(updated.duressPinHash),
  })
}
