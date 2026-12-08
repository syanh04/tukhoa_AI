import { NextResponse } from 'next/server'
import { getCurrentUser, serializeUser } from '@/lib/server/auth'

export async function GET() {
  const user = await getCurrentUser()
  return NextResponse.json({
    authenticated: Boolean(user),
    user: user ? serializeUser(user) : null,
  })
}
