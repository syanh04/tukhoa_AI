'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Fingerprint,
  FolderTree,
  Globe,
  Home,
  MapPin,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react'
import { ExpandableMap } from '@/components/interactive-map'
import { BrandMark, MainShell, Pill, QR } from '@/components/ui-kit'
import { apiRequest, swrJsonFetcher } from '@/lib/api'
import type { LockersData } from '@/lib/server/lockers'
import type { VerificationSnapshot } from '@/lib/server/verification'

type CompactTab = 'home' | 'send' | 'receive' | 'lockers'
type ServiceMode = 'LOCKER' | 'HOME' | 'INTERNATIONAL'
type SendBranch = 'route' | 'people' | 'item'
type LockerSubView = 'stations' | 'cells'

const COUNTRIES = [
  { code: 'JP', name: 'Nhật Bản', label: '🇯🇵 Nhật Bản · Từ 390k (4–6 ngày)', samplePhone: '+81 90 1234 5678', samplePostal: '100-0001', sampleAddr: '2-4-1 Marunouchi, Tokyo', note: 'Cấm thịt, thực phẩm tươi sống chưa kiểm dịch.' },
  { code: 'SG', name: 'Singapore', label: '🇸🇬 Singapore · Từ 280k (2–4 ngày)', samplePhone: '+65 9123 4567', samplePostal: '238839', sampleAddr: '290 Orchard Road, Singapore', note: 'Cấm thuốc lá điện tử, chất lỏng >100ml.' },
  { code: 'KR', name: 'Hàn Quốc', label: '🇰🇷 Hàn Quốc · Từ 390k (4–6 ngày)', samplePhone: '+82 10 2345 6789', samplePostal: '04524', sampleAddr: '110 Sejong-daero, Seoul', note: 'Khai báo rõ mỹ phẩm, thực phẩm khô.' },
  { code: 'US', name: 'Hoa Kỳ', label: '🇺🇸 Hoa Kỳ · Từ 550k (5–8 ngày)', samplePhone: '+1 415 555 0198', samplePostal: '94105', sampleAddr: '415 Mission St, San Francisco', note: 'FDA nghiêm ngặt: cấm thịt, hạt giống, pin rời.' },
  { code: 'AU', name: 'Úc', label: '🇦🇺 Úc · Từ 550k (5–8 ngày)', samplePhone: '+61 412 345 678', samplePostal: '2000', sampleAddr: '488 George St, Sydney NSW', note: 'Kiểm dịch sinh học chặt: cấm đồ tươi, hạt giống.' },
  { code: 'EU', name: 'Châu Âu', label: '🇪🇺 Châu Âu · Từ 550k (5–8 ngày)', samplePhone: '+49 151 2345 6789', samplePostal: '10117', sampleAddr: 'Unter den Linden 77, Berlin', note: 'Bắt buộc khai tờ khai điện tử CN23.' },
] as const

const TIME_SLOTS = [
  'Sáng (08:00–12:00) · Miễn phụ phí',
  'Chiều (13:30–17:30) · Miễn phụ phí',
  'Tối (18:00–21:00) · +8.000đ',
  'Hỏa tốc 45 phút · +15.000đ',
]

const FEATURE_TREE = [
  {
    id: 'shipping',
    title: 'Dịch vụ vận chuyển mở rộng',
    badge: '4 mục',
    summary: 'Lấy tận nhà · Giao từ tủ về nhà · Quốc tế 6 nước · Gửi nhờ người mang',
    children: [
      { label: 'Shipper lấy hàng tận nhà', sub: 'Hẹn khung giờ · vắng nhà tự cất vào tủ', href: '/send/1?mode=home', tag: '22k+' },
      { label: 'Đổi từ Tủ sang Giao tận nhà', sub: 'Yêu cầu Shipper lấy từ tủ giao tới cửa', href: '/receive?mode=home', tag: '+18k' },
      { label: 'Gửi hàng Quốc tế xuyên biên giới', sub: '6 quốc gia · AI kiểm hải quan CN23 · DDP/DDU', href: '/send/1?mode=international', tag: '6 nước' },
      { label: 'Gửi nhờ người tiện đường (Peer Carry)', sub: 'Ghép người xác thực CCCD · giữ tiền Escrow', href: '/carry', tag: 'Tiết kiệm' },
    ],
  },
  {
    id: 'smart-locker',
    title: 'Tiện ích tủ thông minh & An ninh',
    badge: '5 mục',
    summary: 'Khoang lạnh 2–8°C · Chia sẻ mã · Gia đình · PIN khẩn cấp · Tranh chấp AI',
    children: [
      { label: 'Tủ giữ nhiệt lạnh 2–8°C', sub: 'Biểu đồ nhiệt độ cảm biến thời gian thực', href: '/cold', tag: 'IoT Lạnh' },
      { label: 'Chia sẻ quyền mở tủ tạm thời', sub: 'Cấp link giới hạn giờ + OTP cho người lấy hộ', href: '/shares', tag: 'Ủy quyền' },
      { label: 'Chế độ Gia đình & Trợ năng', sub: 'Chữ lớn, hướng dẫn đơn giản cho người thân', href: '/family', tag: 'Gia đình' },
      { label: 'Mã PIN chống ép buộc (Duress PIN)', sub: 'Báo động ngầm về trung tâm khi bị đe dọa', href: '/settings/security', tag: 'An ninh' },
      { label: 'Đối chiếu bằng chứng & Tranh chấp AI', sub: 'So khớp ảnh và cân nặng lúc gửi / lúc mở', href: '/disputes', tag: 'AI 98%' },
    ],
  },
  {
    id: 'member',
    title: 'Tài khoản Thành viên & Điểm xanh',
    badge: '4 mục',
    summary: 'Hồ sơ đơn hàng · Hạng thẻ & Voucher · Giảm CO₂ · Đăng nhập OTP',
    children: [
      { label: 'Trang chủ Thành viên & Đơn gần đây', sub: 'Quản lý lịch sử gửi nhận & ghép đôi tủ nhanh', href: '/member', tag: 'Hồ sơ' },
      { label: 'Hạng thành viên & Ví Voucher', sub: 'Kích hoạt mã giảm cước & miễn phí bảo hiểm', href: '/account/membership', tag: 'Ưu đãi' },
      { label: 'Tích điểm Xanh (CO₂ Saved)', sub: 'Đổi điểm gộp chuyến xe lấy lượt gửi miễn phí', href: '/rewards', tag: 'ESG' },
      { label: 'Đăng nhập / Đăng ký định danh', sub: 'Xác thực SĐT di động Việt Nam & mật khẩu', href: '/login', tag: 'Auth' },
    ],
  },
  {
    id: 'hardware-ops',
    title: 'Màn hình Kiosk Tủ vật lý & Quản trị',
    badge: '4 mục',
    summary: 'Màn hình cảm ứng tại tủ · Ghép đôi QR · Điều hành Admin & IoT',
    children: [
      { label: 'Màn hình cảm ứng tại Tủ (Kiosk UI)', sub: 'Gửi không cần tài khoản & nhận hàng tại trạm', href: '/kiosk', tag: 'Kiosk' },
      { label: 'Ghép đôi Điện thoại – Màn hình Tủ', sub: 'Quét QR đồng bộ phiên thao tác trực tiếp', href: '/demo', tag: 'Sync' },
      { label: 'Trung tâm vận hành Admin & Rủi ro', sub: 'Giám sát 8 trạm tủ, duyệt rủi ro, mở khẩn cấp', href: '/admin', tag: 'Admin' },
      { label: 'Danh mục toàn bộ 37 màn hình gốc', sub: 'Thư viện kiểm thử chi tiết từng trạng thái', href: '/screens', tag: '37 màn' },
    ],
  },
]

export default function CompactPreview({ initialTab = 'home' }: { initialTab?: CompactTab }) {
  const [tab, setTab] = useState<CompactTab>(initialTab)
  const [openTreeIds, setOpenTreeIds] = useState<Record<string, boolean>>({ shipping: true })
  const [showA11y, setShowA11y] = useState(false)
  const [largeType, setLargeType] = useState(false)
  const [quickTrackCode, setQuickTrackCode] = useState('TL-2058')

  // --- Luồng Gửi hàng 3 Nhánh thông minh (rút từ 4 bước xuống 3 nhánh gọn) ---
  const [activeBranch, setActiveBranch] = useState<SendBranch>('route')
  const [serviceMode, setServiceMode] = useState<ServiceMode>('LOCKER')
  const [declaredValue, setDeclaredValue] = useState(3_200_000)
  const [homeTimeSlot, setHomeTimeSlot] = useState(TIME_SLOTS[1])
  const [homeDirection, setHomeDirection] = useState<'DOOR_TO_DOOR' | 'PICKUP_TO_LOCKER'>('DOOR_TO_DOOR')
  const [intlCountry, setIntlCountry] = useState<string>('JP')
  const [intlSpeed, setIntlSpeed] = useState<'STANDARD' | 'EXPRESS'>('STANDARD')

  const [senderCity, setSenderCity] = useState('Thành phố Hồ Chí Minh')
  const [originLockerId, setOriginLockerId] = useState('sunrise')
  const [preferredCellCode, setPreferredCellCode] = useState('')
  const [showSendCellDrawer, setShowSendCellDrawer] = useState(false)

  const [receiverCity, setReceiverCity] = useState('Hà Nội')
  const [destLockerId, setDestLockerId] = useState('utt-hn')

  const [editingPerson, setEditingPerson] = useState<'none' | 'sender' | 'receiver'>('none')
  const [senderName, setSenderName] = useState('Nguyễn Văn Minh')
  const [senderPhone, setSenderPhone] = useState('0901 234 118')
  const [senderCccd, setSenderCccd] = useState('079098001234')
  const [senderAddress, setSenderAddress] = useState('12 Lê Lợi, Phường Bến Nghé')
  const [receiverName, setReceiverName] = useState('Trần Thị Lan')
  const [receiverPhone, setReceiverPhone] = useState('0987 654 214')
  const [receiverAddress, setReceiverAddress] = useState('45 Trần Duy Hưng, Cầu Giấy')

  const [itemCategory, setItemCategory] = useState('Quần áo & Phụ kiện')
  const [parcelSize, setParcelSize] = useState<'S' | 'M' | 'L'>('M')
  const [compartmentType, setCompartmentType] = useState<'STANDARD' | 'COLD'>('STANDARD')
  const [fragile, setFragile] = useState(false)
  const [payer, setPayer] = useState<'sender' | 'receiver'>('sender')
  const [quoteTotal, setQuoteTotal] = useState<number>(28_000)
  const [quoteBreakdown, setQuoteBreakdown] = useState({
    shippingFee: 16_000,
    serviceFee: 0,
    insuranceFee: 12_000,
  })
  const [showFeeTree, setShowFeeTree] = useState(false)
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [createdOrder, setCreatedOrder] = useState<{ code: string; cell: string; qr: string; lockerName: string } | null>(null)
  const [orderError, setOrderError] = useState('')

  // --- Dữ liệu Tủ khóa thực tế từ API ---
  const [browseCity, setBrowseCity] = useState<string>('Hà Nội')
  const [selectedBrowseId, setSelectedBrowseId] = useState('utt-hn')
  const [lockerSubView, setLockerSubView] = useState<LockerSubView>('stations')
  const [cellFilter, setCellFilter] = useState<'ALL' | 'S' | 'M' | 'L' | 'COLD'>('ALL')

  const { data: lockersData, mutate: mutateLockers } = useSWR<LockersData>('/api/lockers', swrJsonFetcher, {
    refreshInterval: 10000,
  })
  const allLockers = lockersData?.lockers ?? []
  const senderLockers = allLockers.filter((l) => l.city === senderCity)
  const receiverLockers = allLockers.filter((l) => l.city === receiverCity)
  const browseLockers = browseCity === 'ALL' ? allLockers : allLockers.filter((l) => l.city === browseCity)

  const activeOrigin = senderLockers.find((l) => l.id === originLockerId) ?? senderLockers[0] ?? allLockers[0]
  const activeDest = receiverLockers.find((l) => l.id === destLockerId) ?? receiverLockers[0] ?? allLockers[0]
  const activeBrowseLocker =
    browseLockers.find((l) => l.id === selectedBrowseId) ?? browseLockers[0] ?? allLockers[0]

  // --- Nhận hàng gọn (cho phép gõ mã bất kỳ + gợi ý 1 chạm) ---
  const [receiveCodeDraft, setReceiveCodeDraft] = useState('TL-2058')
  const [receiveOrderId, setReceiveOrderId] = useState('TL-2058')
  const [receiveMode, setReceiveMode] = useState<'LOCKER' | 'HOME'>('LOCKER')
  const [otpInput, setOtpInput] = useState('')
  const [receiveMsg, setReceiveMsg] = useState('')
  const [receiveIsErr, setReceiveIsErr] = useState(false)
  const [homeDeliveryAddr, setHomeDeliveryAddr] = useState('54 Triều Khúc, Thanh Xuân, Hà Nội')
  const [showOrderDetailTree, setShowOrderDetailTree] = useState(false)

  const { data: verifySnap, error: verifyErr, mutate: mutateVerify } = useSWR<VerificationSnapshot>(
    tab === 'receive' && receiveOrderId ? `/api/verification?orderId=${encodeURIComponent(receiveOrderId)}` : null,
    swrJsonFetcher
  )

  const countrySpec = COUNTRIES.find((c) => c.code === intlCountry) ?? COUNTRIES[0]

  useEffect(() => {
    let mounted = true
    apiRequest<{
      shippingFee: number
      serviceFee: number
      insuranceFee: number
      totalAmount: number
    }>('/api/orders/quote', {
      method: 'POST',
      body: {
        serviceMode,
        compartmentType,
        declaredValue,
        parcelSize,
        weightKg: parcelSize === 'S' ? 0.8 : parcelSize === 'M' ? 1.5 : 3.2,
        payer: serviceMode === 'INTERNATIONAL' ? 'sender' : payer,
        fragile,
        homeDirection,
        homeTimeSlot: homeTimeSlot.split(' · ')[0],
        intlCountry,
        intlSpeed,
        intlTaxTerm: 'DDP',
        exportPacking: true,
      },
    }).then((res) => {
      if (mounted && res.ok) {
        setQuoteTotal(res.data.totalAmount)
        setQuoteBreakdown({
          shippingFee: res.data.shippingFee,
          serviceFee: res.data.serviceFee ?? 0,
          insuranceFee: res.data.insuranceFee,
        })
      }
    })
    return () => {
      mounted = false
    }
  }, [serviceMode, compartmentType, declaredValue, parcelSize, payer, fragile, homeDirection, homeTimeSlot, intlCountry, intlSpeed])

  function toggleTree(id: string) {
    setOpenTreeIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function handleSelectMode(next: ServiceMode) {
    setServiceMode(next)
    if (next === 'INTERNATIONAL') {
      setReceiverPhone(countrySpec.samplePhone)
      setReceiverAddress(countrySpec.sampleAddr)
    } else if (receiverPhone.startsWith('+')) {
      setReceiverPhone('0987 654 214')
      setReceiverAddress('45 Trần Duy Hưng, Cầu Giấy')
    }
  }

  async function handleCompactCreateOrder() {
    setCreatingOrder(true)
    setOrderError('')
    const res = await apiRequest<{
      ok: boolean
      order: { code: string; assignedCellCode?: string; dropQrToken?: string; originLockerName?: string }
    }>('/api/orders', {
      method: 'POST',
      body: {
        channel: 'APP',
        serviceMode,
        compartmentType,
        declaredValue,
        itemName: `${itemCategory} (${parcelSize})`,
        itemCategory,
        parcelSize,
        estimatedWeightKg: parcelSize === 'S' ? 0.8 : parcelSize === 'M' ? 1.5 : 3.2,
        pledgeAccepted: true,
        fragile,
        homeDirection,
        homeTimeSlot: homeTimeSlot.split(' · ')[0],
        fallbackToLocker: true,
        intlCountry,
        intlSpeed,
        intlTaxTerm: 'DDP',
        intlPostalCode: countrySpec.samplePostal,
        intlItemEn: 'Gift & Dry Goods',
        exportPacking: true,
        senderName,
        senderPhone,
        senderCccd,
        senderAddress,
        senderCity,
        senderWard: 'Phường Bến Nghé',
        receiverName,
        receiverPhone,
        receiverCccd: serviceMode === 'INTERNATIONAL' ? undefined : '001300012345',
        receiverAddress,
        receiverCity: serviceMode === 'INTERNATIONAL' ? countrySpec.name : receiverCity,
        receiverWard: 'Phường Trung Hoà',
        originLockerId: activeOrigin?.id || 'sunrise',
        destLockerId: serviceMode === 'INTERNATIONAL' ? activeOrigin?.id || 'sunrise' : activeDest?.id || 'utt-hn',
        preferredCellCode: preferredCellCode || undefined,
        payer: serviceMode === 'INTERNATIONAL' ? 'sender' : payer,
        paymentMethod: 'Chuyển khoản QR',
        escrowEnabled: declaredValue > 5_000_000,
      },
    })
    setCreatingOrder(false)
    if (!res.ok) {
      setOrderError(res.error)
      return
    }
    await mutateLockers()
    setCreatedOrder({
      code: res.data.order.code,
      cell: res.data.order.assignedCellCode || preferredCellCode || 'A14',
      qr: res.data.order.dropQrToken || `SL-DROP-${res.data.order.code}`,
      lockerName: activeOrigin?.name || 'SmartLocker',
    })
  }

  function applyLookupOrder(nextCode: string) {
    const clean = nextCode.trim().toUpperCase()
    if (!clean) return
    setReceiveCodeDraft(clean)
    setReceiveOrderId(clean)
    setReceiveMsg('')
    setReceiveIsErr(false)
    setOtpInput('')
  }

  async function handleVerifyOtp() {
    const codeToUse = otpInput.trim() || verifySnap?.demoOtp || ''
    const res = await apiRequest<{ status?: string }>(`/api/verification?orderId=${encodeURIComponent(receiveOrderId)}`, {
      method: 'POST',
      body: { action: 'verify-otp', value: codeToUse },
    })
    if (res.ok) {
      await mutateVerify()
      setReceiveIsErr(false)
      setReceiveMsg(`Đã xác thực & kích hoạt mở ngăn ${verifySnap?.orderDetails.cellCode ?? 'B2'} cho đơn ${receiveOrderId}!`)
    } else {
      setReceiveIsErr(true)
      setReceiveMsg(res.error)
    }
  }

  async function handleScheduleHomeDelivery() {
    const res = await apiRequest(`/api/orders/${encodeURIComponent(receiveOrderId)}/home-delivery`, {
      method: 'POST',
      body: {
        address: homeDeliveryAddr,
        timeSlot: 'Chiều (13:30–17:30)',
        note: 'Gọi trước 10 phút',
      },
    })
    if (res.ok) {
      await mutateVerify()
      setReceiveIsErr(false)
      setReceiveMsg(`Đã chuyển đơn ${receiveOrderId} sang Shipper giao tận nhà (${homeDeliveryAddr}).`)
    } else {
      setReceiveIsErr(true)
      setReceiveMsg(res.error)
    }
  }

  function pickCellAndBook(lockerCity: string, lockerId: string, cellCode: string, sz: 'S' | 'M' | 'L', ct: 'STANDARD' | 'COLD') {
    setServiceMode('LOCKER')
    setSenderCity(lockerCity)
    setOriginLockerId(lockerId)
    setPreferredCellCode(cellCode)
    setParcelSize(sz)
    setCompartmentType(ct)
    setActiveBranch('item')
    setTab('send')
  }

  const routeSummaryText =
    serviceMode === 'LOCKER'
      ? `Tại tủ · ${activeOrigin?.name?.split(' · ')[0] ?? 'Sunrise'} → ${activeDest?.name?.split(' · ')[0] ?? 'UTT'}${preferredCellCode ? ` (${preferredCellCode})` : ''}`
      : serviceMode === 'HOME'
        ? `Tận nhà · ${homeTimeSlot.split(' · ')[0]}`
        : `Quốc tế · ${countrySpec.name} (${intlSpeed === 'EXPRESS' ? 'Express' : 'Tiêu chuẩn'})`

  return (
    <MainShell role={tab === 'receive' ? 'receiver' : 'sender'}>
      <div className={`compact-root ${largeType ? 'large-type' : ''}`}>
        {/* Thanh nhận diện Bản Xem Trước */}
        <div className="cp-preview-bar">
          <span className="cp-preview-badge">
            <FolderTree size={12} />
            BẢN XEM TRƯỚC THU GỌN
          </span>
          <Link href="/" target="_blank" className="cp-compare-link">
            Xem bản cũ <ExternalLink size={11} />
          </Link>
        </div>

        {/* Header gọn */}
        <div className="cp-topbar">
          <BrandMark />
          <button
            type="button"
            className={`cp-icon-btn ${showA11y ? 'is-on' : ''}`}
            onClick={() => setShowA11y(!showA11y)}
            aria-label="Tuỳ chọn hiển thị"
            title="Cỡ chữ & Danh mục màn hình"
          >
            <SlidersHorizontal size={15} />
          </button>
        </div>

        {showA11y && (
          <div className="cp-popover">
            <label className="cp-toggle-row">
              <input type="checkbox" checked={largeType} onChange={(e) => setLargeType(e.target.checked)} />
              <span>Chữ lớn 115%</span>
            </label>
            <Link href="/screens" className="cp-mini-link">
              Thư viện 37 màn hình →
            </Link>
          </div>
        )}

        {/* Thanh 4 Tab cố định chia đều 4 cột — KHÔNG tràn ngang, KHÔNG cắt chữ */}
        <div className="cp-nav-grid" role="tablist" aria-label="Điều hướng chính">
          {(
            [
              ['home', 'Trang chủ'],
              ['send', 'Gửi hàng'],
              ['receive', 'Nhận hàng'],
              ['lockers', 'Trạm tủ'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`cp-nav-tab ${tab === id ? 'is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ================= TAB 1: TRANG CHỦ & CÂY CHỨC NĂNG ================= */}
        {tab === 'home' && (
          <div className="cp-pane">
            {/* 2 hành động chính + ô tra cứu mã đơn gọn trong 1 khối đầu trang */}
            <div className="cp-dual-cta">
              <button type="button" className="cp-cta-card is-sender" onClick={() => setTab('send')}>
                <span className="cp-cta-head">
                  <span className="cp-cta-icon">
                    <Package size={17} />
                  </span>
                  <strong>Gửi đồ ngay</strong>
                </span>
                <small>Tại tủ · Tận nhà · Quốc tế</small>
              </button>
              <button type="button" className="cp-cta-card is-receiver" onClick={() => setTab('receive')}>
                <span className="cp-cta-head">
                  <span className="cp-cta-icon">
                    <QrCode size={17} />
                  </span>
                  <strong>Nhận hàng</strong>
                </span>
                <small>QR/OTP · CCCD · Giao nhà</small>
              </button>
            </div>

            <div className="cp-quick-track">
              <Search size={14} className="muted" />
              <input
                aria-label="Nhập mã đơn tra cứu nhanh"
                value={quickTrackCode}
                onChange={(e) => setQuickTrackCode(e.target.value)}
                placeholder="Tra lộ trình đơn (VD: TL-2058)..."
              />
              <Link href={`/orders/${encodeURIComponent(quickTrackCode.trim() || 'TL-2057')}`} className="cp-track-btn">
                Theo dõi
              </Link>
            </div>

            {/* CÂY DANH MỤC TÍNH NĂNG (Đủ 17+ tính năng trong vùng cuộn có thanh cuộn rõ nét) */}
            <div className="cp-section-head">
              <span>
                <FolderTree size={13} /> CÂY TÍNH NĂNG (CUỘN &amp; CHẠM ĐỂ MỞ NHÁNH)
              </span>
              <button
                type="button"
                className="cp-text-btn"
                onClick={() => {
                  const anyOpen = Object.values(openTreeIds).some(Boolean)
                  setOpenTreeIds(
                    anyOpen ? {} : { shipping: true, 'smart-locker': true, member: true, 'hardware-ops': true }
                  )
                }}
              >
                {Object.values(openTreeIds).some(Boolean) ? 'Thu gọn' : 'Mở hết'}
              </button>
            </div>

            <div className="cp-tree-scroll-box" role="tree" aria-label="Cây tính năng SmartLocker AI">
              {FEATURE_TREE.map((group) => {
                const isOpen = !!openTreeIds[group.id]
                return (
                  <div key={group.id} className={`cp-tree-node ${isOpen ? 'is-open' : ''}`} role="treeitem" aria-expanded={isOpen}>
                    <button type="button" className="cp-tree-parent" onClick={() => toggleTree(group.id)}>
                      <span className="cp-tree-chevron">
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </span>
                      <span className="cp-tree-parent-copy">
                        <strong>{group.title}</strong>
                        {!isOpen && <small>{group.summary}</small>}
                      </span>
                      <span className="cp-tree-count">{group.badge}</span>
                    </button>

                    {isOpen && (
                      <div className="cp-tree-children" role="group">
                        {group.children.map((item) => (
                          <Link key={item.href} href={item.href} className="cp-tree-leaf">
                            <span className="cp-tree-branch-line" aria-hidden="true" />
                            <span className="cp-tree-leaf-copy">
                              <strong>{item.label}</strong>
                              <small>{item.sub}</small>
                            </span>
                            <span className="cp-leaf-tag">{item.tag}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 2: GỬI HÀNG 3 NHÁNH CÂY GỌN (KHÔNG CẮT CHỨC NĂNG) ================= */}
        {tab === 'send' && (
          <div className="cp-pane">
            {createdOrder ? (
              <div className="cp-card cp-stack-sm" style={{ textAlign: 'center' }}>
                <div>
                  <Pill tone="green">ĐÃ GIỮ KHOANG {createdOrder.cell} THÀNH CÔNG</Pill>
                </div>
                <h2 style={{ margin: '2px 0', fontSize: 19 }}>Mã đơn: {createdOrder.code}</h2>
                <small className="muted">
                  Trạm: {createdOrder.lockerName} · Quét QR tại tủ để mở ngăn {createdOrder.cell}
                </small>
                <QR value={createdOrder.qr} label={`QR mở tủ ${createdOrder.code}`} />
                <div className="cp-row-actions">
                  <button
                    type="button"
                    className="cp-btn-outline"
                    onClick={() => {
                      const code = createdOrder.code
                      setCreatedOrder(null)
                      applyLookupOrder(code)
                      setTab('receive')
                    }}
                  >
                    Thử nhận đơn này
                  </button>
                  <button type="button" className="cp-btn-primary" onClick={() => setCreatedOrder(null)}>
                    Tạo đơn mới <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="cp-accordion-tree">
                {/* NHÁNH 1: HÌNH THỨC & TUYẾN GỬI */}
                <section className={`cp-acc-item ${activeBranch === 'route' ? 'is-open' : ''}`}>
                  <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('route')}>
                    <span className="cp-acc-step">1</span>
                    <span className="cp-acc-summary">
                      <strong>Dịch vụ &amp; Tuyến gửi</strong>
                      <small>{routeSummaryText}</small>
                    </span>
                    <ChevronDown size={15} className="cp-acc-arrow" />
                  </button>

                  {activeBranch === 'route' && (
                    <div className="cp-acc-body">
                      <div className="cp-seg-3">
                        <button
                          type="button"
                          className={serviceMode === 'LOCKER' ? 'is-active' : ''}
                          onClick={() => handleSelectMode('LOCKER')}
                        >
                          <Package size={13} /> Tại tủ
                        </button>
                        <button
                          type="button"
                          className={serviceMode === 'HOME' ? 'is-active' : ''}
                          onClick={() => handleSelectMode('HOME')}
                        >
                          <Truck size={13} /> Tận nhà
                        </button>
                        <button
                          type="button"
                          className={serviceMode === 'INTERNATIONAL' ? 'is-active' : ''}
                          onClick={() => handleSelectMode('INTERNATIONAL')}
                        >
                          <Globe size={13} /> Quốc tế
                        </button>
                      </div>

                      {serviceMode === 'LOCKER' && (
                        <div className="cp-stack-sm">
                          <div className="cp-route-box">
                            <div className="cp-between">
                              <span className="cp-mini-label">ĐIỂM GỬI ({senderCity === 'Thành phố Hồ Chí Minh' ? 'TP.HCM' : senderCity})</span>
                              <select
                                className="cp-city-chip"
                                value={senderCity}
                                onChange={(e) => {
                                  const city = e.target.value
                                  setSenderCity(city)
                                  const first = allLockers.find((l) => l.city === city)
                                  if (first) setOriginLockerId(first.id)
                                  setPreferredCellCode('')
                                }}
                              >
                                <option value="Thành phố Hồ Chí Minh">Đổi: TP.HCM</option>
                                <option value="Hà Nội">Đổi: Hà Nội</option>
                                <option value="Đà Nẵng">Đổi: Đà Nẵng</option>
                              </select>
                            </div>
                            <select
                              className="cp-select-full"
                              value={activeOrigin?.id ?? ''}
                              onChange={(e) => {
                                setOriginLockerId(e.target.value)
                                setPreferredCellCode('')
                              }}
                            >
                              {senderLockers.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.name} — {l.availableCounts.totalAvailable}/{l.availableCounts.totalCells} ngăn trống
                                </option>
                              ))}
                            </select>
                            {activeOrigin && (
                              <div className="cp-between">
                                <span className="cp-cap-text">
                                  Trống S:{activeOrigin.availableCounts.S} · M:{activeOrigin.availableCounts.M} · L:
                                  {activeOrigin.availableCounts.L} · ❄️{activeOrigin.availableCounts.COLD}
                                  {preferredCellCode ? ` · Giữ ngăn ${preferredCellCode}` : ''}
                                </span>
                                <button
                                  type="button"
                                  className="cp-text-btn"
                                  onClick={() => setShowSendCellDrawer(!showSendCellDrawer)}
                                >
                                  {showSendCellDrawer ? 'Đóng sơ đồ' : preferredCellCode ? `Đổi ngăn (${preferredCellCode})` : 'Chọn ngăn'}
                                </button>
                              </div>
                            )}
                            {showSendCellDrawer && activeOrigin && (
                              <div className="cp-cell-scroll-box">
                                <div className="locker-grid">
                                  {activeOrigin.cells.map((cell) => {
                                    const canPick = cell.rawState === 'AVAILABLE'
                                    const picked = preferredCellCode === cell.code
                                    return (
                                      <button
                                        type="button"
                                        key={cell.id}
                                        disabled={!canPick}
                                        className={`locker-cell locker-cell-btn ${picked ? 'is-picked' : ''}`}
                                        data-state={cell.state}
                                        onClick={() => {
                                          setPreferredCellCode(picked ? '' : cell.code)
                                          setParcelSize(cell.size)
                                          setCompartmentType(cell.compartmentType)
                                        }}
                                      >
                                        {cell.code}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="cp-route-box">
                            <div className="cp-between">
                              <span className="cp-mini-label">TỦ NHẬN ({receiverCity === 'Thành phố Hồ Chí Minh' ? 'TP.HCM' : receiverCity})</span>
                              <select
                                className="cp-city-chip"
                                value={receiverCity}
                                onChange={(e) => {
                                  const city = e.target.value
                                  setReceiverCity(city)
                                  const first = allLockers.find((l) => l.city === city)
                                  if (first) setDestLockerId(first.id)
                                }}
                              >
                                <option value="Hà Nội">Đổi: Hà Nội</option>
                                <option value="Thành phố Hồ Chí Minh">Đổi: TP.HCM</option>
                                <option value="Đà Nẵng">Đổi: Đà Nẵng</option>
                              </select>
                            </div>
                            <select
                              className="cp-select-full"
                              value={activeDest?.id ?? ''}
                              onChange={(e) => setDestLockerId(e.target.value)}
                            >
                              {receiverLockers.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.name} — {l.availableCounts.totalAvailable}/{l.availableCounts.totalCells} ngăn trống
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      {serviceMode === 'HOME' && (
                        <div className="cp-stack-sm">
                          <label className="cp-field">
                            <span>Hình thức phục vụ tận nhà</span>
                            <select
                              value={homeDirection}
                              onChange={(e) => setHomeDirection(e.target.value as 'DOOR_TO_DOOR' | 'PICKUP_TO_LOCKER')}
                            >
                              <option value="DOOR_TO_DOOR">Shipper lấy tận nhà &amp; giao tận tay người nhận</option>
                              <option value="PICKUP_TO_LOCKER">Shipper lấy tận nhà → đưa vào tủ SmartLocker đích</option>
                            </select>
                          </label>
                          <label className="cp-field">
                            <span>Khung giờ hẹn Shipper tới lấy</span>
                            <select value={homeTimeSlot} onChange={(e) => setHomeTimeSlot(e.target.value)}>
                              {TIME_SLOTS.map((slot) => (
                                <option key={slot} value={slot}>
                                  {slot}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      )}

                      {serviceMode === 'INTERNATIONAL' && (
                        <div className="cp-stack-sm">
                          <label className="cp-field">
                            <span>Quốc gia nhận (6 tuyến xuyên biên giới)</span>
                            <select
                              value={intlCountry}
                              onChange={(e) => {
                                const next = e.target.value
                                setIntlCountry(next)
                                const spec = COUNTRIES.find((c) => c.code === next) ?? COUNTRIES[0]
                                setReceiverPhone(spec.samplePhone)
                                setReceiverAddress(spec.sampleAddr)
                              }}
                            >
                              {COUNTRIES.map((c) => (
                                <option key={c.code} value={c.code}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="cp-grid-2">
                            <label className="cp-field">
                              <span>Gói bay &amp; Thuế</span>
                              <select
                                value={intlSpeed}
                                onChange={(e) => setIntlSpeed(e.target.value as 'STANDARD' | 'EXPRESS')}
                              >
                                <option value="STANDARD">Tiêu chuẩn · DDP</option>
                                <option value="EXPRESS">Express 2–3 ngày</option>
                              </select>
                            </label>
                            <label className="cp-field">
                              <span>Tủ gửi xuất khẩu</span>
                              <select value={activeOrigin?.id ?? ''} onChange={(e) => setOriginLockerId(e.target.value)}>
                                {senderLockers.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.name.split(' · ')[0]} ({l.availableCounts.totalAvailable} trống)
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <div className="cp-inline-note">AI Hải quan: {countrySpec.note}</div>
                        </div>
                      )}

                      <div className="cp-row-actions">
                        <button type="button" className="cp-btn-outline" onClick={() => setActiveBranch('people')}>
                          Sửa người gửi/nhận
                        </button>
                        <button type="button" className="cp-next-branch" onClick={() => setActiveBranch('item')}>
                          Sang bước chốt đơn <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* NHÁNH 2: NGƯỜI GỬI & NGƯỜI NHẬN (GỘP GỌN 1 NHÁNH — ĐÃ TỰ ĐIỀN SẴN) */}
                <section className={`cp-acc-item ${activeBranch === 'people' ? 'is-open' : ''}`}>
                  <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('people')}>
                    <span className="cp-acc-step is-ready">✓</span>
                    <span className="cp-acc-summary">
                      <strong>Người gửi &amp; Người nhận</strong>
                      <small>
                        {senderName} → {receiverName} ({receiverPhone})
                      </small>
                    </span>
                    <ChevronDown size={15} className="cp-acc-arrow" />
                  </button>

                  {activeBranch === 'people' && (
                    <div className="cp-acc-body">
                      <div className="cp-identity-pill">
                        <UserCheck size={14} />
                        <div>
                          <strong>Gửi: {senderName}</strong> · {senderPhone}
                          <small>CCCD chip: {senderCccd} · {senderAddress}</small>
                        </div>
                        <button
                          type="button"
                          className="cp-text-btn"
                          onClick={() => setEditingPerson(editingPerson === 'sender' ? 'none' : 'sender')}
                        >
                          {editingPerson === 'sender' ? 'Đóng' : 'Sửa'}
                        </button>
                      </div>

                      {editingPerson === 'sender' && (
                        <div className="cp-grid-2">
                          <label className="cp-field">
                            <span>Họ tên người gửi</span>
                            <input value={senderName} onChange={(e) => setSenderName(e.target.value)} />
                          </label>
                          <label className="cp-field">
                            <span>SĐT người gửi</span>
                            <input value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} />
                          </label>
                          <label className="cp-field">
                            <span>CCCD 12 số</span>
                            <input value={senderCccd} onChange={(e) => setSenderCccd(e.target.value)} />
                          </label>
                          <label className="cp-field">
                            <span>Địa chỉ lấy hàng</span>
                            <input value={senderAddress} onChange={(e) => setSenderAddress(e.target.value)} />
                          </label>
                        </div>
                      )}

                      <div className="cp-identity-pill is-receiver-pill">
                        <Users size={14} />
                        <div>
                          <strong>Nhận: {receiverName}</strong> · {receiverPhone}
                          <small>{receiverAddress}</small>
                        </div>
                        <button
                          type="button"
                          className="cp-text-btn"
                          onClick={() => setEditingPerson(editingPerson === 'receiver' ? 'none' : 'receiver')}
                        >
                          {editingPerson === 'receiver' ? 'Đóng' : 'Sửa'}
                        </button>
                      </div>

                      {editingPerson === 'receiver' && (
                        <div className="cp-grid-2">
                          <label className="cp-field">
                            <span>Họ tên người nhận</span>
                            <input value={receiverName} onChange={(e) => setReceiverName(e.target.value)} />
                          </label>
                          <label className="cp-field">
                            <span>SĐT người nhận</span>
                            <input value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} />
                          </label>
                          <label className="cp-field cp-col-span-2">
                            <span>Địa chỉ nhận</span>
                            <input value={receiverAddress} onChange={(e) => setReceiverAddress(e.target.value)} />
                          </label>
                        </div>
                      )}

                      <button type="button" className="cp-next-branch" onClick={() => setActiveBranch('item')}>
                        Tiếp tục: Kiện hàng &amp; Thanh toán <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                </section>

                {/* NHÁNH 3: KIỆN HÀNG, BẢO HIỂM & TẠO ĐƠN */}
                <section className={`cp-acc-item ${activeBranch === 'item' ? 'is-open' : ''}`}>
                  <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('item')}>
                    <span className="cp-acc-step">3</span>
                    <span className="cp-acc-summary">
                      <strong>Kiện hàng, Bảo hiểm &amp; Thanh toán</strong>
                      <small>
                        {itemCategory} · Ngăn {parcelSize} · <strong>{quoteTotal.toLocaleString('vi-VN')}đ</strong>
                      </small>
                    </span>
                    <ChevronDown size={15} className="cp-acc-arrow" />
                  </button>

                  {activeBranch === 'item' && (
                    <div className="cp-acc-body">
                      <div className="cp-grid-2">
                        <label className="cp-field">
                          <span>Nhóm hàng hoá</span>
                          <select value={itemCategory} onChange={(e) => setItemCategory(e.target.value)}>
                            <option>Quần áo &amp; Phụ kiện</option>
                            <option>Tài liệu &amp; Hồ sơ</option>
                            <option>Thiết bị điện tử</option>
                            <option>Thực phẩm / Quà tặng</option>
                            <option>Mỹ phẩm đóng hộp</option>
                          </select>
                        </label>
                        <label className="cp-field">
                          <span>Cỡ khoang tủ</span>
                          <select
                            value={`${parcelSize}-${compartmentType}`}
                            onChange={(e) => {
                              const [sz, ct] = e.target.value.split('-') as ['S' | 'M' | 'L', 'STANDARD' | 'COLD']
                              setParcelSize(sz)
                              setCompartmentType(ct)
                            }}
                          >
                            <option value="S-STANDARD">Cỡ S · Ngăn thường</option>
                            <option value="M-STANDARD">Cỡ M · Ngăn thường</option>
                            <option value="L-STANDARD">Cỡ L · Ngăn lớn</option>
                            <option value="M-COLD">Lạnh 2–8°C · Giữ nhiệt</option>
                          </select>
                        </label>
                      </div>

                      <div className="cp-value-compact">
                        <div className="cp-between">
                          <span className="cp-mini-label">
                            GIÁ TRỊ KHAI BÁO {declaredValue > 5_000_000 ? '(BẮT BUỘC CCCD + ESCROW)' : '(BẢO MẬT CHUẨN)'}
                          </span>
                          <strong style={{ fontSize: 12.5 }}>{declaredValue.toLocaleString('vi-VN')} đ</strong>
                        </div>
                        <input
                          className="slider"
                          type="range"
                          min={0}
                          max={10_000_000}
                          step={250_000}
                          value={declaredValue}
                          onChange={(e) => setDeclaredValue(Number(e.target.value))}
                        />
                      </div>

                      <div className="cp-grid-2" style={{ alignItems: 'center' }}>
                        <label className="cp-toggle-row">
                          <input type="checkbox" checked={fragile} onChange={(e) => setFragile(e.target.checked)} />
                          <span>Dễ vỡ (+10.000đ)</span>
                        </label>
                        {serviceMode !== 'INTERNATIONAL' ? (
                          <label className="cp-field">
                            <span>Bên trả cước</span>
                            <select value={payer} onChange={(e) => setPayer(e.target.value as 'sender' | 'receiver')}>
                              <option value="sender">Người gửi trả</option>
                              <option value="receiver">Người nhận trả</option>
                            </select>
                          </label>
                        ) : (
                          <span className="cp-cap-text" style={{ textAlign: 'right' }}>
                            Quốc tế: Người gửi trả (DDP)
                          </span>
                        )}
                      </div>

                      <div className="cp-fee-tree">
                        <button type="button" className="cp-fee-head" onClick={() => setShowFeeTree(!showFeeTree)}>
                          <span>
                            {showFeeTree ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Tổng cước (chạm xem cây
                            chi tiết)
                          </span>
                          <strong>{quoteTotal.toLocaleString('vi-VN')} đ</strong>
                        </button>
                        {showFeeTree && (
                          <div className="cp-fee-details">
                            <div>
                              <span>├─ Cước vận chuyển &amp; khoang ({parcelSize})</span>
                              <b>{quoteBreakdown.shippingFee.toLocaleString('vi-VN')} đ</b>
                            </div>
                            <div>
                              <span>├─ Phụ phí dịch vụ mở rộng</span>
                              <b>{quoteBreakdown.serviceFee.toLocaleString('vi-VN')} đ</b>
                            </div>
                            <div>
                              <span>└─ Bảo hiểm giá trị khai báo</span>
                              <b>{quoteBreakdown.insuranceFee.toLocaleString('vi-VN')} đ</b>
                            </div>
                          </div>
                        )}
                      </div>

                      {orderError && <div className="cp-error-note">{orderError}</div>}

                      <button
                        type="button"
                        disabled={creatingOrder}
                        className="cp-btn-primary cp-full"
                        onClick={() => void handleCompactCreateOrder()}
                      >
                        {creatingOrder ? 'Đang cấp khoang & tạo mã QR...' : 'Xác nhận đặt & Nhận mã mở tủ'}
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: NHẬN HÀNG GỌN 1 KHUNG ================= */}
        {tab === 'receive' && (
          <div className="cp-pane">
            <div className="cp-card cp-stack-sm">
              {/* Ô nhập mã đơn thực tế + 2 chip chọn nhanh đơn mẫu */}
              <div className="cp-stack-xs">
                <span className="cp-mini-label">NHẬP MÃ ĐƠN NHẬN HÀNG (HOẶC CHỌN ĐƠN MẪU)</span>
                <form
                  className="cp-lookup-row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    applyLookupOrder(receiveCodeDraft)
                  }}
                >
                  <input
                    value={receiveCodeDraft}
                    onChange={(e) => setReceiveCodeDraft(e.target.value)}
                    placeholder="Nhập mã đơn (VD: TL-2058)..."
                  />
                  <button type="submit" className="cp-btn-outline">
                    Nạp đơn
                  </button>
                </form>
                <div className="cp-preset-row">
                  <button
                    type="button"
                    className={`cp-preset-chip ${receiveOrderId === 'TL-2058' ? 'is-on' : ''}`}
                    onClick={() => applyLookupOrder('TL-2058')}
                  >
                    Mẫu TL-2058 (OTP thường)
                  </button>
                  <button
                    type="button"
                    className={`cp-preset-chip ${receiveOrderId === 'TL-6205' ? 'is-on' : ''}`}
                    onClick={() => applyLookupOrder('TL-6205')}
                  >
                    Mẫu TL-6205 (&gt;5tr · CCCD)
                  </button>
                </div>
              </div>

              {/* Thanh gạt 2 phương thức nhận hàng — không bị gãy dòng */}
              <div className="cp-seg-2">
                <button
                  type="button"
                  className={receiveMode === 'LOCKER' ? 'is-active' : ''}
                  onClick={() => setReceiveMode('LOCKER')}
                >
                  <QrCode size={13} /> Mở tủ ngay (0đ)
                </button>
                <button
                  type="button"
                  className={receiveMode === 'HOME' ? 'is-active' : ''}
                  onClick={() => setReceiveMode('HOME')}
                >
                  <Home size={13} /> Giao tận nhà (+18k)
                </button>
              </div>

              {verifyErr ? (
                <div className="cp-error-note">Không tìm thấy mã đơn {receiveOrderId}. Vui lòng kiểm tra lại mã.</div>
              ) : (
                <>
                  {/* Cây thông tin đơn thu gọn 1 dòng */}
                  <div className="cp-fee-tree">
                    <button
                      type="button"
                      className="cp-fee-head"
                      onClick={() => setShowOrderDetailTree(!showOrderDetailTree)}
                    >
                      <span>
                        {showOrderDetailTree ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Đơn{' '}
                        <strong>{verifySnap?.orderDetails.code ?? receiveOrderId}</strong> · Ngăn{' '}
                        <strong>{verifySnap?.orderDetails.cellCode ?? 'B2'}</strong>
                      </span>
                      <Pill tone={verifySnap?.highValue ? 'gold' : 'green'}>
                        {verifySnap?.highValue ? 'CCCD Chip' : 'Sẵn sàng'}
                      </Pill>
                    </button>
                    {showOrderDetailTree && (
                      <div className="cp-fee-details">
                        <div>
                          <span>├─ Trạm lưu giữ</span>
                          <b>{verifySnap?.orderDetails.lockerName ?? 'Sunrise City · Quận 7'}</b>
                        </div>
                        <div>
                          <span>├─ Kiện hàng</span>
                          <b>{verifySnap?.orderDetails.itemName ?? 'Quần áo · cỡ M'}</b>
                        </div>
                        <div>
                          <span>└─ Giá trị khai báo</span>
                          <b>{(verifySnap?.declaredValue ?? 1_250_000).toLocaleString('vi-VN')} đ</b>
                        </div>
                      </div>
                    )}
                  </div>

                  {receiveMode === 'LOCKER' ? (
                    verifySnap?.highValue ? (
                      <div className="cp-stack-sm">
                        <div className="cp-inline-note">
                          <Fingerprint size={15} /> Đơn trên 5 triệu: Bắt buộc xác thực CCCD gắn chip trước khi mở khoang.
                        </div>
                        <Link
                          href={`/receive/verify?method=id&orderId=${encodeURIComponent(receiveOrderId)}`}
                          className="cp-btn-primary cp-full"
                        >
                          Quét chip CCCD mở ngăn {verifySnap.orderDetails.cellCode} <ArrowRight size={15} />
                        </Link>
                      </div>
                    ) : (
                      <div className="cp-stack-xs">
                        <span className="cp-mini-label">
                          MÃ OTP 6 SỐ {verifySnap?.demoOtp ? `(MÃ DEMO: ${verifySnap.demoOtp})` : ''}
                        </span>
                        <div className="cp-otp-action-row">
                          <input
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value)}
                            placeholder={verifySnap?.demoOtp ?? 'Nhập 6 số OTP'}
                          />
                          <button type="button" className="cp-btn-primary" onClick={() => void handleVerifyOtp()}>
                            <Check size={15} /> Mở ngăn {verifySnap?.orderDetails.cellCode ?? 'B2'}
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="cp-stack-sm">
                      <label className="cp-field">
                        <span>Địa chỉ nhận tại nhà (Shipper lấy từ tủ giao tới cửa)</span>
                        <input value={homeDeliveryAddr} onChange={(e) => setHomeDeliveryAddr(e.target.value)} />
                      </label>
                      <button
                        type="button"
                        className="cp-btn-primary cp-full"
                        onClick={() => void handleScheduleHomeDelivery()}
                      >
                        <Home size={15} /> Đặt Shipper giao tận nhà (+18.000đ)
                      </button>
                    </div>
                  )}
                </>
              )}

              {receiveMsg && (
                <div className={receiveIsErr ? 'cp-error-note' : 'cp-success-note'}>{receiveMsg}</div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: TRẠM TỦ & KHOANG (KHÔNG CUỘN LỒNG NHAU, VỪA 1 MÀN HÌNH) ================= */}
        {tab === 'lockers' && (
          <div className="cp-pane">
            {/* Bộ lọc vùng 4 nút gọn 1 hàng — nhảy bản đồ thực tức thì */}
            <div className="cp-region-bar">
              {(
                [
                  ['Hà Nội', 'Hà Nội (3)'],
                  ['Thành phố Hồ Chí Minh', 'TP.HCM (3)'],
                  ['Đà Nẵng', 'Đà Nẵng (2)'],
                  ['ALL', 'Tất cả (8)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={browseCity === val ? 'is-active' : ''}
                  onClick={() => {
                    setBrowseCity(val)
                    const first = val === 'ALL' ? allLockers[0] : allLockers.find((l) => l.city === val)
                    if (first) setSelectedBrowseId(first.id)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Bản đồ cao gọn 165px để nhường chỗ cho khung cuộn phía dưới nằm trọn trong 1 màn hình */}
            <div className="cp-compact-map">
              <ExpandableMap
                title={`Bản đồ · ${browseCity === 'ALL' ? 'Toàn quốc' : browseCity}`}
                points={browseLockers.map((l) => ({
                  id: l.id,
                  name: l.name,
                  lat: l.lat,
                  lng: l.lng,
                  badge: l.available,
                  address: l.address,
                }))}
                selectedId={activeBrowseLocker?.id}
                onSelect={(id) => setSelectedBrowseId(id)}
              />
            </div>

            {/* Thanh chuyển 2 chế độ trong CÙNG 1 vùng cuộn — triệt tiêu hoàn toàn cuộn lồng nhau */}
            <div className="cp-seg-2">
              <button
                type="button"
                className={lockerSubView === 'stations' ? 'is-active' : ''}
                onClick={() => setLockerSubView('stations')}
              >
                Danh sách trạm ({browseLockers.length})
              </button>
              <button
                type="button"
                className={lockerSubView === 'cells' ? 'is-active' : ''}
                onClick={() => setLockerSubView('cells')}
              >
                Sơ đồ ngăn ({activeBrowseLocker?.availableCounts.totalAvailable ?? 0} trống)
              </button>
            </div>

            {lockerSubView === 'stations' ? (
              <div className="cp-unified-scroll-box">
                {browseLockers.map((locker) => {
                  const isSel = locker.id === activeBrowseLocker?.id
                  return (
                    <div
                      key={locker.id}
                      className={`cp-station-row ${isSel ? 'is-selected' : ''}`}
                      onClick={() => setSelectedBrowseId(locker.id)}
                    >
                      <MapPin size={14} className="cp-pin-icon" />
                      <span className="cp-station-copy">
                        <strong>{locker.name}</strong>
                        <small>
                          {locker.address} · S:{locker.availableCounts.S} M:{locker.availableCounts.M} L:
                          {locker.availableCounts.L} ❄️{locker.availableCounts.COLD}
                        </small>
                      </span>
                      <button
                        type="button"
                        className="cp-station-open-cells"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedBrowseId(locker.id)
                          setLockerSubView('cells')
                        }}
                      >
                        {locker.availableCounts.totalAvailable} trống →
                      </button>
                    </div>
                  )
                })}
              </div>
            ) : (
              activeBrowseLocker && (
                <div className="cp-stack-xs">
                  <div className="cp-between">
                    <div className="cp-legend-inline">
                      <span>
                        <i className="dot-free" /> Trống (chạm đặt)
                      </span>
                      <span>
                        <i className="dot-busy" /> Có hàng
                      </span>
                      <span>
                        <i className="dot-hold" /> Giữ
                      </span>
                      <span>
                        <i className="dot-fault" /> Lỗi
                      </span>
                    </div>
                    <select
                      className="cp-city-chip"
                      value={cellFilter}
                      onChange={(e) => setCellFilter(e.target.value as 'ALL' | 'S' | 'M' | 'L' | 'COLD')}
                    >
                      <option value="ALL">Mọi cỡ ({activeBrowseLocker.availableCounts.totalAvailable})</option>
                      <option value="S">Cỡ S ({activeBrowseLocker.availableCounts.S})</option>
                      <option value="M">Cỡ M ({activeBrowseLocker.availableCounts.M})</option>
                      <option value="L">Cỡ L ({activeBrowseLocker.availableCounts.L})</option>
                      <option value="COLD">Lạnh ({activeBrowseLocker.availableCounts.COLD})</option>
                    </select>
                  </div>

                  <div className="cp-unified-scroll-box is-grid-box">
                    <div className="locker-grid">
                      {activeBrowseLocker.cells
                        .filter((c) => {
                          if (cellFilter === 'ALL') return true
                          if (cellFilter === 'COLD') return c.compartmentType === 'COLD'
                          return c.compartmentType === 'STANDARD' && c.size === cellFilter
                        })
                        .map((cell) => {
                          const canBook = cell.rawState === 'AVAILABLE'
                          return (
                            <button
                              type="button"
                              key={cell.id}
                              disabled={!canBook}
                              className="locker-cell locker-cell-btn"
                              data-state={cell.state}
                              title={`${cell.code} · Cỡ ${cell.size}${cell.compartmentType === 'COLD' ? ' (Lạnh)' : ''} · ${cell.state}${canBook ? ' — Chạm để đặt ngăn này' : ''}`}
                              onClick={() =>
                                pickCellAndBook(
                                  activeBrowseLocker.city,
                                  activeBrowseLocker.id,
                                  cell.code,
                                  cell.size,
                                  cell.compartmentType
                                )
                              }
                            >
                              {cell.code}
                            </button>
                          )
                        })}
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </MainShell>
  )
}
