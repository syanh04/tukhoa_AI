import { NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser, serializeUser } from '@/lib/server/auth'

const STATUS_LABELS: Record<string, string> = {
  CREATED: 'Đã tạo mã gửi',
  DROPPED_OFF: 'Đã bỏ vào tủ',
  IN_TRANSIT: 'Đang vận chuyển',
  READY_FOR_PICKUP: 'Chờ lấy tại tủ',
  COMPLETED: 'Hoàn tất',
  HELD: 'Đang giữ duyệt',
  REJECTED: 'Bị từ chối',
  EXPIRED: 'Hết hạn',
}

export async function GET() {
  const { user, authenticated } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy dữ liệu thành viên.' }, { status: 404 })
  }

  const orders = await prisma.order.findMany({
    where: {
      OR: [{ userId: user.id }, { senderPhone: user.phone }, { receiverPhone: user.phone }],
    },
    include: { destLocker: true, originLocker: true },
    orderBy: { createdAt: 'desc' },
    take: 12,
  })

  const pendingReceiveOrders = orders.filter((o) => o.status === 'READY_FOR_PICKUP')

  return NextResponse.json({
    authenticated,
    member: serializeUser(user),
    pendingReceiveCount: pendingReceiveOrders.length,
    latestReceiveOrderId: pendingReceiveOrders[0]?.code ?? 'TL-2058',
    orders: orders.map((order) => {
      const detail = order.serviceDetail ? (JSON.parse(order.serviceDetail) as Record<string, unknown>) : null
      const destination =
        order.status === 'COMPLETED'
          ? 'Đã nhận hoàn tất'
          : order.serviceMode === 'INTERNATIONAL'
            ? `Quốc tế → ${String(detail?.countryName ?? order.receiverCity ?? 'Nước ngoài')}`
            : order.serviceMode === 'HOME'
              ? `Giao tận nhà · ${String(detail?.homeTimeSlot ?? 'Theo hẹn')}`
              : `Đến tủ ${order.destLocker?.name ?? order.originLocker?.name ?? 'Sunrise A12'}`

      return {
        id: order.code,
        serviceMode: order.serviceMode,
        item: order.itemName,
        destination,
        status: STATUS_LABELS[order.status] ?? order.status,
        rawStatus: order.status,
        direction: order.receiverPhone === user.phone && order.senderPhone !== user.phone ? 'receive' : 'send',
        totalAmount: order.totalAmount,
        declaredValue: order.declaredValue,
      }
    }),
  })
}
