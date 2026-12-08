import { NextRequest, NextResponse } from 'next/server'
import {
  getVerificationSnapshot,
  transitionVerification,
  type VerificationAction,
} from '@/lib/server/verification'

const VALID_ACTIONS = new Set<VerificationAction>([
  'confirm-order-code',
  'verify-otp',
  'resend-otp',
  'scan-id',
  'verify-pin',
])

export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get('orderId') ?? 'TL-2058'
  const snapshot = await getVerificationSnapshot(orderId)
  if (!snapshot) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng cần xác minh.' }, { status: 404 })
  }
  return NextResponse.json(snapshot)
}

export async function POST(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get('orderId') ?? 'TL-2058'
  const body = (await request.json().catch(() => null)) as {
    action?: string
    value?: string
  } | null

  if (!body?.action || !VALID_ACTIONS.has(body.action as VerificationAction)) {
    return NextResponse.json({ error: 'Thao tác xác minh không hợp lệ.' }, { status: 400 })
  }

  const result = await transitionVerification(
    orderId,
    body.action as VerificationAction,
    typeof body.value === 'string' ? body.value : ''
  )
  if (!result) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng cần xác minh.' }, { status: 404 })
  }

  return NextResponse.json(
    {
      ...result.snapshot,
      ...(result.error ? { error: result.error } : {}),
    },
    { status: result.statusCode }
  )
}
