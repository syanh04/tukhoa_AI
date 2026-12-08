import { NextRequest, NextResponse } from 'next/server'
import { estimateParcelByAi, type IntlCountryCode, type ServiceMode } from '@/lib/server/pricing'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    itemCategory?: string
    photoName?: string
    fileSizeBytes?: number
    itemName?: string
    serviceMode?: ServiceMode
    intlCountry?: IntlCountryCode
  } | null

  const estimate = estimateParcelByAi({
    itemCategory: body?.itemCategory ?? 'Quần áo',
    photoName: body?.photoName,
    fileSizeBytes: typeof body?.fileSizeBytes === 'number' ? body.fileSizeBytes : undefined,
    itemName: body?.itemName,
    serviceMode: body?.serviceMode,
    intlCountry: body?.intlCountry,
  })

  return NextResponse.json(estimate)
}
