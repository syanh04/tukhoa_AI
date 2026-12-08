import { cookies } from 'next/headers'
import type { User } from '@prisma/client'
import { prisma } from './prisma'
import { generateToken } from './crypto'

export const SESSION_COOKIE_NAME = 'sl_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

export async function createUserSession(userId: string) {
  const token = generateToken(24)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)

  await prisma.authSession.create({
    data: { token, userId, expiresAt },
  })

  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  })

  return { token, expiresAt }
}

export async function clearUserSession() {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (token) {
    await prisma.authSession.deleteMany({ where: { token } })
  }
  cookieStore.delete(SESSION_COOKIE_NAME)
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null

  const session = await prisma.authSession.findUnique({
    where: { token },
    include: { user: true },
  })

  if (!session) return null
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.authSession.delete({ where: { id: session.id } }).catch(() => {})
    return null
  }

  return session.user
}

/**
 * Trả về user đã đăng nhập nếu có; nếu đang xem thử trực tiếp màn hình thành viên
 * chưa đăng nhập thì dùng tài khoản thành viên mẫu (Trần Thị Lan) để giao diện luôn hoạt động mượt.
 */
export async function getEffectiveUser(): Promise<{ user: User | null; authenticated: boolean }> {
  const current = await getCurrentUser()
  if (current) return { user: current, authenticated: true }

  const demoMember = await prisma.user.findUnique({ where: { phone: '0901234118' } })
  return { user: demoMember, authenticated: false }
}

export function serializeUser(user: User) {
  const tierLabels: Record<string, string> = {
    SILVER: 'Thành viên Bạc',
    GOLD: 'Thành viên Vàng',
    DIAMOND: 'Thành viên Kim cương',
  }
  return {
    id: user.id,
    fullName: user.fullName,
    firstName: user.firstName,
    phone: user.phone,
    email: user.email,
    cccd: user.cccd,
    address: user.address,
    city: user.city,
    ward: user.ward,
    role: user.role,
    phoneVerified: user.phoneVerified,
    tier: user.tier,
    tierLabel: tierLabels[user.tier] ?? 'Thành viên Bạc',
    completedOrders: user.completedOrders,
    greenPoints: user.greenPoints,
    co2SavedGrams: user.co2SavedGrams,
    largeType: user.largeType,
    childrenMode: user.childrenMode,
    duressEnabled: user.duressEnabled,
  }
}
