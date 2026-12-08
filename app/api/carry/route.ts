import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'
import { recordAuditLog } from '@/lib/server/audit'

export async function GET() {
  const carriers = await prisma.peerCarrier.findMany({
    where: { active: true },
    orderBy: { rating: 'desc' },
  })

  const latestBooking = await prisma.peerCarryBooking.findFirst({
    orderBy: { createdAt: 'desc' },
    include: { carrier: true },
  })

  return NextResponse.json({
    route: {
      fromName: 'Tủ Sunrise A12',
      fromAddress: '12 Nguyễn Huệ, Quận 1',
      toName: 'Tủ Bến Thành B07',
      toAddress: '38 Lê Lai, Quận 1',
    },
    suggestedFeeVnd: carriers[0]?.feeVnd ?? 25_000,
    carriers: carriers.map((c) => ({
      id: c.id,
      name: c.name,
      rating: c.rating.toFixed(1).replace('.', ','),
      trips: `${c.trips} chuyến`,
      eta: c.etaLabel,
      feeVnd: c.feeVnd,
    })),
    latestBooking: latestBooking
      ? {
          id: latestBooking.id,
          carrierId: latestBooking.carrierId,
          carrierName: latestBooking.carrier.name,
          feeVnd: latestBooking.feeVnd,
          escrowStatus: latestBooking.escrowStatus,
          status: latestBooking.status,
          createdAt: latestBooking.createdAt.toISOString(),
        }
      : null,
  })
}

export async function POST(request: NextRequest) {
  const { user } = await getEffectiveUser()
  const body = (await request.json().catch(() => null)) as {
    carrierId?: string
    carrierName?: string
    orderCode?: string
  } | null

  const carrier = body?.carrierId
    ? await prisma.peerCarrier.findUnique({ where: { id: body.carrierId } })
    : body?.carrierName
      ? await prisma.peerCarrier.findUnique({ where: { name: body.carrierName } })
      : null

  if (!carrier) {
    return NextResponse.json({ error: 'Không tìm thấy người mang cùng tuyến.' }, { status: 404 })
  }

  const order = body?.orderCode
    ? await prisma.order.findUnique({ where: { code: body.orderCode.trim().toUpperCase() } })
    : await prisma.order.findUnique({ where: { code: 'TL-2057' } })

  const booking = await prisma.peerCarryBooking.create({
    data: {
      orderId: order?.id ?? null,
      carrierId: carrier.id,
      userId: user?.id ?? null,
      feeVnd: carrier.feeVnd,
      escrowStatus: 'HELD',
      status: 'CONFIRMED',
    },
    include: { carrier: true },
  })

  await recordAuditLog({
    category: 'ORDER',
    actor: user?.fullName ?? 'Người dùng',
    targetId: order?.code ?? booking.id,
    message: `Đặt người mang cùng tuyến ${carrier.name} (${carrier.feeVnd.toLocaleString('vi-VN')} đ, giữ Escrow)`,
  })

  return NextResponse.json(
    {
      ok: true,
      booking: {
        id: booking.id,
        carrierId: booking.carrierId,
        carrierName: booking.carrier.name,
        feeVnd: booking.feeVnd,
        escrowStatus: booking.escrowStatus,
        status: booking.status,
      },
    },
    { status: 201 }
  )
}
