import { NextRequest, NextResponse } from 'next/server'
import { advanceOrderTracking, getTrackingSnapshot } from '@/lib/server/lockers'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const snapshot = await getTrackingSnapshot(orderId)
  if (!snapshot) {
    return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
  }
  return NextResponse.json(snapshot)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  const action = new URL(req.url).searchParams.get('action')

  if (action === 'advance') {
    const data = await advanceOrderTracking(orderId)
    if (!data) {
      return NextResponse.json({ error: 'Không tìm thấy đơn hàng.' }, { status: 404 })
    }
    return NextResponse.json(data)
  }

  return NextResponse.json({ error: 'Hành động không hợp lệ.' }, { status: 400 })
}
