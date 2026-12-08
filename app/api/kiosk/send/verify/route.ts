import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { createOtpChallenge, resendOtpChallenge, verifyOtpChallenge } from '@/lib/server/otp'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    draftId?: string
    challengeId?: string
    action?: 'verify' | 'resend' | 'init-demo'
    code?: string
  } | null

  if (!body) {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 400 })
  }

  if (body.action === 'init-demo') {
    const draft = await prisma.kioskSendDraft.create({
      data: {
        lockerId: 'sunrise',
        declaredValue: 3_200_000,
        senderName: 'Nguyễn Văn An',
        senderPhone: '0901234118',
        receiverName: 'Trần Thị Lan',
        receiverPhone: '0987654214',
      },
    })
    const otp = await createOtpChallenge({
      purpose: 'KIOSK_SEND',
      target: draft.senderPhone,
      metadata: { draftId: draft.id },
    })
    await prisma.kioskSendDraft.update({
      where: { id: draft.id },
      data: { otpChallengeId: otp.challengeId },
    })
    return NextResponse.json({ ok: true, draftId: draft.id, ...otp })
  }

  let challengeId = body.challengeId ?? ''
  if (!challengeId && body.draftId) {
    const draft = await prisma.kioskSendDraft.findUnique({ where: { id: body.draftId } })
    challengeId = draft?.otpChallengeId ?? ''
  }

  if (!challengeId) {
    return NextResponse.json({ error: 'Thiếu mã phiên OTP của tủ.' }, { status: 400 })
  }

  if (body.action === 'resend') {
    const res = await resendOtpChallenge(challengeId)
    return NextResponse.json(res, { status: res.statusCode })
  }

  const verified = await verifyOtpChallenge(challengeId, body.code ?? '')
  if (!verified.ok) {
    return NextResponse.json(verified, { status: verified.statusCode })
  }

  const draftId = body.draftId || (typeof verified.metadata.draftId === 'string' ? verified.metadata.draftId : null)
  if (draftId) {
    await prisma.kioskSendDraft.update({
      where: { id: draftId },
      data: { phoneVerified: true },
    })
  }

  return NextResponse.json({ ok: true, verified: true, draftId })
}
