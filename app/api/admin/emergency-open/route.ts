import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { recordAuditLog } from '@/lib/server/audit'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    reason?: string
    cellCode?: string
    lockerId?: string
  } | null

  const reason = (body?.reason ?? '').trim()
  if (reason.length < 5) {
    return NextResponse.json(
      { error: 'Bắt buộc nhập lý do mở ngăn khẩn cấp (ít nhất 5 ký tự).' },
      { status: 400 }
    )
  }

  const lockerId = body?.lockerId || 'sunrise'
  const cellCode = (body?.cellCode || 'A01').trim().toUpperCase()

  const cell = await prisma.lockerCell.findFirst({
    where: { lockerId, code: cellCode },
  })

  if (!cell) {
    return NextResponse.json({ error: `Không tìm thấy ngăn ${cellCode} tại tủ này.` }, { status: 404 })
  }

  const updated = await prisma.lockerCell.update({
    where: { id: cell.id },
    data: { state: 'OPENING' },
  })

  await recordAuditLog({
    category: 'EMERGENCY',
    severity: 'CRITICAL',
    actor: 'Quản lý vận hành · Cấp 3',
    targetId: `${lockerId.toUpperCase()}:${updated.code}`,
    message: `MỞ NGĂN KHẨN CẤP ngăn ${updated.code} · Lý do: ${reason}`,
  })

  return NextResponse.json({
    ok: true,
    cell: {
      id: updated.id,
      code: updated.code,
      state: 'Đang mở',
      rawState: updated.state,
    },
    message: `Đã gửi lệnh mở ngăn khẩn cấp ${updated.code} và ghi nhật ký bảo mật.`,
  })
}
