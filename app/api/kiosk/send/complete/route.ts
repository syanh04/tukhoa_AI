import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { createSmartOrder } from '@/lib/server/orders'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    draftId?: string
    pledgeAccepted?: boolean
    parcelSize?: 'S' | 'M' | 'L'
  } | null

  if (body?.pledgeAccepted === false) {
    return NextResponse.json(
      { error: 'Vui lòng xác nhận kiện hàng không thuộc danh mục cấm gửi.' },
      { status: 400 }
    )
  }

  const draft = body?.draftId
    ? await prisma.kioskSendDraft.findUnique({ where: { id: body.draftId } })
    : null

  const orderResult = await createSmartOrder({
    channel: 'KIOSK',
    declaredValue: draft?.declaredValue ?? 3_200_000,
    itemName: 'Kiện hàng gửi tại tủ',
    itemCategory: 'Khác',
    parcelSize: body?.parcelSize ?? 'M',
    estimatedWeightKg: 1.2,
    pledgeAccepted: true,
    senderName: draft?.senderName ?? 'Nguyễn Văn An',
    senderPhone: draft?.senderPhone ?? '0901234118',
    receiverName: draft?.receiverName ?? 'Trần Thị Lan',
    receiverPhone: draft?.receiverPhone ?? '0987654214',
    originLockerId: draft?.lockerId ?? 'sunrise',
    destLockerId: draft?.lockerId ?? 'sunrise',
    payer: 'sender',
    paymentMethod: 'QR tại tủ',
  })

  if (!orderResult.ok) {
    return NextResponse.json(
      { error: orderResult.error, fieldErrors: orderResult.fieldErrors },
      { status: orderResult.statusCode }
    )
  }

  if (draft) {
    await prisma.kioskSendDraft.update({
      where: { id: draft.id },
      data: { completedOrderCode: orderResult.order.code },
    })
  }

  return NextResponse.json(
    {
      ok: true,
      orderCode: orderResult.order.code,
      assignedCellCode: orderResult.order.assignedCellCode,
      totalAmount: orderResult.order.totalAmount,
      receiverOtpDemo: orderResult.order.verification?.otpCode ?? null,
    },
    { status: 201 }
  )
}
