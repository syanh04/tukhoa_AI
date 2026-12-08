import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'

export async function GET(request: NextRequest) {
  const lockerId = request.nextUrl.searchParams.get('lockerId') || 'sunrise'
  const recordSample = request.nextUrl.searchParams.get('sample') === '1'

  if (recordSample) {
    const nextTemp = Number((4.1 + Math.random() * 0.5).toFixed(1))
    const timeLabel = new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date())

    await prisma.temperatureLog.create({
      data: {
        lockerId,
        degrees: nextTemp,
        timeLabel,
      },
    })
  }

  const [coldAvailable, standardAvailable, logs] = await Promise.all([
    prisma.lockerCell.count({
      where: { lockerId, compartmentType: 'COLD', state: 'AVAILABLE' },
    }),
    prisma.lockerCell.count({
      where: { lockerId, compartmentType: 'STANDARD', state: 'AVAILABLE' },
    }),
    prisma.temperatureLog.findMany({
      where: { lockerId },
      orderBy: { recordedAt: 'desc' },
      take: 6,
    }),
  ])

  const ordered = logs.slice().reverse()
  const currentTemperature = ordered[ordered.length - 1]?.degrees ?? 4.4

  return NextResponse.json({
    lockerId,
    coldAvailable,
    standardAvailable,
    currentTemperature,
    stable: currentTemperature >= 2 && currentTemperature <= 8,
    logs: ordered.map((l) => ({
      id: l.id,
      time: l.timeLabel,
      degrees: l.degrees,
    })),
  })
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    lockerId?: string
    compartmentType?: 'COLD' | 'STANDARD'
  } | null

  const lockerId = body?.lockerId || 'sunrise'
  const compartmentType = body?.compartmentType === 'STANDARD' ? 'STANDARD' : 'COLD'
  const available = await prisma.lockerCell.count({
    where: { lockerId, compartmentType, state: 'AVAILABLE' },
  })

  if (available === 0) {
    return NextResponse.json(
      { error: `Hiện đã hết ngăn ${compartmentType === 'COLD' ? 'mát 2–8°C' : 'thường'} tại tủ này.` },
      { status: 409 }
    )
  }

  return NextResponse.json({
    ok: true,
    lockerId,
    compartmentType,
    available,
    surchargeVnd: compartmentType === 'COLD' ? 8_000 : 0,
  })
}
