import { NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'

export async function GET() {
  const { user } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 })
  }

  const orders = await prisma.order.findMany({
    where: {
      OR: [{ userId: user.id }, { senderPhone: user.phone }, { receiverPhone: user.phone }],
    },
    orderBy: { createdAt: 'desc' },
    take: 8,
  })

  const totalCo2Grams = Math.max(
    user.co2SavedGrams,
    orders.reduce((sum, o) => sum + o.co2SavedGrams, 0)
  )
  const targetOrders = 12
  const currentOrders = Math.min(targetOrders, Math.max(user.greenPoints, orders.length))

  return NextResponse.json({
    co2SavedKg: Number((totalCo2Grams / 1000).toFixed(1)),
    equivalentKm: Math.round((totalCo2Grams / 1000) * 5.6),
    badgeName: 'Huy hiệu Người gửi xanh',
    currentOrders,
    targetOrders,
    remainingOrders: Math.max(0, targetOrders - currentOrders),
    progressPct: Math.min(100, Math.round((currentOrders / targetOrders) * 100)),
    recentOrders: orders.map((o) => ({
      id: `#${o.code}`,
      label: o.co2Label,
      saved: `${(o.co2SavedGrams / 1000).toFixed(1).replace('.', ',')} kg CO₂`,
    })),
  })
}
