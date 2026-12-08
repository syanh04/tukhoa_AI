import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { recordAuditLog } from '@/lib/server/audit'

const DECISION_MAP = {
  APPROVE: { riskDecision: 'APPROVED', status: 'READY_FOR_PICKUP', label: 'Duyệt cho phép lưu thông' },
  HOLD: { riskDecision: 'HELD', status: 'HELD', label: 'Giữ lại để xác minh thêm' },
  REJECT: { riskDecision: 'REJECTED', status: 'REJECTED', label: 'Từ chối vận chuyển' },
} as const

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const code = orderId.trim().toUpperCase()
  const body = (await request.json().catch(() => null)) as { decision?: string } | null

  const decisionKey = body?.decision?.toUpperCase() as keyof typeof DECISION_MAP | undefined
  if (!decisionKey || !DECISION_MAP[decisionKey]) {
    return NextResponse.json({ error: 'Quyết định không hợp lệ (APPROVE | HOLD | REJECT).' }, { status: 400 })
  }

  const order = await prisma.order.findUnique({ where: { code } })
  if (!order) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }

  const spec = DECISION_MAP[decisionKey]
  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      riskDecision: spec.riskDecision,
      status: spec.status,
    },
  })

  await recordAuditLog({
    category: 'RISK',
    severity: decisionKey === 'REJECT' ? 'WARNING' : 'INFO',
    actor: 'Quản lý vận hành · Cấp 3',
    targetId: order.code,
    message: `Xử lý rủi ro đơn ${order.code}: ${spec.label}`,
  })

  return NextResponse.json({
    ok: true,
    orderCode: updated.code,
    riskDecision: updated.riskDecision,
    status: updated.status,
  })
}
