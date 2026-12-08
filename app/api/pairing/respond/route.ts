import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'
import { recordAuditLog } from '@/lib/server/audit'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    sessionCode?: string
    decision?: 'approve' | 'reject'
  } | null

  const decision = body?.decision === 'reject' ? 'REJECTED' : 'APPROVED'
  const { user } = await getEffectiveUser()

  const session = body?.sessionCode
    ? await prisma.devicePairingSession.findUnique({
        where: { sessionCode: body.sessionCode.trim().toUpperCase() },
      })
    : await prisma.devicePairingSession.findFirst({
        orderBy: { createdAt: 'desc' },
      })

  if (!session) {
    return NextResponse.json({ error: 'Không tìm thấy phiên ghép đôi.' }, { status: 404 })
  }

  const updated = await prisma.devicePairingSession.update({
    where: { id: session.id },
    data: {
      status: decision,
      userId: decision === 'APPROVED' ? user?.id ?? null : null,
      confirmedAt: new Date(),
    },
    include: { user: true },
  })

  await recordAuditLog({
    category: 'PAIRING',
    severity: decision === 'REJECTED' ? 'WARNING' : 'INFO',
    actor: user?.fullName ?? 'Thành viên',
    targetId: updated.sessionCode,
    message:
      decision === 'APPROVED'
        ? `Xác nhận ghép đôi phiên ${updated.sessionCode} (số khớp ${updated.matchNumber}) tại tủ ${updated.lockerName}`
        : `Từ chối yêu cầu đăng nhập tủ ${updated.lockerName} (phiên ${updated.sessionCode})`,
  })

  return NextResponse.json({
    ok: true,
    session: {
      sessionCode: updated.sessionCode,
      matchNumber: updated.matchNumber,
      lockerName: updated.lockerName,
      status: updated.status,
      pairedMemberName: updated.user?.fullName ?? null,
    },
  })
}
