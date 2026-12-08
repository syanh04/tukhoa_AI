import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'
import { recordAuditLog } from '@/lib/server/audit'

export async function GET(request: NextRequest) {
  const orderCode = (request.nextUrl.searchParams.get('orderId') || 'TL-2057').trim().toUpperCase()
  const order = await prisma.order.findUnique({
    where: { code: orderCode },
    include: {
      disputes: { orderBy: { createdAt: 'desc' } },
      trackingEvents: { orderBy: { stepIndex: 'asc' } },
    },
  })

  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }

  return NextResponse.json({
    orderCode: order.code,
    evidenceMatchPct: order.evidenceMatchPct,
    beforeTimeLabel: '15:12',
    afterTimeLabel: '16:43',
    disputes: order.disputes.map((d) => ({
      id: d.id,
      reason: d.reason,
      status: d.status,
      evidenceMatchPct: d.evidenceMatchPct,
      createdAt: d.createdAt.toISOString(),
    })),
  })
}

export async function POST(request: NextRequest) {
  const { user } = await getEffectiveUser()
  const body = (await request.json().catch(() => null)) as {
    orderCode?: string
    reason?: string
  } | null

  const orderCode = (body?.orderCode || 'TL-2057').trim().toUpperCase()
  const reason = (body?.reason || 'Yêu cầu đối soát tình trạng kiện hàng qua ảnh và video mở tủ').trim()

  const order = await prisma.order.findUnique({ where: { code: orderCode } })
  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng để gửi khiếu nại.' }, { status: 404 })
  }

  const dispute = await prisma.dispute.create({
    data: {
      orderId: order.id,
      userId: user?.id ?? null,
      reason,
      evidenceMatchPct: order.evidenceMatchPct,
      status: 'SUBMITTED',
    },
  })

  await recordAuditLog({
    category: 'ORDER',
    severity: 'WARNING',
    actor: user?.fullName ?? 'Người dùng',
    targetId: order.code,
    message: `Gửi yêu cầu khiếu nại đơn ${order.code}: ${reason}`,
  })

  return NextResponse.json(
    {
      ok: true,
      dispute: {
        id: dispute.id,
        orderCode: order.code,
        reason: dispute.reason,
        status: dispute.status,
        createdAt: dispute.createdAt.toISOString(),
      },
    },
    { status: 201 }
  )
}
