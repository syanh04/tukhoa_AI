import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { getCurrentUser } from '@/lib/server/auth'
import { createSmartOrder } from '@/lib/server/orders'
import { parseVnd } from '@/lib/server/validators'
import type {
  CompartmentType,
  HomeDirection,
  HomeTimeSlot,
  IntlCountryCode,
  IntlSpeed,
  IntlTaxTerm,
  ParcelSize,
  ServiceMode,
} from '@/lib/server/pricing'

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get('status')
  const limit = Math.min(50, Math.max(1, Number(request.nextUrl.searchParams.get('limit') ?? 20)))

  const orders = await prisma.order.findMany({
    where: status ? { status } : undefined,
    include: { originLocker: true, destLocker: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  return NextResponse.json({ orders })
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) {
    return NextResponse.json({ error: 'Dữ liệu tạo đơn không hợp lệ.' }, { status: 400 })
  }

  const currentUser = await getCurrentUser()
  const serviceMode: ServiceMode =
    body.serviceMode === 'HOME' || body.serviceMode === 'INTERNATIONAL'
      ? body.serviceMode
      : 'LOCKER'

  const result = await createSmartOrder({
    userId: currentUser?.id ?? null,
    channel: body.channel === 'KIOSK' ? 'KIOSK' : 'APP',
    serviceMode,
    declaredValue: parseVnd(
      typeof body.declaredValue === 'number' || typeof body.declaredValue === 'string'
        ? body.declaredValue
        : 3_200_000
    ),
    itemName: typeof body.itemName === 'string' ? body.itemName : undefined,
    itemCategory: typeof body.itemCategory === 'string' ? body.itemCategory : 'Quần áo',
    compartmentType: body.compartmentType === 'COLD' ? ('COLD' as CompartmentType) : 'STANDARD',
    parcelSize: (['S', 'M', 'L'].includes(String(body.parcelSize))
      ? String(body.parcelSize)
      : 'M') as ParcelSize,
    estimatedWeightKg: typeof body.estimatedWeightKg === 'number' ? body.estimatedWeightKg : undefined,
    photoName: typeof body.photoName === 'string' ? body.photoName : undefined,
    pledgeAccepted: body.pledgeAccepted !== false,
    fragile: Boolean(body.fragile),
    homeDirection: typeof body.homeDirection === 'string' ? (body.homeDirection as HomeDirection) : undefined,
    homeTimeSlot: typeof body.homeTimeSlot === 'string' ? (body.homeTimeSlot as HomeTimeSlot) : undefined,
    coldChain: Boolean(body.coldChain),
    fallbackToLocker: body.fallbackToLocker !== false,
    intlCountry: typeof body.intlCountry === 'string' ? (body.intlCountry as IntlCountryCode) : undefined,
    intlSpeed: body.intlSpeed === 'EXPRESS' ? ('EXPRESS' as IntlSpeed) : 'STANDARD',
    intlTaxTerm: body.intlTaxTerm === 'DDU' ? ('DDU' as IntlTaxTerm) : 'DDP',
    intlPostalCode: typeof body.intlPostalCode === 'string' ? body.intlPostalCode : undefined,
    intlItemEn: typeof body.intlItemEn === 'string' ? body.intlItemEn : undefined,
    exportPacking: Boolean(body.exportPacking),
    senderName: typeof body.senderName === 'string' ? body.senderName : '',
    senderPhone: typeof body.senderPhone === 'string' ? body.senderPhone : '',
    senderCccd: typeof body.senderCccd === 'string' ? body.senderCccd : undefined,
    senderAddress: typeof body.senderAddress === 'string' ? body.senderAddress : undefined,
    senderCity: typeof body.senderCity === 'string' ? body.senderCity : undefined,
    senderWard: typeof body.senderWard === 'string' ? body.senderWard : undefined,
    receiverName: typeof body.receiverName === 'string' ? body.receiverName : '',
    receiverPhone: typeof body.receiverPhone === 'string' ? body.receiverPhone : '',
    receiverCccd: typeof body.receiverCccd === 'string' ? body.receiverCccd : undefined,
    receiverAddress: typeof body.receiverAddress === 'string' ? body.receiverAddress : undefined,
    receiverCity: typeof body.receiverCity === 'string' ? body.receiverCity : undefined,
    receiverWard: typeof body.receiverWard === 'string' ? body.receiverWard : undefined,
    originLockerId: typeof body.originLockerId === 'string' ? body.originLockerId : undefined,
    destLockerId: typeof body.destLockerId === 'string' ? body.destLockerId : undefined,
    preferredCellCode: typeof body.preferredCellCode === 'string' ? body.preferredCellCode : undefined,
    payer: body.payer === 'receiver' ? 'receiver' : 'sender',
    paymentMethod: typeof body.paymentMethod === 'string' ? body.paymentMethod : 'Chuyển khoản QR',
    escrowEnabled: Boolean(body.escrowEnabled),
    voucherCode: typeof body.voucherCode === 'string' ? body.voucherCode : null,
  })

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, fieldErrors: result.fieldErrors },
      { status: result.statusCode }
    )
  }

  return NextResponse.json(
    {
      ok: true,
      order: {
        code: result.order.code,
        status: result.order.status,
        serviceMode: result.order.serviceMode,
        serviceFee: result.order.serviceFee,
        fragile: result.order.fragile,
        serviceDetail: result.order.serviceDetail ? JSON.parse(result.order.serviceDetail) : null,
        declaredValue: result.order.declaredValue,
        securityLevel: result.order.securityLevel,
        itemName: result.order.itemName,
        itemCategory: result.order.itemCategory,
        parcelSize: result.order.parcelSize,
        estimatedWeightKg: result.order.estimatedWeightKg,
        assignedCellCode: result.order.assignedCellCode,
        originLockerName: result.order.originLocker?.name ?? 'Sunrise A12',
        destLockerName: result.order.destLocker?.name ?? 'Sunrise A12',
        payer: result.order.payer,
        paymentStatus: result.order.paymentStatus,
        paymentMethod: result.order.paymentMethod,
        shippingFee: result.order.shippingFee,
        overweightFee: result.order.overweightFee,
        insuranceFee: result.order.insuranceFee,
        discountAmount: result.order.discountAmount,
        totalAmount: result.order.totalAmount,
        escrowEnabled: result.order.escrowEnabled,
        dropQrToken: result.order.dropQrToken,
        dropQrExpiresAt: result.order.dropQrExpiresAt?.toISOString() ?? null,
        pickupDeadlineAt: result.order.pickupDeadlineAt?.toISOString() ?? null,
        estimatedDeliveryLabel: result.order.estimatedDeliveryLabel,
        receiverOtpDemo: result.order.verification?.otpCode ?? null,
      },
      quote: result.quote,
    },
    { status: 201 }
  )
}
