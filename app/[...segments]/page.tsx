import SmartLockerApp from '@/components/smartlocker-app'
import { getLockersSnapshot, getTrackingSnapshot } from '@/lib/server/lockers'
import { getVerificationSnapshot } from '@/lib/server/verification'

export const dynamic = 'force-dynamic'

type RouteProps = {
  params: Promise<{ segments: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const routeTitles: Record<string, string> = {
  compact: 'Bản xem trước giao diện thu gọn (Kiểu cây & Thanh cuộn)',
  login: 'Đăng nhập thành viên',
  register: 'Đăng ký nhanh',
  'verify-phone': 'Xác thực số điện thoại',
  member: 'Trang chủ thành viên',
  track: 'Theo dõi đơn hàng',
  'device/confirm': 'Xác nhận đăng nhập tủ',
  kiosk: 'Trang chủ tủ',
  'kiosk/send': 'Gửi hàng không cần tài khoản',
  'kiosk/verify': 'Xác minh số điện thoại',
  'kiosk/items': 'Hàng hoá và thanh toán',
  'kiosk/success': 'Gửi hàng thành công',
  'kiosk/member': 'Thành viên đăng nhập nhanh',
  'kiosk/receive': 'Nhận hàng',
}

export async function generateMetadata({ params }: Pick<RouteProps, 'params'>) {
  const { segments } = await params
  const key = segments.join('/')
  const title = routeTitles[key] ?? 'Gửi nhận thông minh'
  return { title: `${title} · SmartLocker AI`, description: `${title} với SmartLocker AI.` }
}

export default async function RoutePage({ params, searchParams }: RouteProps) {
  const [{ segments }, query] = await Promise.all([params, searchParams])
  const route = `/${segments.join('/')}`
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string') search.set(key, value)
    else if (Array.isArray(value)) value.forEach((item) => search.append(key, item))
  }

  let initialTracking = undefined
  if (route.startsWith('/orders/')) {
    const orderCode = segments[1] || 'TL-2057'
    initialTracking = (await getTrackingSnapshot(orderCode)) ?? undefined
  }

  const initialLockers = route === '/lockers' ? await getLockersSnapshot() : undefined

  const receiverRoute = [
    '/receive',
    '/receive/order',
    '/receive/verify',
    '/receive/pay',
    '/receive/done',
  ].includes(route)

  let initialVerification = undefined
  if (receiverRoute) {
    const requestedOrderId =
      search.get('orderId') || (search.get('value') === 'high' ? 'TL-6205' : 'TL-2058')
    initialVerification =
      (await getVerificationSnapshot(requestedOrderId)) ??
      (await getVerificationSnapshot('TL-2058')) ??
      undefined
  }

  return (
    <SmartLockerApp
      route={route}
      query={search.toString()}
      initialTracking={initialTracking}
      initialLockers={initialLockers}
      initialVerification={initialVerification}
    />
  )
}
