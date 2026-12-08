import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import {
  calculateQuote,
  type CompartmentType,
  type HomeDirection,
  type HomeTimeSlot,
  type IntlCountryCode,
  type IntlSpeed,
  type IntlTaxTerm,
  type ParcelSize,
  type ServiceMode,
} from '@/lib/server/pricing'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    serviceMode?: ServiceMode
    declaredValue?: number
    parcelSize?: ParcelSize
    weightKg?: number
    compartmentType?: CompartmentType
    payer?: 'sender' | 'receiver'
    fragile?: boolean
    homeDirection?: HomeDirection
    homeTimeSlot?: HomeTimeSlot
    coldChain?: boolean
    intlCountry?: IntlCountryCode
    intlSpeed?: IntlSpeed
    intlTaxTerm?: IntlTaxTerm
    exportPacking?: boolean
    voucherCode?: string | null
  } | null

  if (!body) {
    return NextResponse.json({ error: 'Thiếu dữ liệu tính phí.' }, { status: 400 })
  }

  const voucher = body.voucherCode
    ? await prisma.voucher.findFirst({
        where: { code: body.voucherCode, status: { in: ['ACTIVE', 'AVAILABLE'] } },
      })
    : null

  const serviceMode: ServiceMode =
    body.serviceMode === 'HOME' || body.serviceMode === 'INTERNATIONAL'
      ? body.serviceMode
      : 'LOCKER'

  const quote = calculateQuote({
    serviceMode,
    declaredValue: Number(body.declaredValue ?? 0),
    parcelSize: body.parcelSize ?? 'M',
    weightKg: typeof body.weightKg === 'number' ? body.weightKg : 1.2,
    compartmentType: body.compartmentType ?? 'STANDARD',
    payer: body.payer === 'receiver' ? 'receiver' : 'sender',
    fragile: Boolean(body.fragile),
    homeDirection: body.homeDirection,
    homeTimeSlot: body.homeTimeSlot,
    coldChain: Boolean(body.coldChain),
    intlCountry: body.intlCountry,
    intlSpeed: body.intlSpeed,
    intlTaxTerm: body.intlTaxTerm,
    exportPacking: Boolean(body.exportPacking),
    voucher,
  })

  return NextResponse.json(quote)
}
