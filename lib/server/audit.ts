import { prisma } from './prisma'

export async function recordAuditLog(params: {
  category: 'ORDER' | 'LOCKER' | 'SECURITY' | 'EMERGENCY' | 'RISK' | 'PAIRING' | 'PAYMENT' | 'DURESS'
  severity?: 'INFO' | 'WARNING' | 'CRITICAL'
  actor: string
  targetId?: string
  message: string
  metadata?: Record<string, unknown>
}) {
  try {
    await prisma.auditLog.create({
      data: {
        category: params.category,
        severity: params.severity ?? 'INFO',
        actor: params.actor,
        targetId: params.targetId,
        message: params.message,
        metadata: params.metadata ? JSON.stringify(params.metadata) : null,
      },
    })
  } catch (error) {
    console.error('[audit] Không ghi được nhật ký:', error)
  }
}
