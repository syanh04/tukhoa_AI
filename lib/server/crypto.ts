import crypto from 'crypto'

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(value, salt, 32).toString('hex')
  return `${salt}:${derived}`
}

export function verifySecret(value: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(':')) return false
  const [salt, expectedHex] = stored.split(':')
  if (!salt || !expectedHex) return false
  const derived = crypto.scryptSync(value, salt, 32)
  const expected = Buffer.from(expectedHex, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000))
}

export function generateToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex')
}

export function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 4; i++) {
    out += chars[crypto.randomInt(0, chars.length)]
  }
  return out
}

export function generateMatchNumber(): string {
  return String(crypto.randomInt(10, 100))
}

export function generateShareCode(prefix = 'SL'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''
  for (let i = 0; i < 4; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)]
  }
  return `${prefix}-${suffix}`
}
