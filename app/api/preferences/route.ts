import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getEffectiveUser } from '@/lib/server/auth'

export async function GET() {
  const { user } = await getEffectiveUser()
  return NextResponse.json({
    largeType: user?.largeType ?? false,
    childrenMode: user?.childrenMode ?? false,
  })
}

export async function PUT(request: NextRequest) {
  const { user } = await getEffectiveUser()
  if (!user) {
    return NextResponse.json({ error: 'Không tìm thấy cấu hình người dùng.' }, { status: 404 })
  }

  const body = (await request.json().catch(() => null)) as {
    largeType?: boolean
    childrenMode?: boolean
  } | null

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      ...(typeof body?.largeType === 'boolean' ? { largeType: body.largeType } : {}),
      ...(typeof body?.childrenMode === 'boolean' ? { childrenMode: body.childrenMode } : {}),
    },
  })

  return NextResponse.json({
    ok: true,
    largeType: updated.largeType,
    childrenMode: updated.childrenMode,
  })
}
