import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { recordAuditLog } from '@/lib/server/audit'

const ALLOWED_STATES = new Set(['AVAILABLE', 'RESERVED', 'OCCUPIED', 'OPENING', 'FAULT'])

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ cellId: string }> }
) {
  const { cellId } = await params
  const body = (await request.json().catch(() => null)) as { state?: string } | null
  const nextState = body?.state?.toUpperCase() ?? ''

  if (!ALLOWED_STATES.has(nextState)) {
    return NextResponse.json({ error: 'Trạng thái ngăn không hợp lệ.' }, { status: 400 })
  }

  const cell = await prisma.lockerCell.findUnique({ where: { id: cellId } })
  if (!cell) {
    return NextResponse.json({ error: 'Không tìm thấy ngăn tủ.' }, { status: 404 })
  }

  const updated = await prisma.lockerCell.update({
    where: { id: cell.id },
    data: {
      state: nextState,
      ...(nextState === 'AVAILABLE' ? { currentOrderId: null } : {}),
    },
  })

  await recordAuditLog({
    category: 'LOCKER',
    actor: 'Quản lý vận hành · Cấp 3',
    targetId: updated.code,
    message: `Cập nhật trạng thái ngăn ${updated.code} sang ${nextState}`,
  })

  return NextResponse.json({ ok: true, cell: updated })
}
