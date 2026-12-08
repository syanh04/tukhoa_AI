import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'
import { generateShareCode } from '@/lib/server/crypto'
import { recordAuditLog } from '@/lib/server/audit'

const DURATION_MS: Record<string, number> = {
  '30 phút': 30 * 60_000,
  '2 giờ': 2 * 3600_000,
  '24 giờ': 24 * 3600_000,
}

function formatRemaining(expiresAt: Date): string {
  const diffMs = expiresAt.getTime() - Date.now()
  if (diffMs <= 0) return 'đã hết hạn'
  const mins = Math.ceil(diffMs / 60_000)
  if (mins < 60) return `còn ${mins} phút`
  const hours = Math.ceil(mins / 60)
  return `còn ${hours} giờ`
}

export async function GET() {
  const shares = await prisma.shareLink.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { createdAt: 'desc' },
    include: { order: { select: { code: true } } },
  })

  const now = Date.now()
  const active = shares.filter((s) => s.expiresAt.getTime() > now)

  return NextResponse.json({
    shares: active.map((s) => ({
      id: s.id,
      code: s.code,
      orderCode: s.order?.code ?? 'TL-2057',
      recipientName: s.recipientName,
      durationLabel: s.durationLabel,
      requireOtp: s.requireOtp,
      remainingLabel: formatRemaining(s.expiresAt),
      url: `https://smartlocker.ai/share/${s.code}`,
      displayLabel: `${s.code} · ${s.recipientName} · ${formatRemaining(s.expiresAt)}`,
      expiresAt: s.expiresAt.getTime(),
    })),
  })
}

export async function POST(request: NextRequest) {
  const { user } = await getEffectiveUser()
  const body = (await request.json().catch(() => null)) as {
    recipientName?: string
    durationLabel?: string
    requireOtp?: boolean
    orderCode?: string
  } | null

  const recipientName = (body?.recipientName ?? '').trim()
  if (!recipientName || recipientName === 'Thêm người thân…') {
    return NextResponse.json({ error: 'Vui lòng chọn hoặc nhập tên người thân.' }, { status: 400 })
  }

  const durationLabel = body?.durationLabel && DURATION_MS[body.durationLabel] ? body.durationLabel : '30 phút'
  const ttlMs = DURATION_MS[durationLabel]
  const requireOtp = body?.requireOtp !== false

  const order = await prisma.order.findUnique({
    where: { code: (body?.orderCode || 'TL-2057').trim().toUpperCase() },
  })

  let code = generateShareCode('SL-SHARE')
  while (await prisma.shareLink.findUnique({ where: { code } })) {
    code = generateShareCode('SL-SHARE')
  }

  const created = await prisma.shareLink.create({
    data: {
      code,
      orderId: order?.id ?? null,
      userId: user?.id ?? null,
      recipientName,
      durationLabel,
      requireOtp,
      status: 'ACTIVE',
      expiresAt: new Date(Date.now() + ttlMs),
    },
  })

  await recordAuditLog({
    category: 'SECURITY',
    actor: user?.fullName ?? 'Người dùng',
    targetId: created.code,
    message: `Tạo liên kết chia sẻ mở tủ ${created.code} cho ${recipientName} (${durationLabel}, ${requireOtp ? 'có OTP' : 'không OTP'})`,
  })

  return NextResponse.json(
    {
      ok: true,
      share: {
        id: created.id,
        code: created.code,
        orderCode: order?.code ?? 'TL-2057',
        recipientName: created.recipientName,
        durationLabel: created.durationLabel,
        requireOtp: created.requireOtp,
        remainingLabel: `còn ${durationLabel}`,
        url: `https://smartlocker.ai/share/${created.code}`,
        displayLabel: `${created.code} · ${created.recipientName} · vừa tạo`,
        expiresAt: created.expiresAt.getTime(),
      },
    },
    { status: 201 }
  )
}
