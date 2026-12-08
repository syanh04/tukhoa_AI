import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { recordAuditLog } from '@/lib/server/audit'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const share = await prisma.shareLink.findUnique({ where: { id } })
  if (!share) {
    return NextResponse.json({ error: 'Không tìm thấy liên kết chia sẻ.' }, { status: 404 })
  }

  await prisma.shareLink.update({
    where: { id: share.id },
    data: { status: 'REVOKED' },
  })

  await recordAuditLog({
    category: 'SECURITY',
    actor: 'Người dùng',
    targetId: share.code,
    message: `Đã thu hồi liên kết chia sẻ mở tủ ${share.code} (${share.recipientName})`,
  })

  return NextResponse.json({ ok: true, revokedId: share.id })
}
