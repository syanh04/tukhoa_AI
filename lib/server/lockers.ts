import { prisma } from './prisma'
import { recordAuditLog } from './audit'
import type { CompartmentType, ParcelSize } from './pricing'

const CELL_STATE_LABELS: Record<string, 'Trống' | 'Đang giữ' | 'Có hàng' | 'Đang mở' | 'Lỗi'> = {
  AVAILABLE: 'Trống',
  RESERVED: 'Đang giữ',
  OCCUPIED: 'Có hàng',
  OPENING: 'Đang mở',
  FAULT: 'Lỗi',
}

function buildDynamicRoute(
  start: { lat: number; lng: number },
  end: { lat: number; lng: number }
): Array<{ lat: number; lng: number }> {
  const sameSpot =
    Math.abs(start.lat - end.lat) < 0.0005 && Math.abs(start.lng - end.lng) < 0.0005

  // Nếu gửi & nhận tại cùng 1 trạm tủ (hoặc shipper lấy tận nhà quanh trạm tủ đó) -> tạo lộ trình thực tế bán kính ~800m quanh đúng vị trí tủ đó
  if (sameSpot) {
    return [
      { lat: Number((start.lat + 0.0042).toFixed(6)), lng: Number((start.lng - 0.0038).toFixed(6)) },
      { lat: Number((start.lat + 0.0031).toFixed(6)), lng: Number((start.lng - 0.0019).toFixed(6)) },
      { lat: Number((start.lat + 0.0018).toFixed(6)), lng: Number((start.lng - 0.0008).toFixed(6)) },
      { lat: Number((start.lat + 0.0008).toFixed(6)), lng: Number((start.lng - 0.0003).toFixed(6)) },
      { lat: start.lat, lng: start.lng },
    ]
  }

  // Nội suy 5 mốc đường đi tự nhiên giữa tủ gửi và tủ đích (dù ở Sài Gòn, Hà Nội, Đà Nẵng hay liên vùng)
  const dLat = end.lat - start.lat
  const dLng = end.lng - start.lng
  // Độ lệch ngang nhẹ mô phỏng trục đường phố thực tế
  const perpLat = -dLng * 0.12
  const perpLng = dLat * 0.12

  return [
    { lat: start.lat, lng: start.lng },
    {
      lat: Number((start.lat + dLat * 0.25 + perpLat * 0.6).toFixed(6)),
      lng: Number((start.lng + dLng * 0.25 + perpLng * 0.6).toFixed(6)),
    },
    {
      lat: Number((start.lat + dLat * 0.52 + perpLat).toFixed(6)),
      lng: Number((start.lng + dLng * 0.52 + perpLng).toFixed(6)),
    },
    {
      lat: Number((start.lat + dLat * 0.78 + perpLat * 0.45).toFixed(6)),
      lng: Number((start.lng + dLng * 0.78 + perpLng * 0.45).toFixed(6)),
    },
    { lat: end.lat, lng: end.lng },
  ]
}

export async function getLockersSnapshot(cityFilter?: string) {
  const allLockers = await prisma.locker.findMany({
    include: { cells: { orderBy: { code: 'asc' } } },
    orderBy: [{ city: 'asc' }, { recommended: 'desc' }, { name: 'asc' }],
  })

  const filtered =
    cityFilter && cityFilter !== 'ALL'
      ? allLockers.filter((l) => l.city === cityFilter)
      : allLockers

  const targetList = filtered.length > 0 ? filtered : allLockers
  const selected = targetList.find((l) => l.isSelected) ?? targetList[0]
  const cities = Array.from(new Set(allLockers.map((l) => l.city)))

  const formatted = targetList.map((locker) => {
    const standardCells = locker.cells.filter((c) => c.compartmentType === 'STANDARD')
    const coldCells = locker.cells.filter((c) => c.compartmentType === 'COLD')

    const availS = standardCells.filter((c) => c.size === 'S' && c.state === 'AVAILABLE').length
    const availM = standardCells.filter((c) => c.size === 'M' && c.state === 'AVAILABLE').length
    const availL = standardCells.filter((c) => c.size === 'L' && c.state === 'AVAILABLE').length
    const availCold = coldCells.filter((c) => c.state === 'AVAILABLE').length

    const totalAll = locker.cells.length || 1
    const totalAvailable = availS + availM + availL + availCold
    const used = locker.cells.filter((c) => c.state !== 'AVAILABLE').length
    const occupancy = Math.round((used / totalAll) * 100)

    return {
      id: locker.id,
      code: locker.code,
      name: locker.name,
      city: locker.city,
      address: locker.address,
      distance: locker.distanceLabel,
      available:
        availCold > 0
          ? `S ${availS} · M ${availM} · L ${availL} · Lạnh ${availCold}`
          : `S ${availS} · M ${availM} · L ${availL}`,
      availableCounts: {
        S: availS,
        M: availM,
        L: availL,
        COLD: availCold,
        totalAvailable,
        totalCells: locker.cells.length,
      },
      occupancy,
      lat: locker.lat,
      lng: locker.lng,
      recommended: locker.recommended,
      selected: selected ? locker.id === selected.id : false,
      online: locker.online,
      cells: locker.cells.map((c) => ({
        id: c.id,
        code: c.code,
        size: c.size as 'S' | 'M' | 'L',
        compartmentType: c.compartmentType as 'STANDARD' | 'COLD',
        rawState: c.state,
        state: CELL_STATE_LABELS[c.state] ?? 'Trống',
        temperatureC: c.temperatureC,
        currentOrderId: c.currentOrderId,
      })),
    }
  })

  return {
    lockers: formatted,
    cities,
    activeCity: cityFilter && cityFilter !== 'ALL' ? cityFilter : 'ALL',
    selectedLockerId: selected?.id ?? 'sunrise',
    updatedAt: new Date().toISOString(),
    demo: false,
  }
}

export async function selectLockerById(lockerId: string, cityFilter?: string) {
  const existing = await prisma.locker.findUnique({ where: { id: lockerId } })
  if (!existing) return null

  await prisma.$transaction([
    prisma.locker.updateMany({ data: { isSelected: false } }),
    prisma.locker.update({ where: { id: lockerId }, data: { isSelected: true } }),
  ])

  await recordAuditLog({
    category: 'LOCKER',
    actor: 'Người dùng',
    targetId: existing.code,
    message: `Đã chọn trạm tủ ${existing.name} (${existing.city})`,
  })

  return getLockersSnapshot(cityFilter)
}

export async function allocateAvailableCell(
  lockerId: string,
  preferredSize: ParcelSize = 'M',
  compartmentType: CompartmentType = 'STANDARD',
  orderCode?: string,
  preferredCellCode?: string
) {
  // 1. Nếu khách chủ động chọn đích danh 1 khoang cụ thể trên sơ đồ tủ và khoang đó đang Trống
  if (preferredCellCode) {
    const cleanCode = preferredCellCode.trim().toUpperCase()
    const chosen = await prisma.lockerCell.findFirst({
      where: {
        lockerId,
        code: cleanCode,
        state: 'AVAILABLE',
      },
    })
    if (chosen) {
      return prisma.lockerCell.update({
        where: { id: chosen.id },
        data: {
          state: 'RESERVED',
          currentOrderId: orderCode ?? null,
        },
      })
    }
  }

  // 2. Cấp khoang trống đúng loại (STANDARD hoặc COLD) ưu tiên đúng kích cỡ hoặc lớn hơn
  const sizeOrder: ParcelSize[] =
    preferredSize === 'S' ? ['S', 'M', 'L'] : preferredSize === 'M' ? ['M', 'L', 'S'] : ['L', 'M', 'S']

  for (const size of sizeOrder) {
    const cell = await prisma.lockerCell.findFirst({
      where: {
        lockerId,
        compartmentType,
        size,
        state: 'AVAILABLE',
      },
      orderBy: { code: 'asc' },
    })

    if (cell) {
      return prisma.lockerCell.update({
        where: { id: cell.id },
        data: {
          state: 'RESERVED',
          currentOrderId: orderCode ?? null,
        },
      })
    }
  }

  return null
}

export async function getTrackingSnapshot(orderCode: string) {
  const normalized = orderCode.trim().toUpperCase()
  const order = await prisma.order.findUnique({
    where: { code: normalized },
    include: {
      originLocker: true,
      destLocker: true,
      trackingEvents: { orderBy: { stepIndex: 'asc' } },
    },
  })

  if (!order) return null

  const totalSteps = Math.max(order.trackingEvents.length, 5)
  const step = Math.min(order.trackingStep, totalSteps - 1)
  const progress = step / (totalSteps - 1)

  const startCoord = order.originLocker
    ? {
        name: `Tủ ${order.originLocker.name}`,
        city: order.originLocker.city,
        lat: order.originLocker.lat,
        lng: order.originLocker.lng,
      }
    : { name: 'Tủ Sunrise A12', city: 'Thành phố Hồ Chí Minh', lat: 10.7744, lng: 106.7035 }

  const endCoord = order.destLocker
    ? {
        name: `Tủ ${order.destLocker.name}`,
        city: order.destLocker.city,
        lat: order.destLocker.lat,
        lng: order.destLocker.lng,
      }
    : { name: startCoord.name, city: startCoord.city, lat: startCoord.lat, lng: startCoord.lng }

  const routePoints = buildDynamicRoute(startCoord, endCoord)
  const segment = Math.min(Math.floor(progress * (routePoints.length - 1)), routePoints.length - 2)
  const segmentProgress = progress >= 1 ? 1 : progress * (routePoints.length - 1) - segment

  const currentLocation = {
    lat: routePoints[segment].lat + (routePoints[segment + 1].lat - routePoints[segment].lat) * segmentProgress,
    lng: routePoints[segment].lng + (routePoints[segment + 1].lng - routePoints[segment].lng) * segmentProgress,
  }

  const updates = order.trackingEvents.map((ev) => ({
    id: ev.id,
    title: ev.title,
    detail: ev.detail,
    time: ev.occurredAt ? ev.occurredAt.toISOString() : '',
    state: ev.state as 'completed' | 'in_progress' | 'pending',
  }))

  const estimatedDeliveryTime =
    step >= totalSteps - 1
      ? 'Đã giao hàng'
      : step >= totalSteps - 2
        ? 'Đã đến điểm nhận'
        : order.estimatedDeliveryLabel

  return {
    orderId: order.code,
    serviceMode: order.serviceMode,
    status: order.status,
    itemName: order.itemName,
    senderName: order.senderName,
    receiverName: order.receiverName,
    declaredValue: order.declaredValue,
    assignedCellCode: order.assignedCellCode ?? 'B2',
    startLocation: startCoord,
    endLocation: endCoord,
    currentLocation,
    route: routePoints,
    updates,
    estimatedDeliveryTime,
    riskLevel: order.riskLevel as 'low' | 'medium' | 'high',
    riskScore: order.riskScore,
    riskReason: order.riskReason ?? 'Nhất quán dữ liệu',
    selectedLockerId: order.destLockerId ?? order.originLockerId ?? 'sunrise',
    updatedAt: order.updatedAt.toISOString(),
    demo: false,
  }
}

export async function advanceOrderTracking(orderCode: string) {
  const normalized = orderCode.trim().toUpperCase()
  const order = await prisma.order.findUnique({
    where: { code: normalized },
    include: { trackingEvents: { orderBy: { stepIndex: 'asc' } } },
  })

  if (!order) return null

  const maxStep = Math.max(order.trackingEvents.length - 1, 0)
  if (order.trackingStep >= maxStep) {
    return getTrackingSnapshot(normalized)
  }

  const nextStep = order.trackingStep + 1
  const now = new Date()

  const nextOrderStatus =
    nextStep === 0
      ? 'DROPPED_OFF'
      : nextStep === 1 || nextStep === 2
        ? 'IN_TRANSIT'
        : nextStep === 3
          ? 'READY_FOR_PICKUP'
          : 'COMPLETED'

  const nextEta =
    nextStep >= maxStep ? 'Đã giao hàng' : nextStep === maxStep - 1 ? 'Đã đến điểm nhận' : order.estimatedDeliveryLabel

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: {
        trackingStep: nextStep,
        status: nextOrderStatus,
        estimatedDeliveryLabel: nextEta,
      },
    }),
    ...order.trackingEvents.map((ev) => {
      const isCompleted = ev.stepIndex < nextStep || (nextStep === maxStep && ev.stepIndex === maxStep)
      const isInProgress = !isCompleted && ev.stepIndex === nextStep
      return prisma.trackingEvent.update({
        where: { id: ev.id },
        data: {
          state: isCompleted ? 'completed' : isInProgress ? 'in_progress' : 'pending',
          occurredAt: isCompleted ? ev.occurredAt ?? now : null,
        },
      })
    }),
  ])

  const reachedEvent = order.trackingEvents.find((e) => e.stepIndex === nextStep)
  await recordAuditLog({
    category: 'ORDER',
    actor: 'Hệ thống vận hành',
    targetId: order.code,
    message: `Cập nhật hành trình đơn ${order.code}: ${reachedEvent?.title ?? nextOrderStatus}`,
  })

  return getTrackingSnapshot(normalized)
}

export type LockersData = Awaited<ReturnType<typeof getLockersSnapshot>>
export type TrackingData = NonNullable<Awaited<ReturnType<typeof getTrackingSnapshot>>>
