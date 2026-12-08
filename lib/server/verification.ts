import { prisma } from './prisma'
import { generateOtp, generateToken, verifySecret } from './crypto'
import { maskName, maskPhoneShort } from './validators'
import { recordAuditLog } from './audit'

export type VerificationMethod = 'qr-otp' | 'id'
export type VerificationStatus = 'pending' | 'locked' | 'verified'
export type VerificationAction =
  | 'confirm-order-code'
  | 'verify-otp'
  | 'resend-otp'
  | 'scan-id'
  | 'verify-pin'

const MAX_ATTEMPTS = 3
const LOCK_DURATION_MS = 15 * 60_000
const OTP_DURATION_MS = 4 * 60_000 + 12_000
const RESEND_DELAY_MS = 30_000

async function ensureVerificationSession(orderId: string, orderCode: string, refreshIfStale = false) {
  const now = Date.now()
  let session = await prisma.verificationSession.findUnique({ where: { orderId } })

  if (!session) {
    const defaultOtp = orderCode === 'TL-2058' || orderCode === 'TL-6205' ? '482913' : generateOtp()
    session = await prisma.verificationSession.create({
      data: {
        orderId,
        otpCode: defaultOtp,
        codeExpiresAt: new Date(now + OTP_DURATION_MS),
        resendAvailableAt: new Date(now + RESEND_DELAY_MS),
      },
    })
  } else if (session.lockedUntil && session.lockedUntil.getTime() <= now) {
    session = await prisma.verificationSession.update({
      where: { id: session.id },
      data: { failedAttempts: 0, lockedUntil: null },
    })
  } else if (
    refreshIfStale &&
    !session.verifiedMethod &&
    (!session.lockedUntil || session.lockedUntil.getTime() <= now) &&
    session.codeExpiresAt.getTime() <= now
  ) {
    // Tự phát hành phiên OTP mới khi người nhận mở lại màn hình nhận hàng sau thời gian dài
    session = await prisma.verificationSession.update({
      where: { id: session.id },
      data: {
        otpCode: orderCode === 'TL-2058' || orderCode === 'TL-6205' ? session.otpCode : generateOtp(),
        codeExpiresAt: new Date(now + OTP_DURATION_MS),
        resendAvailableAt: new Date(now + RESEND_DELAY_MS),
      },
    })
  }

  return session
}

function formatDeadlineLabel(deadline: Date | null): string {
  if (!deadline) return 'Còn 46 giờ'
  const diffHours = Math.ceil((deadline.getTime() - Date.now()) / 3600_000)
  if (diffHours <= 0) return 'Đã quá hạn'
  return `Còn ${diffHours} giờ`
}

export async function getVerificationSnapshot(orderCode: string) {
  const normalized = orderCode.trim().toUpperCase()
  const order = await prisma.order.findUnique({
    where: { code: normalized },
    include: { destLocker: true, originLocker: true },
  })
  if (!order) return null

  const session = await ensureVerificationSession(order.id, order.code, true)
  const now = Date.now()
  const highValue = order.declaredValue > 5_000_000
  const lockedUntilMs = session.lockedUntil ? session.lockedUntil.getTime() : 0
  const status: VerificationStatus = session.verifiedMethod
    ? 'verified'
    : lockedUntilMs > now
      ? 'locked'
      : 'pending'

  const lockerName = order.destLocker?.name ?? order.originLocker?.name ?? 'Sunrise A12'
  const cellCode = order.assignedCellCode ?? 'B2'

  return {
    orderId: order.code,
    declaredValue: order.declaredValue,
    highValue,
    requiredMethod: (highValue ? 'id' : 'qr-otp') as VerificationMethod,
    status,
    verifiedMethod: (session.verifiedMethod as VerificationMethod | null) ?? null,
    orderCodeConfirmed: session.orderCodeConfirmed,
    attemptsRemaining: Math.max(0, MAX_ATTEMPTS - session.failedAttempts),
    lockedUntil: lockedUntilMs,
    otpExpiresAt: session.codeExpiresAt.getTime(),
    resendAvailableAt: session.resendAvailableAt.getTime(),
    maskedPhone: maskPhoneShort(order.receiverPhone),
    demoOtp: session.otpCode,
    demo: true as const,
    // Dữ liệu đơn thật khớp toàn bộ giao diện /receive/*
    orderDetails: {
      code: order.code,
      status: order.status,
      serviceMode: order.serviceMode as 'LOCKER' | 'HOME' | 'INTERNATIONAL',
      serviceFee: order.serviceFee,
      fragile: order.fragile,
      serviceDetail: order.serviceDetail ? (JSON.parse(order.serviceDetail) as Record<string, unknown>) : null,
      senderMasked: maskName(order.senderName),
      receiverName: order.receiverName,
      receiverAddress: order.receiverAddress,
      itemName: order.itemName,
      sizeLabel: `${order.parcelSize} · ${order.estimatedWeightKg.toFixed(1).replace('.', ',')} kg`,
      lockerName,
      cellCode,
      lockerLabel: `${lockerName} · ngăn ${cellCode}`,
      deadlineLabel: formatDeadlineLabel(order.pickupDeadlineAt),
      payer: order.payer as 'sender' | 'receiver',
      paymentStatus: order.paymentStatus,
      shippingFee: order.shippingFee,
      overweightFee: order.overweightFee,
      insuranceFee: order.insuranceFee,
      discountAmount: order.discountAmount,
      voucherCode: order.voucherCode,
      baseOrderDue:
        order.payer === 'receiver' && order.paymentStatus !== 'PAID'
          ? Math.max(0, order.shippingFee + order.overweightFee + order.insuranceFee - order.discountAmount)
          : 0,
      totalAmount: order.payer === 'receiver' && order.paymentStatus !== 'PAID' ? order.totalAmount : 0,
      originalTotalAmount: order.totalAmount,
      escrowEnabled: order.escrowEnabled,
      escrowStatus: order.escrowStatus,
      evidenceMatchPct: order.evidenceMatchPct,
      openedAt: session.openedAt ? session.openedAt.toISOString() : null,
    },
  }
}

export type VerificationSnapshot = NonNullable<Awaited<ReturnType<typeof getVerificationSnapshot>>>

export async function transitionVerification(
  orderCode: string,
  action: VerificationAction,
  value = ''
): Promise<{ statusCode: number; snapshot: VerificationSnapshot; error?: string; duressTriggered?: boolean } | null> {
  const normalized = orderCode.trim().toUpperCase()
  const order = await prisma.order.findUnique({ where: { code: normalized } })
  if (!order) return null

  const session = await ensureVerificationSession(order.id, order.code, false)
  const highValue = order.declaredValue > 5_000_000
  const now = Date.now()

  const makeResult = async (statusCode = 200, error?: string, duressTriggered?: boolean) => ({
    statusCode,
    snapshot: (await getVerificationSnapshot(order.code))!,
    ...(error ? { error } : {}),
    ...(duressTriggered ? { duressTriggered } : {}),
  })

  if (session.verifiedMethod) return makeResult(200)

  if (session.lockedUntil && session.lockedUntil.getTime() > now) {
    return makeResult(423, 'Đơn đang tạm khóa 15 phút sau nhiều lần xác minh không thành công.')
  }

  if (highValue && action !== 'scan-id' && action !== 'verify-pin') {
    return makeResult(403, 'Đơn hàng trên 5 triệu bắt buộc xác minh bằng CCCD gắn chip.')
  }

  if (action === 'scan-id') {
    await prisma.verificationSession.update({
      where: { id: session.id },
      data: { verifiedMethod: 'id', verifiedAt: new Date(now) },
    })
    await recordAuditLog({
      category: 'SECURITY',
      actor: order.receiverName,
      targetId: order.code,
      message: `Xác minh thành công đơn ${order.code} bằng CCCD gắn chip`,
    })
    return makeResult(200)
  }

  if (action === 'verify-pin') {
    // Kiểm tra Duress PIN hoặc PIN thường của chủ đơn
    const user = order.userId ? await prisma.user.findUnique({ where: { id: order.userId } }) : null
    if (user?.duressEnabled && user.duressPinHash && verifySecret(value, user.duressPinHash)) {
      await prisma.verificationSession.update({
        where: { id: session.id },
        data: { verifiedMethod: 'qr-otp', verifiedAt: new Date(now) },
      })
      await recordAuditLog({
        category: 'DURESS',
        severity: 'CRITICAL',
        actor: user.fullName,
        targetId: order.code,
        message: `CẢNH BÁO IM LẶNG (Duress PIN): Người dùng mở ngăn ${order.assignedCellCode ?? 'B2'} đơn ${order.code} trong tình huống ép buộc. Đã gửi tín hiệu bảo vệ & hotline.`,
      })
      // Luôn trả về thành công bình thường để không gây nghi ngờ
      return makeResult(200, undefined, true)
    }

    if (user?.normalPinHash && verifySecret(value, user.normalPinHash)) {
      await prisma.verificationSession.update({
        where: { id: session.id },
        data: { verifiedMethod: 'qr-otp', verifiedAt: new Date(now) },
      })
      return makeResult(200)
    }

    return makeResult(401, 'Mã PIN chưa chính xác.')
  }

  if (action === 'resend-otp') {
    if (now < session.resendAvailableAt.getTime()) {
      return makeResult(429, 'Vui lòng đợi hết thời gian đếm ngược trước khi gửi lại mã.')
    }
    const nextOtp = generateOtp()
    await prisma.verificationSession.update({
      where: { id: session.id },
      data: {
        otpCode: nextOtp,
        codeExpiresAt: new Date(now + OTP_DURATION_MS),
        resendAvailableAt: new Date(now + RESEND_DELAY_MS),
      },
    })
    return makeResult(200)
  }

  if (action === 'confirm-order-code') {
    const normalizedInput = value.trim().toUpperCase().replace(/[- ]/g, '')
    const normalizedExpected = order.code.replace(/-/g, '')
    if (normalizedInput !== normalizedExpected) {
      const nextFailed = session.failedAttempts + 1
      const lockedUntil = nextFailed >= MAX_ATTEMPTS ? new Date(now + LOCK_DURATION_MS) : null
      await prisma.verificationSession.update({
        where: { id: session.id },
        data: { failedAttempts: nextFailed, lockedUntil },
      })
      return makeResult(
        lockedUntil ? 423 : 401,
        'Mã đơn chưa khớp. Hãy kiểm tra lại mã trên thông báo nhận hàng.'
      )
    }
    await prisma.verificationSession.update({
      where: { id: session.id },
      data: { orderCodeConfirmed: true },
    })
    return makeResult(200)
  }

  if (action === 'verify-otp') {
    const cleaned = value.replace(/\D/g, '')
    if (!/^\d{6}$/.test(cleaned)) {
      return makeResult(400, 'Nhập đủ 6 chữ số OTP.')
    }
    if (now >= session.codeExpiresAt.getTime()) {
      return makeResult(410, 'OTP đã hết hạn. Hãy gửi lại mã mới.')
    }
    if (cleaned !== session.otpCode) {
      const nextFailed = session.failedAttempts + 1
      const lockedUntil = nextFailed >= MAX_ATTEMPTS ? new Date(now + LOCK_DURATION_MS) : null
      await prisma.verificationSession.update({
        where: { id: session.id },
        data: { failedAttempts: nextFailed, lockedUntil },
      })
      return makeResult(lockedUntil ? 423 : 401, 'OTP chưa đúng. Kiểm tra mã và thử lại.')
    }

    await prisma.verificationSession.update({
      where: { id: session.id },
      data: { verifiedMethod: 'qr-otp', verifiedAt: new Date(now) },
    })
    await recordAuditLog({
      category: 'SECURITY',
      actor: order.receiverName,
      targetId: order.code,
      message: `Xác minh thành công đơn ${order.code} bằng QR + OTP`,
    })
    return makeResult(200)
  }

  return makeResult(400, 'Thao tác xác minh không hợp lệ.')
}

export async function completeReceivePaymentAndOpen(orderCode: string, method: 'wallet' | 'card') {
  const normalized = orderCode.trim().toUpperCase()
  const order = await prisma.order.findUnique({
    where: { code: normalized },
    include: { verification: true, trackingEvents: true },
  })
  if (!order) {
    return { ok: false as const, statusCode: 404, error: 'Không tìm thấy đơn hàng.' }
  }
  if (!order.verification?.verifiedMethod) {
    return {
      ok: false as const,
      statusCode: 403,
      error: 'Cần hoàn tất xác minh người nhận trước khi thanh toán và mở ngăn.',
    }
  }

  const now = new Date()
  const amountDue = order.payer === 'receiver' && order.paymentStatus !== 'PAID' ? order.totalAmount : 0

  await prisma.$transaction(async (tx) => {
    if (amountDue > 0) {
      await tx.payment.create({
        data: {
          orderId: order.id,
          payer: 'receiver',
          method,
          amount: amountDue,
          status: 'PAID',
          referenceCode: `PAY-${order.code}-${generateToken(4).toUpperCase()}`,
          paidAt: now,
        },
      })
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: 'PAID',
        paymentMethod: method === 'wallet' ? 'Ví điện tử' : 'Thẻ ngân hàng',
        status: 'COMPLETED',
        escrowStatus: order.escrowEnabled ? 'RELEASED' : order.escrowStatus,
        trackingStep: Math.max(order.trackingEvents.length - 1, 4),
        estimatedDeliveryLabel: 'Đã giao hàng',
      },
    })

    await tx.verificationSession.update({
      where: { id: order.verification!.id },
      data: { openedAt: now },
    })

    if (order.assignedCellCode && (order.destLockerId || order.originLockerId)) {
      await tx.lockerCell.updateMany({
        where: {
          lockerId: order.destLockerId ?? order.originLockerId ?? 'sunrise',
          code: order.assignedCellCode,
        },
        data: { state: 'OPENING', currentOrderId: null },
      })
    }

    // Hoàn tất toàn bộ mốc tracking
    for (const ev of order.trackingEvents) {
      await tx.trackingEvent.update({
        where: { id: ev.id },
        data: { state: 'completed', occurredAt: ev.occurredAt ?? now },
      })
    }

    // Cộng điểm & đơn hoàn tất cho thành viên nếu gắn tài khoản
    if (order.userId && order.status !== 'COMPLETED') {
      await tx.user.update({
        where: { id: order.userId },
        data: {
          completedOrders: { increment: 1 },
          greenPoints: { increment: 1 },
          co2SavedGrams: { increment: order.co2SavedGrams },
        },
      })
    }
  })

  await recordAuditLog({
    category: 'PAYMENT',
    actor: order.receiverName,
    targetId: order.code,
    message:
      amountDue > 0
        ? `Thanh toán ${amountDue.toLocaleString('vi-VN')} đ (${method === 'wallet' ? 'Ví điện tử' : 'Thẻ'}) và mở ngăn ${order.assignedCellCode ?? 'B2'} đơn ${order.code}`
        : `Mở ngăn ${order.assignedCellCode ?? 'B2'} đơn ${order.code} (đã thanh toán trước)`,
  })

  const snapshot = await getVerificationSnapshot(order.code)
  return { ok: true as const, statusCode: 200, snapshot }
}
