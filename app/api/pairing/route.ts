import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { generateMatchNumber, generateSessionCode } from '@/lib/server/crypto'
import { recordAuditLog } from '@/lib/server/audit'

const CELL_STATE_VI: Record<string, string> = {
  AVAILABLE: 'Trống',
  RESERVED: 'Đang giữ',
  OCCUPIED: 'Có hàng',
  OPENING: 'Đang mở',
  FAULT: 'Lỗi',
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')?.trim().toUpperCase()
  const now = Date.now()

  let session = code
    ? await prisma.devicePairingSession.findUnique({
        where: { sessionCode: code },
        include: { user: true },
      })
    : await prisma.devicePairingSession.findFirst({
        orderBy: { createdAt: 'desc' },
        include: { user: true },
      })

  if (!session) {
    session = await prisma.devicePairingSession.create({
      data: {
        sessionCode: generateSessionCode(),
        matchNumber: generateMatchNumber(),
        lockerId: 'sunrise',
        lockerName: 'Sunrise A12',
        status: 'PENDING',
        expiresAt: new Date(now + 120_000),
      },
      include: { user: true },
    })
  } else if (session.status === 'PENDING' && session.expiresAt.getTime() <= now) {
    // Tự gia hạn nhẹ nếu người dùng vừa mở lại phiên demo đã cũ quá hạn, trừ khi bị từ chối
    session = await prisma.devicePairingSession.update({
      where: { id: session.id },
      data: { expiresAt: new Date(now + 120_000) },
      include: { user: true },
    })
  }

  const cells = await prisma.lockerCell.findMany({
    where: { lockerId: session.lockerId, compartmentType: 'STANDARD' },
    orderBy: { code: 'asc' },
    take: 24,
  })

  const events = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 6,
  })

  return NextResponse.json({
    session: {
      id: session.id,
      sessionCode: session.sessionCode,
      matchNumber: session.matchNumber,
      lockerId: session.lockerId,
      lockerName: session.lockerName,
      status: session.status,
      expiresAt: session.expiresAt.getTime(),
      confirmedAt: session.confirmedAt ? session.confirmedAt.toISOString() : null,
      pairedMemberName: session.user?.fullName ?? null,
    },
    cells: cells.map((c) => ({
      id: c.code,
      state: CELL_STATE_VI[c.state] ?? 'Trống',
    })),
    events: events.map((ev) => ({
      id: ev.id,
      time: new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(ev.createdAt),
      message: ev.message,
    })),
  })
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { lockerId?: string } | null
  const lockerId = body?.lockerId || 'sunrise'
  const locker = await prisma.locker.findUnique({ where: { id: lockerId } })

  let sessionCode = generateSessionCode()
  while (await prisma.devicePairingSession.findUnique({ where: { sessionCode } })) {
    sessionCode = generateSessionCode()
  }

  const session = await prisma.devicePairingSession.create({
    data: {
      sessionCode,
      matchNumber: generateMatchNumber(),
      lockerId: locker?.id ?? 'sunrise',
      lockerName: locker?.name ?? 'Sunrise A12',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 2 * 60_000),
    },
  })

  await recordAuditLog({
    category: 'PAIRING',
    actor: `Tủ ${session.lockerName}`,
    targetId: session.sessionCode,
    message: `Tạo phiên ghép đôi ${session.sessionCode} (số khớp ${session.matchNumber}) tại tủ ${session.lockerName}`,
  })

  return NextResponse.json(
    {
      ok: true,
      session: {
        id: session.id,
        sessionCode: session.sessionCode,
        matchNumber: session.matchNumber,
        lockerId: session.lockerId,
        lockerName: session.lockerName,
        status: session.status,
        expiresAt: session.expiresAt.getTime(),
      },
    },
    { status: 201 }
  )
}
