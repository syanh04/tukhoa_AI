import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { generateToken } from '@/lib/server/crypto'
import { recordAuditLog } from '@/lib/server/audit'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const code = orderId.trim().toUpperCase()

  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      originLocker: true,
      destLocker: true,
      verification: true,
      trackingEvents: { orderBy: { stepIndex: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  })

  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }

  return NextResponse.json({
    order: {
      code: order.code,
      status: order.status,
      channel: order.channel,
      serviceMode: order.serviceMode,
      serviceFee: order.serviceFee,
      fragile: order.fragile,
      serviceDetail: order.serviceDetail ? JSON.parse(order.serviceDetail) : null,
      estimatedDeliveryLabel: order.estimatedDeliveryLabel,
      declaredValue: order.declaredValue,
      securityLevel: order.securityLevel,
      itemName: order.itemName,
      itemCategory: order.itemCategory,
      parcelSize: order.parcelSize,
      estimatedWeightKg: order.estimatedWeightKg,
      estimatedDimensions: order.estimatedDimensions,
      senderName: order.senderName,
      senderPhone: order.senderPhone,
      receiverName: order.receiverName,
      receiverPhone: order.receiverPhone,
      originLockerName: order.originLocker?.name ?? 'Sunrise A12',
      destLockerName: order.destLocker?.name ?? 'Sunrise A12',
      assignedCellCode: order.assignedCellCode ?? 'B2',
      payer: order.payer,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      shippingFee: order.shippingFee,
      overweightFee: order.overweightFee,
      insuranceFee: order.insuranceFee,
      discountAmount: order.discountAmount,
      totalAmount: order.totalAmount,
      escrowEnabled: order.escrowEnabled,
      escrowStatus: order.escrowStatus,
      dropQrToken: order.dropQrToken,
      dropQrExpiresAt: order.dropQrExpiresAt?.toISOString() ?? null,
      pickupDeadlineAt: order.pickupDeadlineAt?.toISOString() ?? null,
      smsReceiptSent: order.smsReceiptSent,
      receiverOtpDemo: order.verification?.otpCode ?? null,
      createdAt: order.createdAt.toISOString(),
    },
  })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const code = orderId.trim().toUpperCase()
  const body = (await request.json().catch(() => null)) as { action?: string } | null

  const order = await prisma.order.findUnique({ where: { code } })
  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }

  if (body?.action === 'regenerate-qr') {
    const newToken = `SL-DROP-${order.code}-${generateToken(4).toUpperCase()}`
    const newExpiry = new Date(Date.now() + 24 * 3600_000)
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        dropQrToken: newToken,
        dropQrExpiresAt: newExpiry,
        status: order.status === 'EXPIRED' ? 'CREATED' : order.status,
      },
    })
    await recordAuditLog({
      category: 'ORDER',
      actor: order.senderName,
      targetId: order.code,
      message: `Tạo lại mã QR gửi hàng mới cho đơn ${order.code}`,
    })
    return NextResponse.json({
      ok: true,
      dropQrToken: updated.dropQrToken,
      dropQrExpiresAt: updated.dropQrExpiresAt?.toISOString() ?? null,
    })
  }

  if (body?.action === 'send-sms-receipt') {
    await prisma.order.update({
      where: { id: order.id },
      data: { smsReceiptSent: true },
    })
    await recordAuditLog({
      category: 'ORDER',
      actor: 'Kiosk',
      targetId: order.code,
      message: `Gửi SMS đường dẫn theo dõi đơn ${order.code} tới SĐT người gửi`,
    })
    return NextResponse.json({ ok: true, smsReceiptSent: true })
  }

  return NextResponse.json({ error: 'Hành động cập nhật không hợp lệ.' }, { status: 400 })
}
