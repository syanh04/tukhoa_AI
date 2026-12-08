import { NextRequest, NextResponse } from 'next/server'
import { completeReceivePaymentAndOpen } from '@/lib/server/verification'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const body = (await request.json().catch(() => null)) as { method?: string } | null
  const method = body?.method === 'card' ? 'card' : 'wallet'

  const result = await completeReceivePaymentAndOpen(orderId, method)
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode })
  }

  return NextResponse.json({ ok: true, verification: result.snapshot })
}
