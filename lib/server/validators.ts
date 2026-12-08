export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('84') && digits.length === 11) {
    return `0${digits.slice(2)}`
  }
  return digits
}

export function formatPhone(raw: string): string {
  const digits = normalizePhone(raw)
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }
  return raw.trim()
}

export function maskPhone(raw: string): string {
  const digits = normalizePhone(raw)
  if (digits.length < 7) return '09xx xxx xxx'
  return `${digits.slice(0, 4)} ••• ${digits.slice(-3)}`
}

export function maskPhoneShort(raw: string): string {
  const digits = normalizePhone(raw)
  if (digits.length < 7) return '09xx xxx xxx'
  return `${digits.slice(0, 2)}xx xxx ${digits.slice(-3)}`
}

export function maskName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  if (parts.length <= 1) return fullName
  const last = parts[parts.length - 1]
  return `${parts.slice(0, -1).join(' ')} ${last.charAt(0)}***`
}

export function isValidVnPhone(raw: string): boolean {
  const digits = normalizePhone(raw)
  return /^(03|05|07|08|09)\d{8}$/.test(digits)
}

export function detectVnCarrier(raw: string): string {
  const digits = normalizePhone(raw)
  const prefix = digits.slice(0, 3)
  if (['032', '033', '034', '035', '036', '037', '038', '039', '086', '096', '097', '098'].includes(prefix)) {
    return 'Viettel'
  }
  if (['070', '076', '077', '078', '079', '089', '090', '093'].includes(prefix)) {
    return 'MobiFone'
  }
  if (['081', '082', '083', '084', '085', '088', '091', '094'].includes(prefix)) {
    return 'VinaPhone'
  }
  if (['052', '056', '058', '092'].includes(prefix)) {
    return 'Vietnamobile'
  }
  return 'Di động VN'
}

export function isValidFullName(raw: string): boolean {
  const parts = raw.trim().split(/\s+/).filter(Boolean)
  return parts.length >= 2 && raw.trim().length >= 4
}

export function isValidCccd(raw: string): boolean {
  const digits = raw.replace(/\D/g, '')
  return /^\d{12}$/.test(digits)
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim())
}

export function parseVnd(raw: string | number): number {
  if (typeof raw === 'number') return Math.max(0, Math.round(raw))
  const digits = raw.replace(/\D/g, '')
  if (!digits) return 0
  return Math.max(0, Number.parseInt(digits, 10))
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`
}

export function extractFirstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  return parts[parts.length - 1] || fullName.trim() || 'Bạn'
}
