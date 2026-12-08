import { prisma } from './prisma'
import { generateOtp, generateToken } from './crypto'
import { allocateAvailableCell } from './lockers'
import {
  INTL_DESTINATIONS,
  calculateQuote,
  estimateParcelByAi,
  evaluateOrderRisk,
  type CompartmentType,
  type HomeDirection,
  type HomeTimeSlot,
  type IntlCountryCode,
  type IntlSpeed,
  type IntlTaxTerm,
  type ParcelSize,
  type ServiceMode,
} from './pricing'
import { normalizePhone, isValidFullName, isValidVnPhone, isValidCccd } from './validators'
import { recordAuditLog } from './audit'

async function generateUniqueOrderCode(prefix = 'TL'): Promise<string> {
  const latest = await prisma.order.findMany({
    select: { code: true },
  })
  const regex = new RegExp(`^${prefix}-(\\d+)$`)
  const nums = latest
    .map((o) => {
      const m = regex.exec(o.code)
      return m ? Number.parseInt(m[1], 10) : 0
    })
    .filter((n) => n > 0 && n < 6000)

  let nextNum = Math.max(prefix === 'TL' ? 2065 : 1000, ...nums) + 1
  while (await prisma.order.findUnique({ where: { code: `${prefix}-${nextNum}` } })) {
    nextNum += 1
  }
  return `${prefix}-${nextNum}`
}

export type CreateOrderInput = {
  userId?: string | null
  channel: 'APP' | 'KIOSK'
  serviceMode?: ServiceMode
  declaredValue: number
  itemName?: string
  itemCategory?: string
  compartmentType?: CompartmentType
  parcelSize?: ParcelSize
  estimatedWeightKg?: number
  photoName?: string
  pledgeAccepted?: boolean
  fragile?: boolean
  // Tận nhà
  homeDirection?: HomeDirection
  homeTimeSlot?: HomeTimeSlot
  coldChain?: boolean
  fallbackToLocker?: boolean
  // Quốc tế
  intlCountry?: IntlCountryCode
  intlSpeed?: IntlSpeed
  intlTaxTerm?: IntlTaxTerm
  intlPostalCode?: string
  intlItemEn?: string
  exportPacking?: boolean
  // Parties
  senderName: string
  senderPhone: string
  senderCccd?: string
  senderAddress?: string
  senderCity?: string
  senderWard?: string
  receiverName: string
  receiverPhone: string
  receiverCccd?: string
  receiverAddress?: string
  receiverCity?: string
  receiverWard?: string
  originLockerId?: string
  destLockerId?: string
  preferredCellCode?: string
  payer: 'sender' | 'receiver'
  paymentMethod?: string
  escrowEnabled?: boolean
  voucherCode?: string | null
}

function isValidIntlPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15
}

export function validateOrderParties(input: {
  serviceMode?: ServiceMode
  senderName: string
  senderPhone: string
  senderCccd?: string
  receiverName: string
  receiverPhone: string
  receiverCccd?: string
  requireCccd?: boolean
}) {
  const fieldErrors: Record<string, string> = {}
  const isIntl = input.serviceMode === 'INTERNATIONAL'

  if (!isValidFullName(input.senderName)) {
    fieldErrors.senderName = 'Nhập đầy đủ họ và tên người gửi (ít nhất 2 từ)'
  }
  if (!isValidVnPhone(input.senderPhone)) {
    fieldErrors.senderPhone = 'Đầu số không phải di động Việt Nam (10 số)'
  }
  if (input.requireCccd && input.senderCccd && !isValidCccd(input.senderCccd)) {
    const digits = input.senderCccd.replace(/\D/g, '').length
    fieldErrors.senderCccd = `CCCD gồm đúng 12 số (đang ${digits}). Không chấp nhận CMND 9 số cũ.`
  }
  if (!isValidFullName(input.receiverName)) {
    fieldErrors.receiverName = 'Nhập đầy đủ họ và tên người nhận (ít nhất 2 từ)'
  }
  if (isIntl) {
    if (!isValidIntlPhone(input.receiverPhone)) {
      fieldErrors.receiverPhone = 'Nhập số điện thoại quốc tế hợp lệ (8–15 chữ số, ví dụ +81 90 1234 5678)'
    }
  } else if (!isValidVnPhone(input.receiverPhone)) {
    fieldErrors.receiverPhone = 'Số điện thoại người nhận không đúng định dạng Việt Nam'
  }

  if (!isIntl && input.receiverCccd && input.receiverCccd.trim() !== '' && !isValidCccd(input.receiverCccd)) {
    const digits = input.receiverCccd.replace(/\D/g, '').length
    fieldErrors.receiverCccd = `CCCD người nhận gồm đúng 12 số (đang ${digits}).`
  }

  return fieldErrors
}

export async function createSmartOrder(input: CreateOrderInput) {
  const serviceMode: ServiceMode = input.serviceMode ?? 'LOCKER'
  const fieldErrors = validateOrderParties({
    serviceMode,
    senderName: input.senderName,
    senderPhone: input.senderPhone,
    senderCccd: input.senderCccd,
    receiverName: input.receiverName,
    receiverPhone: input.receiverPhone,
    receiverCccd: input.receiverCccd,
    requireCccd: input.channel === 'APP',
  })

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false as const,
      statusCode: 400,
      error: 'Thông tin đơn hàng chưa hợp lệ. Vui lòng kiểm tra các trường được đánh dấu.',
      fieldErrors,
    }
  }

  if (input.pledgeAccepted === false) {
    return {
      ok: false as const,
      statusCode: 400,
      error: 'Vui lòng cam kết không gửi hàng cấm trước khi tạo đơn.',
    }
  }

  const aiEstimate = estimateParcelByAi({
    itemCategory: input.itemCategory ?? 'Quần áo',
    photoName: input.photoName,
    itemName: input.intlItemEn || input.itemName,
    serviceMode,
    intlCountry: input.intlCountry,
  })

  const voucher = input.voucherCode
    ? await prisma.voucher.findFirst({
        where: { code: input.voucherCode, status: { in: ['ACTIVE', 'AVAILABLE'] } },
      })
    : null

  const quote = calculateQuote({
    serviceMode,
    declaredValue: input.declaredValue,
    parcelSize: input.parcelSize ?? aiEstimate.parcelSize,
    weightKg: input.estimatedWeightKg ?? aiEstimate.estimatedWeightKg,
    compartmentType: input.coldChain ? 'COLD' : (input.compartmentType ?? 'STANDARD'),
    payer: input.payer,
    fragile: input.fragile,
    homeDirection: input.homeDirection,
    homeTimeSlot: input.homeTimeSlot,
    coldChain: input.coldChain,
    intlCountry: input.intlCountry,
    intlSpeed: input.intlSpeed,
    intlTaxTerm: input.intlTaxTerm,
    exportPacking: input.exportPacking,
    voucher,
  })

  if (quote.receiverCapExceeded) {
    return {
      ok: false as const,
      statusCode: 400,
      error: `Phí tối đa người nhận trả là ${quote.maxReceiverPayVnd.toLocaleString('vi-VN')} đ (hiện tại ${quote.totalAmount.toLocaleString('vi-VN')} đ). Vui lòng chọn Người gửi trả phí.`,
    }
  }

  const risk = evaluateOrderRisk({
    declaredValue: quote.declaredValue,
    itemCategory: input.itemCategory ?? 'Quần áo',
    channel: input.channel,
    aiSafetyPassed: aiEstimate.aiSafetyPassed,
    payer: quote.payer,
    serviceMode,
  })

  // Chọn đúng trạm tủ theo yêu cầu hoặc khớp với Tỉnh/Thành của người gửi & người nhận
  const selectedLocker = await prisma.locker.findFirst({ where: { isSelected: true } })
  let originLockerId = input.originLockerId
  if (!originLockerId && input.senderCity) {
    const cityLocker = await prisma.locker.findFirst({
      where: { city: input.senderCity },
      orderBy: [{ isSelected: 'desc' }, { recommended: 'desc' }],
    })
    originLockerId = cityLocker?.id
  }
  originLockerId = originLockerId ?? selectedLocker?.id ?? 'sunrise'

  let destLockerId = input.destLockerId
  if (!destLockerId && serviceMode !== 'INTERNATIONAL' && input.receiverCity) {
    if (input.receiverCity === input.senderCity) {
      destLockerId = originLockerId
    } else {
      const destCityLocker = await prisma.locker.findFirst({
        where: { city: input.receiverCity },
        orderBy: [{ recommended: 'desc' }],
      })
      destLockerId = destCityLocker?.id
    }
  }
  destLockerId = destLockerId ?? originLockerId

  const originLocker = await prisma.locker.findUnique({ where: { id: originLockerId } })
  const destLocker = await prisma.locker.findUnique({ where: { id: destLockerId } })

  const codePrefix = serviceMode === 'INTERNATIONAL' ? 'INTL' : serviceMode === 'HOME' ? 'HM' : 'TL'
  const code = await generateUniqueOrderCode(codePrefix)

  const requiredCompartment: CompartmentType =
    input.coldChain || input.compartmentType === 'COLD' ? 'COLD' : 'STANDARD'

  const allocatedCell = await allocateAvailableCell(
    originLockerId,
    quote.parcelSize,
    requiredCompartment,
    code,
    input.preferredCellCode
  )

  if (!allocatedCell && serviceMode !== 'HOME') {
    return {
      ok: false as const,
      statusCode: 409,
      error: `Trạm tủ ${originLocker?.name ?? originLockerId} hiện đã hết khoang ${requiredCompartment === 'COLD' ? 'lạnh 2–8°C' : `cỡ ${quote.parcelSize}`} trống. Vui lòng đổi sang trạm tủ khác gần bạn.`,
    }
  }

  const cellCode = allocatedCell?.code ?? 'B2'

  const now = Date.now()
  const dropQrToken = `SL-DROP-${code}-${generateToken(4).toUpperCase()}`
  const dropQrExpiresAt = new Date(now + 24 * 3600_000)
  const pickupDeadlineAt = new Date(now + 48 * 3600_000)
  const isPaidNow = quote.payer === 'sender'

  const destCountry =
    serviceMode === 'INTERNATIONAL'
      ? INTL_DESTINATIONS[input.intlCountry ?? 'JP'] ?? INTL_DESTINATIONS.JP
      : null

  const serviceDetailObj =
    serviceMode === 'HOME'
      ? {
          homeDirection: input.homeDirection ?? 'PICKUP_TO_LOCKER',
          homeTimeSlot: input.homeTimeSlot ?? 'Chiều (13:30–17:30)',
          coldChain: Boolean(input.coldChain),
          fallbackToLocker: input.fallbackToLocker !== false,
          fragile: Boolean(input.fragile),
          shipperName: 'Nguyễn Minh Quân · Shipper đối tác',
        }
      : serviceMode === 'INTERNATIONAL'
        ? {
            countryCode: destCountry!.code,
            countryName: destCountry!.name,
            speed: input.intlSpeed ?? 'STANDARD',
            taxTerm: input.intlTaxTerm ?? 'DDP',
            postalCode: input.intlPostalCode?.trim() || '100-0001',
            itemEn: input.intlItemEn?.trim() || 'Personal Gift Parcel',
            exportPacking: Boolean(input.exportPacking || input.fragile),
            chargeableWeightKg: quote.chargeableWeightKg,
            airWaybill: `AWB-${destCountry!.code}-${code.replace(/\D/g, '')}`,
            customsForm: 'CN23 · Tờ khai điện tử AI',
          }
        : null

  const trackingTemplates =
    serviceMode === 'HOME'
      ? [
          {
            stepIndex: 0,
            title: 'Đã đặt lịch Shipper tận nhà',
            detail: `Khung giờ ${input.homeTimeSlot ?? 'Chiều (13:30–17:30)'} · ${input.fragile ? 'Hàng dễ vỡ chống sốc' : 'Kiện tiêu chuẩn'}`,
            state: 'completed',
            occurredAt: new Date(now),
          },
          {
            stepIndex: 1,
            title: 'Shipper tới lấy & chụp ảnh niêm phong',
            detail: `Tại ${input.senderAddress || 'địa chỉ người gửi'} · cân đo & đối soát AI`,
            state: 'in_progress',
            occurredAt: null,
          },
          {
            stepIndex: 2,
            title: 'Đang giao đến địa chỉ nhận',
            detail:
              input.homeDirection === 'PICKUP_TO_LOCKER'
                ? `Đưa về tủ ${destLocker?.name ?? 'Sunrise A12'} · ngăn ${cellCode}`
                : `Giao tận tay tới ${input.receiverAddress || 'địa chỉ người nhận'}`,
            state: 'pending',
            occurredAt: null,
          },
          {
            stepIndex: 3,
            title:
              quote.requiresExtraVerification
                ? 'Đối chiếu CCCD gắn chip + OTP tại cửa'
                : 'Xác nhận bàn giao (hoặc gửi vào tủ gần nhà nếu vắng)',
            detail: 'Chụp ảnh bàn giao nguyên vẹn & giải ngân Escrow',
            state: 'pending',
            occurredAt: null,
          },
          {
            stepIndex: 4,
            title: 'Giao hàng tận nhà hoàn tất',
            detail: 'Đã lưu bằng chứng bàn giao trên hệ thống',
            state: 'pending',
            occurredAt: null,
          },
        ]
      : serviceMode === 'INTERNATIONAL'
        ? [
            {
              stepIndex: 0,
              title: `Tạo đơn Quốc tế đi ${destCountry!.name}`,
              detail: `Mã AWB-${destCountry!.code}-${code.replace(/\D/g, '')} · Bỏ hàng vào tủ ${originLocker?.name ?? 'Sunrise A12'} (ngăn ${cellCode})`,
              state: 'completed',
              occurredAt: new Date(now),
            },
            {
              stepIndex: 1,
              title: 'Hub Xuất khẩu đóng gói & Khai báo CN23',
              detail: `Đóng gói chuẩn hàng không · Thuế ${input.intlTaxTerm ?? 'DDP'}`,
              state: 'in_progress',
              occurredAt: null,
            },
            {
              stepIndex: 2,
              title: 'Thông quan Việt Nam & Bay quốc tế',
              detail: `Chuyến bay ${input.intlSpeed === 'EXPRESS' ? 'Air Express ưu tiên' : 'tiêu chuẩn'} tới ${destCountry!.name}`,
              state: 'pending',
              occurredAt: null,
            },
            {
              stepIndex: 3,
              title: `Hải quan ${destCountry!.name} thông quan`,
              detail: 'Chuyển đối tác giao chặng cuối tại nước đến',
              state: 'pending',
              occurredAt: null,
            },
            {
              stepIndex: 4,
              title: 'Đã giao tận tay người nhận quốc tế',
              detail: `Hoàn tất giao hàng tại ${destCountry!.name}`,
              state: 'pending',
              occurredAt: null,
            },
          ]
        : [
            {
              stepIndex: 0,
              title: `Đã tạo mã gửi tại tủ ${originLocker?.name ?? 'Sunrise A12'}`,
              detail: `Ngăn ${cellCode} đã được giữ · giá trị ${quote.declaredValue.toLocaleString('vi-VN')} đ`,
              state: 'completed',
              occurredAt: new Date(now),
            },
            {
              stepIndex: 1,
              title: 'Xe gom lấy hàng',
              detail: 'Điều phối tuyến giao gộp tiết kiệm CO₂',
              state: input.channel === 'KIOSK' ? 'completed' : 'in_progress',
              occurredAt: input.channel === 'KIOSK' ? new Date(now) : null,
            },
            {
              stepIndex: 2,
              title: 'Đang giao đến tủ đích',
              detail: `Đang trên đường đến ${destLocker?.name ?? 'Sunrise A12'}`,
              state: input.channel === 'KIOSK' ? 'completed' : 'pending',
              occurredAt: input.channel === 'KIOSK' ? new Date(now) : null,
            },
            {
              stepIndex: 3,
              title: `Đã đến tủ ${destLocker?.name ?? 'Sunrise A12'}`,
              detail: `Ngăn ${cellCode} · đang chờ người nhận`,
              state: input.channel === 'KIOSK' ? 'in_progress' : 'pending',
              occurredAt: null,
            },
            {
              stepIndex: 4,
              title: 'Người nhận đã mở tủ',
              detail: 'Giao hàng hoàn tất',
              state: 'pending',
              occurredAt: null,
            },
          ]

  const order = await prisma.order.create({
    data: {
      code,
      userId: input.userId ?? null,
      channel: input.channel,
      serviceMode,
      serviceFee: quote.serviceFee,
      fragile: Boolean(input.fragile),
      serviceDetail: serviceDetailObj ? JSON.stringify(serviceDetailObj) : null,
      status: risk.riskScore >= 75 ? 'HELD' : input.channel === 'KIOSK' ? 'READY_FOR_PICKUP' : 'CREATED',
      declaredValue: quote.declaredValue,
      securityLevel: quote.securityLevel,
      itemName:
        input.itemName?.trim() ||
        (serviceMode === 'INTERNATIONAL'
          ? `${input.intlItemEn || input.itemCategory || 'Kiện quốc tế'} → ${destCountry!.name}`
          : `${input.itemCategory || 'Kiện hàng'} · ${quote.parcelSize}`),
      itemCategory: input.itemCategory ?? 'Quần áo',
      compartmentType: input.coldChain || input.compartmentType === 'COLD' ? 'COLD' : 'STANDARD',
      parcelSize: quote.parcelSize,
      estimatedWeightKg: quote.chargeableWeightKg,
      estimatedDimensions: aiEstimate.estimatedDimensions,
      photoName: input.photoName ?? null,
      aiSafetyPassed: aiEstimate.aiSafetyPassed,
      aiSafetyNote: aiEstimate.aiSafetyNote,
      pledgeAccepted: true,
      senderName: input.senderName.trim(),
      senderPhone: normalizePhone(input.senderPhone),
      senderCccd: input.senderCccd?.replace(/\D/g, '') || null,
      senderAddress: input.senderAddress?.trim() || null,
      senderCity: input.senderCity || null,
      senderWard: input.senderWard || null,
      receiverName: input.receiverName.trim(),
      receiverPhone: serviceMode === 'INTERNATIONAL' ? input.receiverPhone.trim() : normalizePhone(input.receiverPhone),
      receiverCccd: input.receiverCccd?.replace(/\D/g, '') || null,
      receiverAddress: input.receiverAddress?.trim() || null,
      receiverCity: serviceMode === 'INTERNATIONAL' ? destCountry!.name : (input.receiverCity || null),
      receiverWard: input.receiverWard || null,
      originLockerId,
      destLockerId,
      assignedCellCode: cellCode,
      payer: quote.payer,
      paymentMethod: input.paymentMethod ?? 'Chuyển khoản QR',
      paymentStatus: isPaidNow ? 'PAID' : 'UNPAID',
      shippingFee: quote.shippingFee,
      overweightFee: quote.overweightFee,
      insuranceFee: quote.insuranceFee,
      discountAmount: quote.discountAmount,
      voucherCode: quote.voucherCode,
      totalAmount: quote.totalAmount,
      escrowEnabled: Boolean(input.escrowEnabled),
      escrowStatus: input.escrowEnabled ? 'HELD' : 'NONE',
      dropQrToken,
      dropQrExpiresAt,
      pickupDeadlineAt,
      trackingStep: input.channel === 'KIOSK' ? 3 : 0,
      estimatedDeliveryLabel: quote.etaLabel,
      riskScore: risk.riskScore,
      riskLevel: risk.riskLevel,
      riskReason: risk.riskReason,
      riskDecision: risk.riskDecision,
      co2SavedGrams: serviceMode === 'INTERNATIONAL' ? 1200 : 800,
      co2Label:
        serviceMode === 'INTERNATIONAL'
          ? 'Gom tuyến xuất khẩu tại tủ'
          : serviceMode === 'HOME'
            ? 'Tối ưu tuyến shipper gần tủ'
            : input.channel === 'KIOSK'
              ? 'Gửi trực tiếp tại tủ'
              : 'Gộp chuyến xe',
      verification: {
        create: {
          otpCode: generateOtp(),
          codeExpiresAt: new Date(now + 4 * 60_000 + 12_000),
          resendAvailableAt: new Date(now + 30_000),
        },
      },
      trackingEvents: {
        create: trackingTemplates,
      },
      payments: isPaidNow
        ? {
            create: {
              payer: 'sender',
              method: input.paymentMethod ?? 'Chuyển khoản QR',
              amount: quote.totalAmount,
              status: 'PAID',
              referenceCode: `PAY-${code}-${generateToken(3).toUpperCase()}`,
              paidAt: new Date(now),
            },
          }
        : undefined,
    },
    include: {
      originLocker: true,
      destLocker: true,
      verification: true,
    },
  })

  await recordAuditLog({
    category: 'ORDER',
    severity: risk.riskScore >= 70 ? 'WARNING' : 'INFO',
    actor: order.senderName,
    targetId: order.code,
    message: `Tạo đơn [${serviceMode}] ${order.code} · ngăn ${cellCode} · ${quote.totalAmount.toLocaleString('vi-VN')} đ`,
  })

  return {
    ok: true as const,
    statusCode: 201,
    order,
    quote,
    aiEstimate,
  }
}
