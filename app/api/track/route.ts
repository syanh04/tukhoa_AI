import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { maskPhone } from '@/lib/server/validators'

const STATUS_LABELS: Record<string, string> = {
  CREATED: 'Đã tạo mã gửi',
  DROPPED_OFF: 'Đã gửi vào tủ',
  IN_TRANSIT: 'Đang vận chuyển',
  READY_FOR_PICKUP: 'Chờ lấy tại tủ',
  COMPLETED: 'Đã giao hoàn tất',
  HELD: 'Đang kiểm duyệt',
  REJECTED: 'Bị từ chối',
  EXPIRED: 'Đã hết hạn',
}

export async function GET(request: NextRequest) {
  const rawCode = request.nextUrl.searchParams.get('code')?.trim().toUpperCase() ?? ''
  if (!rawCode) {
    return NextResponse.json({ error: 'Vui lòng nhập mã vận đơn (ví dụ: TL-2058).' }, { status: 400 })
  }

  const normalized = rawCode.startsWith('TL-') ? rawCode : rawCode.replace(/^#/, '')
  const order = await prisma.order.findUnique({
    where: { code: normalized },
    include: { originLocker: true, destLocker: true },
  })

  if (!order) {
    return NextResponse.json(
      { error: `Không tìm thấy mã vận đơn ${normalized}. Kiểm tra lại mã trên biên nhận.` },
      { status: 404 }
    )
  }

  const detail = order.serviceDetail ? (JSON.parse(order.serviceDetail) as Record<string, unknown>) : null

  return NextResponse.json({
    orderId: order.code,
    serviceMode: order.serviceMode,
    airWaybill: typeof detail?.airWaybill === 'string' ? detail.airWaybill : null,
    status: STATUS_LABELS[order.status] ?? order.status,
    rawStatus: order.status,
    estimatedDelivery: order.estimatedDeliveryLabel,
    maskedReceiverPhone: maskPhone(order.receiverPhone),
    hintLast4: order.receiverPhone.replace(/\D/g, '').slice(-4),
    protected: true,
  })
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    code?: string
    credential?: string
  } | null

  const code = body?.code?.trim().toUpperCase().replace(/^#/, '') ?? ''
  const credential = body?.credential?.replace(/\D/g, '') ?? ''

  if (!code || !credential) {
    return NextResponse.json(
      { error: 'Vui lòng nhập mã vận đơn và 4 số cuối SĐT hoặc mã OTP.' },
      { status: 400 }
    )
  }

  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      originLocker: true,
      destLocker: true,
      verification: true,
      trackingEvents: { orderBy: { stepIndex: 'asc' } },
    },
  })

  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }

  const senderLast4 = order.senderPhone.replace(/\D/g, '').slice(-4)
  const receiverLast4 = order.receiverPhone.replace(/\D/g, '').slice(-4)
  const otpCode = order.verification?.otpCode

  const isMatch =
    (credential.length === 4 && (credential === senderLast4 || credential === receiverLast4)) ||
    (credential.length === 6 && otpCode && credential === otpCode)

  if (!isMatch) {
    return NextResponse.json(
      { error: '4 số cuối SĐT hoặc mã OTP chưa khớp với đơn hàng này.' },
      { status: 401 }
    )
  }

  return NextResponse.json({
    ok: true,
    verified: true,
    order: {
      code: order.code,
      status: STATUS_LABELS[order.status] ?? order.status,
      itemName: order.itemName,
      declaredValue: order.declaredValue,
      senderName: order.senderName,
      receiverName: order.receiverName,
      originLocker: order.originLocker?.name ?? 'Sunrise A12',
      destLocker: order.destLocker?.name ?? 'Sunrise A12',
      cellCode: order.assignedCellCode ?? 'B2',
      estimatedDelivery: order.estimatedDeliveryLabel,
      events: order.trackingEvents.map((e) => ({
        id: e.id,
        title: e.title,
        detail: e.detail,
        state: e.state,
        time: e.occurredAt ? e.occurredAt.toISOString() : null,
      })),
    },
  })
}
