import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser, serializeUser } from '@/lib/server/auth'

export async function GET() {
  const { user, authenticated } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 })
  }

  const vouchers = await prisma.voucher.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'asc' },
  })

  const nextTierTarget = user.tier === 'SILVER' ? 15 : user.tier === 'GOLD' ? 30 : 50
  const nextTierName = user.tier === 'SILVER' ? 'Vàng' : user.tier === 'GOLD' ? 'Kim cương' : 'Kim cương VIP'
  const progressPct = Math.min(100, Math.round((user.completedOrders / nextTierTarget) * 100))

  return NextResponse.json({
    authenticated,
    member: serializeUser(user),
    nextTierName,
    nextTierTarget,
    remainingOrders: Math.max(0, nextTierTarget - user.completedOrders),
    progressPct,
    vouchers,
  })
}

export async function POST(request: NextRequest) {
  const { user } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy tài khoản.' }, { status: 404 })
  }

  const body = (await request.json().catch(() => null)) as { voucherCode?: string } | null
  if (!body?.voucherCode) {
    return NextResponse.json({ error: 'Thiếu mã voucher.' }, { status: 400 })
  }

  const voucher = await prisma.voucher.findFirst({
    where: { code: body.voucherCode, userId: user.id },
  })
  if (!voucher) {
    return NextResponse.json({ error: 'Voucher không tồn tại.' }, { status: 404 })
  }
  if (voucher.status === 'USED') {
    return NextResponse.json({ error: 'Voucher này đã được sử dụng.' }, { status: 400 })
  }

  await prisma.$transaction([
    prisma.voucher.updateMany({
      where: { userId: user.id, status: 'ACTIVE' },
      data: { status: 'AVAILABLE', expiryLabel: 'Sẵn sàng sử dụng' },
    }),
    prisma.voucher.update({
      where: { id: voucher.id },
      data: { status: 'ACTIVE', expiryLabel: 'Đang dùng' },
    }),
  ])

  const vouchers = await prisma.voucher.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'asc' },
  })

  return NextResponse.json({ ok: true, activeVoucherCode: voucher.code, vouchers })
}
