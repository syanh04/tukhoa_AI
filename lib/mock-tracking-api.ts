export type TrackingState = 'completed' | 'in_progress' | 'pending'

export type TrackingEvent = {
  id: string
  title: string
  detail: string
  time: string
  state: TrackingState
}

export type Locker = {
  id: string
  name: string
  address: string
  distance: string
  available: string
  occupancy: number
  lat: number
  lng: number
  recommended?: boolean
}

const route = [
  { lat: 10.7769, lng: 106.7009 },
  { lat: 10.7758, lng: 106.7002 },
  { lat: 10.7746, lng: 106.6994 },
  { lat: 10.7735, lng: 106.6987 },
  { lat: 10.7724, lng: 106.6980 },
]

const eventLabels = [
  { title: 'Đã gửi vào tủ A12', detail: 'Sunrise A12 · kiện hàng đã được niêm phong' },
  { title: 'Xe gom đã lấy hàng', detail: 'Tài xế Nguyễn Minh · xe BN-001' },
  { title: 'Đang giao đến tủ đích', detail: 'Đang di chuyển theo tuyến đường đã xác nhận' },
  { title: 'Đã đến tủ B07', detail: 'Tủ Bến Thành · đang chờ người nhận' },
  { title: 'Người nhận đã mở tủ', detail: 'Giao hàng hoàn tất' },
]

let eventIndex = 2
let selectedLockerId = 'sunrise'
let lastEventAt = Date.now() - 8 * 60_000

export const demoLockers: Locker[] = [
  { id: 'sunrise', name: 'Sunrise A12', address: '12 Nguyễn Huệ, Quận 1', distance: '350 m', available: 'S 8 · M 4 · L 2', occupancy: 42, lat: 10.7769, lng: 106.7009, recommended: true },
  { id: 'vincom', name: 'Vincom Đồng Khởi', address: '72 Lê Thánh Tôn, Quận 1', distance: '700 m', available: 'S 5 · M 2 · L 1', occupancy: 68, lat: 10.7771, lng: 106.7022 },
  { id: 'ben-thanh', name: 'Bến Bạch Đằng', address: '1 Tôn Đức Thắng, Quận 1', distance: '1,1 km', available: 'S 12 · M 7 · L 3', occupancy: 27, lat: 10.7733, lng: 106.7060 },
]

export function getMockTracking(orderId: string) {
  const progress = eventIndex / (eventLabels.length - 1)
  const segment = Math.min(Math.floor(progress * (route.length - 1)), route.length - 2)
  const segmentProgress = progress >= 1 ? 1 : progress * (route.length - 1) - segment
  const currentLocation = {
    lat: route[segment].lat + (route[segment + 1].lat - route[segment].lat) * segmentProgress,
    lng: route[segment].lng + (route[segment + 1].lng - route[segment].lng) * segmentProgress,
  }
  const updates: TrackingEvent[] = eventLabels.map((event, index) => ({
    id: `event-${index}`,
    ...event,
    time: index < eventIndex || (eventIndex === eventLabels.length - 1 && index === eventIndex)
      ? new Date(lastEventAt - (eventIndex - index) * 14 * 60_000).toISOString()
      : '',
    state: index < eventIndex || (eventIndex === eventLabels.length - 1 && index === eventIndex)
      ? 'completed'
      : index === eventIndex
        ? 'in_progress'
        : 'pending',
  }))

  return {
    orderId,
    senderName: 'Nguyễn Văn A',
    receiverName: 'Trần Thị Lan',
    declaredValue: 3_200_000,
    startLocation: { name: 'Tủ Sunrise A12', ...route[0] },
    endLocation: { name: 'Tủ Bến Thành B07', ...route[route.length - 1] },
    currentLocation,
    route,
    updates,
    estimatedDeliveryTime: eventIndex >= eventLabels.length - 1 ? 'Đã giao hàng' : eventIndex >= 3 ? 'Đã đến tủ đích' : '16:40 hôm nay',
    riskLevel: 'low' as const,
    selectedLockerId,
    updatedAt: new Date().toISOString(),
    demo: true,
  }
}

export function advanceMockTracking() {
  if (eventIndex < eventLabels.length - 1) {
    eventIndex += 1
    lastEventAt = Date.now()
  }
  return getMockTracking('TL-2057')
}

export function getMockLockers() {
  return {
    lockers: demoLockers.map((locker) => ({ ...locker, selected: locker.id === selectedLockerId })),
    selectedLockerId,
    updatedAt: new Date().toISOString(),
    demo: true,
  }
}

export function selectMockLocker(lockerId: string) {
  if (!demoLockers.some((locker) => locker.id === lockerId)) return null
  selectedLockerId = lockerId
  return getMockLockers()
}

export type MockTrackingSnapshot = ReturnType<typeof getMockTracking>
export type MockLockersSnapshot = ReturnType<typeof getMockLockers>
