import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { createOtpChallenge } from '@/lib/server/otp'
import { calculateQuote } from '@/lib/server/pricing'
import { validateOrderParties } from '@/lib/server/orders'
import { normalizePhone, parseVnd } from '@/lib/server/validators'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    lockerId?: string
    declaredValue?: string | number
    senderName?: string
    senderPhone?: string
    receiverName?: string
    receiverPhone?: string
  } | null

  if (!body) {
    return NextResponse.json({ error: 'Thiếu thông tin gửi hàng tại tủ.' }, { status: 400 })
  }

  const declaredValue = parseVnd(body.declaredValue ?? 3_200_000)
  const senderName = (body.senderName ?? '').trim()
  const senderPhone = normalizePhone(body.senderPhone ?? '')
  const receiverName = (body.receiverName ?? '').trim()
  const receiverPhone = normalizePhone(body.receiverPhone ?? '')

  const fieldErrors = validateOrderParties({
    senderName,
    senderPhone,
    receiverName,
    receiverPhone,
    requireCccd: false,
  })

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      { error: 'Thông tin nhập trên màn hình tủ chưa hợp lệ.', fieldErrors },
      { status: 400 }
    )
  }

  const draft = await prisma.kioskSendDraft.create({
    data: {
      lockerId: body.lockerId || 'sunrise',
      declaredValue,
      senderName,
      senderPhone,
      receiverName,
      receiverPhone,
    },
  })

  const otp = await createOtpChallenge({
    purpose: 'KIOSK_SEND',
    target: senderPhone,
    metadata: { draftId: draft.id },
  })

  await prisma.kioskSendDraft.update({
    where: { id: draft.id },
    data: { otpChallengeId: otp.challengeId },
  })

  const quote = calculateQuote({ declaredValue, parcelSize: 'M', weightKg: 1.2, payer: 'sender' })

  return NextResponse.json(
    {
      ok: true,
      draftId: draft.id,
      ...otp,
      quote,
    },
    { status: 201 }
  )
}
