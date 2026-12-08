import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { recordAuditLog } from '@/lib/server/audit'
import type { HomeTimeSlot } from '@/lib/server/pricing'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const code = orderId.trim().toUpperCase()
  const body = (await request.json().catch(() => null)) as {
    action?: 'schedule' | 'cancel'
    address?: string
    timeSlot?: HomeTimeSlot
    fragile?: boolean
    coldChain?: boolean
    fallbackToLocker?: boolean
  } | null

  const order = await prisma.order.findUnique({
    where: { code },
    include: { destLocker: true, originLocker: true, trackingEvents: { orderBy: { stepIndex: 'asc' } } },
  })
  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }

  // Hỗ trợ huỷ giao tận nhà để quay về nhận tại tủ
  if (body?.action === 'cancel') {
    const baseTotal = Math.max(
      0,
      order.shippingFee + order.overweightFee + order.insuranceFee - order.discountAmount
    )
    await prisma.order.update({
      where: { id: order.id },
      data: {
        serviceMode: 'LOCKER',
        serviceFee: 0,
        serviceDetail: null,
        totalAmount: baseTotal,
        estimatedDeliveryLabel: 'Đã đến tủ đích',
      },
    })
    await recordAuditLog({
      category: 'ORDER',
      actor: order.receiverName,
      targetId: order.code,
      message: `Huỷ giao tận nhà đơn ${order.code}, chuyển lại tự nhận tại tủ`,
    })
    return NextResponse.json({ ok: true, revertedToLocker: true })
  }

  const address = (body?.address ?? '').trim()
  if (address.length < 6) {
    return NextResponse.json(
      { error: 'Vui lòng nhập đầy đủ địa chỉ nhận hàng tận nhà (ít nhất 6 ký tự).' },
      { status: 400 }
    )
  }

  const timeSlot: HomeTimeSlot = body?.timeSlot ?? 'Chiều (13:30–17:30)'
  const isExpress = timeSlot === 'Hỏa tốc 45 phút'
  const isEvening = timeSlot === 'Tối (18:00–21:00)'
  const baseHomeFee = 22_000
  const timeFee = isExpress ? 15_000 : isEvening ? 8_000 : 0
  const fragileFee = body?.fragile ? 10_000 : 0
  const coldFee = body?.coldChain ? 12_000 : 0
  const homeDeliveryFee = baseHomeFee + timeFee + fragileFee + coldFee

  const baseOrderFee = Math.max(
    0,
    order.shippingFee + order.overweightFee + order.insuranceFee - order.discountAmount
  )
  const baseOrderDue = order.payer === 'receiver' && order.paymentStatus !== 'PAID' ? baseOrderFee : 0
  const totalPayableAtDoor = baseOrderDue + homeDeliveryFee
  const newTotalAmount = baseOrderFee + homeDeliveryFee

  const lockerName = order.destLocker?.name ?? order.originLocker?.name ?? 'Sunrise A12'
  const cellCode = order.assignedCellCode ?? 'B2'

  const detail = {
    homeDirection: 'LOCKER_TO_HOME',
    homeTimeSlot: timeSlot,
    deliveryAddress: address,
    fragile: Boolean(body?.fragile),
    coldChain: Boolean(body?.coldChain),
    fallbackToLocker: body?.fallbackToLocker !== false,
    homeDeliveryFee,
    baseOrderDue,
    totalPayableAtDoor,
    highValueCccdRequired: order.declaredValue > 5_000_000,
    shipperName: 'Trần Quốc Khánh · Shipper đối tác (★ 4,9)',
    scheduledAt: new Date().toISOString(),
  }

  const now = new Date()

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        serviceMode: 'HOME',
        serviceFee: homeDeliveryFee,
        fragile: Boolean(body?.fragile),
        receiverAddress: address,
        serviceDetail: JSON.stringify(detail),
        totalAmount: newTotalAmount,
        payer: totalPayableAtDoor > 0 ? 'receiver' : order.payer,
        paymentStatus: 'UNPAID',
        trackingStep: 2,
        status: 'IN_TRANSIT',
        estimatedDeliveryLabel: isExpress ? 'Shipper giao trong 45 phút' : `Giao tận nhà · ${timeSlot}`,
      },
    })

    // Đồng bộ lại các mốc hành trình trên bản đồ sang luồng Giao từ Tủ về Nhà
    const updatedSteps = [
      {
        stepIndex: 0,
        title: `Kiện hàng đã lưu tại tủ ${lockerName}`,
        detail: `Ngăn ${cellCode} · đã xác nhận chuyển sang Giao tận nhà`,
        state: 'completed',
        occurredAt: new Date(now.getTime() - 20 * 60_000),
      },
      {
        stepIndex: 1,
        title: 'Đã điều phối Shipper lấy hàng tại tủ',
        detail: `Trần Quốc Khánh · mở ngăn ${cellCode} bằng mã 1 lần`,
        state: 'completed',
        occurredAt: now,
      },
      {
        stepIndex: 2,
        title: 'Đang giao về địa chỉ tận nhà',
        detail: `${address} · khung giờ ${timeSlot}`,
        state: 'in_progress',
        occurredAt: null,
      },
      {
        stepIndex: 3,
        title:
          order.declaredValue > 5_000_000
            ? 'Đối chiếu CCCD gắn chip + OTP tại cửa'
            : 'Bàn giao tận tay & thu phí giao tận nhà',
        detail: `Cần thu khi giao: ${totalPayableAtDoor.toLocaleString('vi-VN')} đ`,
        state: 'pending',
        occurredAt: null,
      },
      {
        stepIndex: 4,
        title: 'Hoàn tất giao hàng tận nhà',
        detail: 'Lưu ảnh đối soát nguyên vẹn trên hệ thống',
        state: 'pending',
        occurredAt: null,
      },
    ]

    for (const s of updatedSteps) {
      await tx.trackingEvent.upsert({
        where: { orderId_stepIndex: { orderId: order.id, stepIndex: s.stepIndex } },
        update: {
          title: s.title,
          detail: s.detail,
          state: s.state,
          occurredAt: s.occurredAt,
        },
        create: {
          orderId: order.id,
          ...s,
        },
      })
    }
  })

  await recordAuditLog({
    category: 'ORDER',
    actor: order.receiverName,
    targetId: order.code,
    message: `Chuyển đơn ${order.code} từ tủ sang giao tận nhà (${address} · ${timeSlot} · tổng thu tại cửa ${totalPayableAtDoor.toLocaleString('vi-VN')} đ)`,
  })

  return NextResponse.json({
    ok: true,
    orderCode: order.code,
    homeDeliveryFee,
    baseOrderDue,
    totalPayableAtDoor,
    highValueCccdRequired: order.declaredValue > 5_000_000,
    detail,
  })
}
