import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { calculateQuote } from '@/lib/server/pricing'
import { maskPhone } from '@/lib/server/validators'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ draftId: string }> }
) {
  const { draftId } = await params
  const draft = await prisma.kioskSendDraft.findUnique({ where: { id: draftId } })
  if (!draft) {
    return NextResponse.json({ error: 'Không tìm thấy phiên gửi hàng tại tủ.' }, { status: 404 })
  }

  const challenge = draft.otpChallengeId
    ? await prisma.phoneOtpChallenge.findUnique({ where: { id: draft.otpChallengeId } })
    : null

  const quote = calculateQuote({
    declaredValue: draft.declaredValue,
    parcelSize: 'M',
    weightKg: 1.2,
    payer: 'sender',
  })

  return NextResponse.json({
    draft: {
      id: draft.id,
      lockerId: draft.lockerId,
      declaredValue: draft.declaredValue,
      senderName: draft.senderName,
      senderPhone: draft.senderPhone,
      senderPhoneMasked: maskPhone(draft.senderPhone),
      receiverName: draft.receiverName,
      receiverPhone: draft.receiverPhone,
      receiverPhoneMasked: maskPhone(draft.receiverPhone),
      phoneVerified: draft.phoneVerified,
      completedOrderCode: draft.completedOrderCode,
    },
    challenge: challenge
      ? {
          challengeId: challenge.id,
          expiresAt: challenge.expiresAt.getTime(),
          resendAvailableAt: challenge.resendAvailableAt.getTime(),
          lockedUntil: challenge.lockedUntil ? challenge.lockedUntil.getTime() : 0,
          attemptsRemaining: Math.max(0, 3 - challenge.failedAttempts),
          simulatedOtp: challenge.code,
        }
      : null,
    quote,
  })
}
