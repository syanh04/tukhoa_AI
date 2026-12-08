export type ParcelSize = 'S' | 'M' | 'L'
export type CompartmentType = 'STANDARD' | 'COLD'
export type ServiceMode = 'LOCKER' | 'HOME' | 'INTERNATIONAL'

export type HomeDirection = 'PICKUP_TO_LOCKER' | 'DOOR_TO_DOOR' | 'LOCKER_TO_HOME'
export type HomeTimeSlot =
  | 'Sáng (08:00–12:00)'
  | 'Chiều (13:30–17:30)'
  | 'Tối (18:00–21:00)'
  | 'Hỏa tốc 45 phút'

export type IntlCountryCode = 'SG' | 'JP' | 'KR' | 'US' | 'AU' | 'EU'
export type IntlSpeed = 'STANDARD' | 'EXPRESS'
export type IntlTaxTerm = 'DDP' | 'DDU'

export const INTL_DESTINATIONS: Record<
  IntlCountryCode,
  {
    code: IntlCountryCode
    name: string
    flag: string
    baseHalfKg: number
    extraHalfKg: number
    stdDays: string
    expDays: string
    customsNote: string
  }
> = {
  SG: {
    code: 'SG',
    name: 'Singapore',
    flag: '🇸🇬',
    baseHalfKg: 280_000,
    extraHalfKg: 95_000,
    stdDays: '3–5 ngày',
    expDays: '1–2 ngày',
    customsNote: 'Cấm thuốc lá điện tử, kẹo cao su, chất lỏng trên 100ml.',
  },
  JP: {
    code: 'JP',
    name: 'Nhật Bản',
    flag: '🇯🇵',
    baseHalfKg: 390_000,
    extraHalfKg: 120_000,
    stdDays: '4–6 ngày',
    expDays: '2–3 ngày',
    customsNote: 'Cấm thịt, xúc xích, thực phẩm tươi sống chưa kiểm dịch.',
  },
  KR: {
    code: 'KR',
    name: 'Hàn Quốc',
    flag: '🇰🇷',
    baseHalfKg: 390_000,
    extraHalfKg: 120_000,
    stdDays: '4–6 ngày',
    expDays: '2–3 ngày',
    customsNote: 'Cần khai báo rõ thành phần mỹ phẩm và thực phẩm khô.',
  },
  US: {
    code: 'US',
    name: 'Hoa Kỳ (Mỹ)',
    flag: '🇺🇸',
    baseHalfKg: 550_000,
    extraHalfKg: 160_000,
    stdDays: '5–7 ngày',
    expDays: '2–3 ngày',
    customsNote: 'FDA kiểm soát chặt thực phẩm; cấm thịt, trứng, hạt giống, pin rời.',
  },
  AU: {
    code: 'AU',
    name: 'Úc',
    flag: '🇦🇺',
    baseHalfKg: 550_000,
    extraHalfKg: 155_000,
    stdDays: '5–7 ngày',
    expDays: '2–3 ngày',
    customsNote: 'Kiểm dịch sinh học nghiêm ngặt: cấm thực phẩm tươi, gỗ, hạt giống.',
  },
  EU: {
    code: 'EU',
    name: 'Châu Âu (EU)',
    flag: '🇪🇺',
    baseHalfKg: 550_000,
    extraHalfKg: 160_000,
    stdDays: '5–7 ngày',
    expDays: '2–3 ngày',
    customsNote: 'Bắt buộc khai báo tờ khai điện tử CN23 rõ giá trị & tên hàng.',
  },
}

export type QuoteInput = {
  serviceMode?: ServiceMode
  declaredValue: number
  parcelSize?: ParcelSize
  weightKg?: number
  compartmentType?: CompartmentType
  payer?: 'sender' | 'receiver'
  fragile?: boolean
  // Tận nhà
  homeDirection?: HomeDirection
  homeTimeSlot?: HomeTimeSlot
  coldChain?: boolean
  // Quốc tế
  intlCountry?: IntlCountryCode
  intlSpeed?: IntlSpeed
  intlTaxTerm?: IntlTaxTerm
  exportPacking?: boolean
  voucher?: {
    code: string
    title: string
    discountType: string
    discountValue: number
    maxDeclaredValue?: number | null
  } | null
}

export type QuoteFeeItem = {
  label: string
  amount: number
}

export type QuoteResult = {
  serviceMode: ServiceMode
  declaredValue: number
  securityLevel: 1 | 2 | 3
  requiresExtraVerification: boolean
  parcelSize: ParcelSize
  weightKg: number
  chargeableWeightKg: number
  shippingFee: number
  overweightFee: number
  coldFee: number
  serviceFee: number
  insuranceFee: number
  discountAmount: number
  voucherCode: string | null
  voucherLabel: string | null
  totalAmount: number
  payer: 'sender' | 'receiver'
  receiverCapExceeded: boolean
  maxReceiverPayVnd: number
  etaLabel: string
  feeBreakdown: QuoteFeeItem[]
}

const BASE_SHIPPING: Record<ParcelSize, number> = {
  S: 12_000,
  M: 15_000,
  L: 22_000,
}

const SIZE_VOLUMETRIC_KG: Record<ParcelSize, number> = {
  S: 0.5,
  M: 1.8, // 30*20*15 / 5000 = 1.8 kg
  L: 6.0, // 42*30*24 / 5000 = 6.0 kg
}

export const MAX_RECEIVER_PAY_VND = 50_000

export function computeSecurityLevel(declaredValue: number): 1 | 2 | 3 {
  if (declaredValue < 1_000_000) return 1
  if (declaredValue <= 5_000_000) return 2
  return 3
}

export function calculateQuote(input: QuoteInput): QuoteResult {
  const serviceMode: ServiceMode = input.serviceMode ?? 'LOCKER'
  const declaredValue = Math.max(0, Math.min(50_000_000, Math.round(input.declaredValue || 0)))
  const parcelSize: ParcelSize = input.parcelSize ?? 'M'
  const weightKg = Math.max(0.1, Number((input.weightKg ?? 1.2).toFixed(1)))
  const compartmentType: CompartmentType = input.compartmentType ?? 'STANDARD'
  const fragile = Boolean(input.fragile)
  const securityLevel = computeSecurityLevel(declaredValue)

  // Quốc tế luôn do người gửi trả cước vận chuyển chính (thuế có thể DDP hoặc DDU)
  const payer: 'sender' | 'receiver' = serviceMode === 'INTERNATIONAL' ? 'sender' : (input.payer ?? 'sender')

  let shippingFee = 0
  let overweightFee = 0
  let coldFee = 0
  let serviceFee = 0
  let insuranceFee = 0
  let chargeableWeightKg = weightKg
  let etaLabel = 'Hôm nay, 18:30 – 20:00'
  const feeBreakdown: QuoteFeeItem[] = []

  if (serviceMode === 'HOME') {
    const baseHome = 22_000
    overweightFee = weightKg > 2.0 ? Math.ceil(weightKg - 2.0) * 5_000 : 0
    const isExpress = input.homeTimeSlot === 'Hỏa tốc 45 phút'
    const isEvening = input.homeTimeSlot === 'Tối (18:00–21:00)'
    const timeSlotFee = isExpress ? 15_000 : isEvening ? 8_000 : 0
    const fragileFee = fragile ? 10_000 : 0
    coldFee = input.coldChain || compartmentType === 'COLD' ? 12_000 : 0

    shippingFee = baseHome
    serviceFee = timeSlotFee + fragileFee + coldFee
    insuranceFee = Math.round((declaredValue * 0.005) / 500) * 500
    etaLabel = isExpress ? 'Shipper đến trong 45 phút' : `Khung giờ ${input.homeTimeSlot ?? 'Chiều (13:30–17:30)'}`

    feeBreakdown.push({ label: `Giao / lấy tận nhà tiêu chuẩn (cỡ ${parcelSize})`, amount: baseHome })
    if (overweightFee > 0) feeBreakdown.push({ label: 'Phụ phí vượt cân (> 2 kg)', amount: overweightFee })
    if (timeSlotFee > 0) {
      feeBreakdown.push({
        label: isExpress ? 'Phụ phí hỏa tốc 45 phút' : 'Phụ phí ngoài giờ (18:00–21:00)',
        amount: timeSlotFee,
      })
    }
    if (fragileFee > 0) feeBreakdown.push({ label: 'Hàng dễ vỡ · chống sốc & đối soát ảnh', amount: fragileFee })
    if (coldFee > 0) feeBreakdown.push({ label: 'Giữ lạnh 2–8°C chuyên dụng', amount: coldFee })
    feeBreakdown.push({ label: 'Bảo hiểm hàng hóa · 0,5% giá trị', amount: insuranceFee })
  } else if (serviceMode === 'INTERNATIONAL') {
    const dest = INTL_DESTINATIONS[input.intlCountry ?? 'JP'] ?? INTL_DESTINATIONS.JP
    const volWeight = SIZE_VOLUMETRIC_KG[parcelSize] ?? 1.8
    chargeableWeightKg = Number(Math.max(weightKg, volWeight).toFixed(1))
    const halfKgSteps = Math.max(1, Math.ceil(chargeableWeightKg / 0.5))
    const baseIntl = dest.baseHalfKg + (halfKgSteps - 1) * dest.extraHalfKg
    const isExpress = input.intlSpeed === 'EXPRESS'
    const expressFee = isExpress ? Math.round((baseIntl * 0.35) / 1000) * 1000 : 0
    const customsFee = 35_000
    const packingFee = fragile || input.exportPacking ? 45_000 : 0

    shippingFee = baseIntl + expressFee
    serviceFee = customsFee + packingFee
    insuranceFee = Math.round((declaredValue * 0.012) / 500) * 500
    etaLabel = `${dest.name} · dự kiến ${isExpress ? dest.expDays : dest.stdDays}`

    feeBreakdown.push({
      label: `Cước quốc tế đi ${dest.name} (${chargeableWeightKg.toFixed(1).replace('.', ',')} kg quy đổi)`,
      amount: baseIntl,
    })
    if (expressFee > 0) feeBreakdown.push({ label: 'Gói Air Express (+35%)', amount: expressFee })
    feeBreakdown.push({ label: 'Thông quan & Tờ khai hải quan AI (CN23)', amount: customsFee })
    if (packingFee > 0) feeBreakdown.push({ label: 'Đóng gói xuất khẩu & chống sốc', amount: packingFee })
    feeBreakdown.push({ label: 'Bảo hiểm quốc tế · 1,2% giá trị', amount: insuranceFee })
  } else {
    const baseShipping = BASE_SHIPPING[parcelSize] ?? 15_000
    overweightFee = weightKg > 2.0 ? Math.ceil(weightKg - 2.0) * 5_000 : 0
    coldFee = compartmentType === 'COLD' ? 8_000 : 0
    const fragileFee = fragile ? 10_000 : 0
    shippingFee = baseShipping + coldFee
    serviceFee = fragileFee
    insuranceFee = Math.round((declaredValue * 0.005) / 500) * 500

    feeBreakdown.push({
      label: `Cỡ ${parcelSize} · ${weightKg.toFixed(1).replace('.', ',')} kg`,
      amount: shippingFee,
    })
    feeBreakdown.push({ label: 'Phụ phí vượt cân', amount: overweightFee })
    if (fragileFee > 0) feeBreakdown.push({ label: 'Nhãn hàng dễ vỡ', amount: fragileFee })
    feeBreakdown.push({ label: 'Bảo hiểm · 0,5% giá trị', amount: insuranceFee })
  }

  let discountAmount = 0
  let voucherCode: string | null = null
  let voucherLabel: string | null = null

  if (input.voucher) {
    if (input.voucher.discountType === 'PERCENT_SHIP') {
      discountAmount = Math.round((shippingFee * input.voucher.discountValue) / 100)
      voucherCode = input.voucher.code
      voucherLabel = input.voucher.title
    } else if (
      input.voucher.discountType === 'FREE_INSURANCE' &&
      (!input.voucher.maxDeclaredValue || declaredValue <= input.voucher.maxDeclaredValue)
    ) {
      discountAmount = insuranceFee
      voucherCode = input.voucher.code
      voucherLabel = input.voucher.title
    } else if (input.voucher.discountType === 'FIXED') {
      discountAmount = Math.min(
        input.voucher.discountValue,
        shippingFee + overweightFee + serviceFee + insuranceFee
      )
      voucherCode = input.voucher.code
      voucherLabel = input.voucher.title
    }
  }

  const totalAmount = Math.max(
    0,
    shippingFee + overweightFee + serviceFee + insuranceFee - discountAmount
  )

  const maxReceiverPayVnd = serviceMode === 'HOME' ? 120_000 : MAX_RECEIVER_PAY_VND

  return {
    serviceMode,
    declaredValue,
    securityLevel,
    requiresExtraVerification: declaredValue > 5_000_000,
    parcelSize,
    weightKg,
    chargeableWeightKg,
    shippingFee,
    overweightFee,
    coldFee,
    serviceFee,
    insuranceFee,
    discountAmount,
    voucherCode,
    voucherLabel,
    totalAmount,
    payer,
    receiverCapExceeded: payer === 'receiver' && totalAmount > maxReceiverPayVnd,
    maxReceiverPayVnd,
    etaLabel,
    feeBreakdown,
  }
}

export type ParcelEstimateResult = {
  parcelSize: ParcelSize
  estimatedWeightKg: number
  estimatedDimensions: string
  volumetricWeightKg: number
  toleranceKg: number
  summaryText: string
  aiSafetyPassed: boolean
  aiSafetyNote: string
  flaggedItems: string[]
}

const FORBIDDEN_KEYWORDS = [
  { pattern: /pin|lithium|battery|ac.?quy/i, label: 'pin lithium' },
  { pattern: /nuoc|liquid|xang|dau|con|ruou|chat.?long/i, label: 'chất lỏng dễ cháy' },
  { pattern: /dao|keo|knife|sharp|sac.?nhon|kiem/i, label: 'vật sắc nhọn' },
  { pattern: /no|bom|phao|gas|explosive/i, label: 'vật liệu dễ cháy nổ' },
]

const INTL_RESTRICTED_KEYWORDS = [
  { pattern: /thit|xuc.?xich|ruoc|cha.?bong|meat|pork|beef/i, label: 'sản phẩm từ thịt (cấm nhập cảnh)' },
  { pattern: /hat.?giong|seed|cay.?tuoi|tuoi.?song|fresh/i, label: 'hạt giống / thực phẩm tươi sống' },
  { pattern: /nuoc.?hoa|perfume|xit.?khoang|aerosol/i, label: 'mỹ phẩm dạng xịt / nước hoa dễ cháy hàng không' },
]

export function estimateParcelByAi(params: {
  itemCategory?: string
  photoName?: string
  fileSizeBytes?: number
  itemName?: string
  serviceMode?: ServiceMode
  intlCountry?: IntlCountryCode
}): ParcelEstimateResult {
  const category = params.itemCategory || 'Quần áo'
  const textToScan = `${params.photoName ?? ''} ${params.itemName ?? ''}`
  const flaggedItems = FORBIDDEN_KEYWORDS.filter((k) => k.pattern.test(textToScan)).map((k) => k.label)

  if (params.serviceMode === 'INTERNATIONAL') {
    for (const k of INTL_RESTRICTED_KEYWORDS) {
      if (k.pattern.test(textToScan)) flaggedItems.push(k.label)
    }
  }

  let parcelSize: ParcelSize = 'M'
  let estimatedWeightKg = 1.2
  let estimatedDimensions = '30×20×15 cm'
  let volumetricWeightKg = 1.8

  if (category === 'Giấy tờ') {
    parcelSize = 'S'
    estimatedWeightKg = 0.4
    estimatedDimensions = '25×18×4 cm'
    volumetricWeightKg = 0.5
  } else if (category === 'Đồ ăn khô') {
    parcelSize = 'M'
    estimatedWeightKg = 1.4
    estimatedDimensions = '28×20×16 cm'
    volumetricWeightKg = 1.8
  } else if (category === 'Điện tử') {
    parcelSize = 'M'
    estimatedWeightKg = 1.6
    estimatedDimensions = '32×22×14 cm'
    volumetricWeightKg = 2.0
  } else if (category === 'Khác') {
    parcelSize = params.fileSizeBytes && params.fileSizeBytes > 2_500_000 ? 'L' : 'M'
    estimatedWeightKg = parcelSize === 'L' ? 2.8 : 1.5
    estimatedDimensions = parcelSize === 'L' ? '42×30×24 cm' : '30×22×16 cm'
    volumetricWeightKg = parcelSize === 'L' ? 6.0 : 2.1
  }

  const aiSafetyPassed = flaggedItems.length === 0
  let aiSafetyNote = aiSafetyPassed
    ? 'AI kiểm tra hàng cấm: không phát hiện pin lithium, chất lỏng, vật sắc nhọn.'
    : `Cảnh báo AI: phát hiện dấu hiệu hàng hạn chế (${flaggedItems.join(', ')}). Vui lòng kiểm tra lại trước khi gửi.`

  if (params.serviceMode === 'INTERNATIONAL' && aiSafetyPassed) {
    const dest = INTL_DESTINATIONS[params.intlCountry ?? 'JP'] ?? INTL_DESTINATIONS.JP
    aiSafetyNote = `AI kiểm tra hải quan ${dest.name}: Đạt chuẩn xuất khẩu. Lưu ý: ${dest.customsNote}`
  }

  const summaryText =
    params.serviceMode === 'INTERNATIONAL'
      ? `AI ước lượng: hộp ${estimatedDimensions}, nặng ${estimatedWeightKg.toFixed(1).replace('.', ',')} kg (quy đổi thể tích ${volumetricWeightKg.toFixed(1).replace('.', ',')} kg). Cỡ ngăn thu gom ${parcelSize}.`
      : `AI ước lượng: hộp khoảng ${estimatedDimensions}, nặng khoảng ${estimatedWeightKg.toFixed(1).replace('.', ',')} kg (sai số 0,3 kg). Cỡ ngăn ${parcelSize}.`

  return {
    parcelSize,
    estimatedWeightKg,
    estimatedDimensions,
    volumetricWeightKg,
    toleranceKg: 0.3,
    summaryText,
    aiSafetyPassed,
    aiSafetyNote,
    flaggedItems,
  }
}

export function evaluateOrderRisk(params: {
  declaredValue: number
  itemCategory: string
  channel: string
  aiSafetyPassed: boolean
  payer: string
  serviceMode?: ServiceMode
}) {
  let score = 12
  const reasons: string[] = []

  if (params.declaredValue > 7_000_000) {
    score += 45
    reasons.push('Giá trị khai báo rất cao')
  } else if (params.declaredValue > 5_000_000) {
    score += 24
    reasons.push('Đơn giá trị cao trên 5 triệu')
  }

  if (params.serviceMode === 'INTERNATIONAL') {
    score += 12
    reasons.push('Đơn xuất khẩu quốc tế cần đối soát hải quan')
  }

  if (params.itemCategory === 'Điện tử') {
    score += 14
    reasons.push('Hàng điện tử giá trị cao')
  }

  if (params.channel === 'KIOSK') {
    score += 10
  }

  if (!params.aiSafetyPassed) {
    score += 40
    reasons.push('Cần kiểm tra cảnh báo AI hàng cấm')
  }

  score = Math.min(98, score)
  const riskLevel = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low'
  const riskDecision = score >= 50 ? 'PENDING' : 'AUTO_APPROVED'
  const riskReason = reasons.length > 0 ? reasons.join(' · ') : 'Nhất quán dữ liệu'

  return { riskScore: score, riskLevel, riskDecision, riskReason }
}
