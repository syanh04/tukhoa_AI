import { NextRequest, NextResponse } from 'next/server'
import { getLockersSnapshot, selectLockerById } from '@/lib/server/lockers'

export async function GET(request: NextRequest) {
  const city = request.nextUrl.searchParams.get('city') ?? undefined
  const snapshot = await getLockersSnapshot(city)
  return NextResponse.json(snapshot)
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    lockerId?: string
    city?: string
  } | null
  if (!body?.lockerId || typeof body.lockerId !== 'string') {
    return NextResponse.json({ error: 'Vui lòng cung cấp mã tủ (lockerId).' }, { status: 400 })
  }

  const snapshot = await selectLockerById(body.lockerId, body.city)
  if (!snapshot) {
    return NextResponse.json({ error: 'Không tìm thấy trạm tủ.' }, { status: 404 })
  }

  return NextResponse.json(snapshot)
}
