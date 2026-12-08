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
  Layers,
  LockKeyhole,
  MapPin,
  MonitorSmartphone,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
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
type SendBranch = 'mode' | 'sender' | 'receiver' | 'item'

const COUNTRIES = [
  { code: 'JP', label: '🇯🇵 Nhật Bản (Từ 390k · 4–6 ngày)', samplePhone: '+81 90 1234 5678', samplePostal: '100-0001', sampleAddr: '2-4-1 Marunouchi, Tokyo', note: 'Cấm thịt, thực phẩm tươi sống chưa kiểm dịch.' },
  { code: 'SG', label: '🇸🇬 Singapore (Từ 280k · 2–4 ngày)', samplePhone: '+65 9123 4567', samplePostal: '238839', sampleAddr: '290 Orchard Road, Singapore', note: 'Cấm thuốc lá điện tử, chất lỏng >100ml.' },
  { code: 'KR', label: '🇰🇷 Hàn Quốc (Từ 390k · 4–6 ngày)', samplePhone: '+82 10 2345 6789', samplePostal: '04524', sampleAddr: '110 Sejong-daero, Seoul', note: 'Khai báo rõ mỹ phẩm, thực phẩm khô.' },
  { code: 'US', label: '🇺🇸 Hoa Kỳ (Từ 550k · 5–8 ngày)', samplePhone: '+1 415 555 0198', samplePostal: '94105', sampleAddr: '415 Mission St, San Francisco', note: 'FDA nghiêm ngặt: cấm thịt, hạt giống, pin rời.' },
  { code: 'AU', label: '🇦🇺 Úc (Từ 550k · 5–8 ngày)', samplePhone: '+61 412 345 678', samplePostal: '2000', sampleAddr: '488 George St, Sydney NSW', note: 'Kiểm dịch sinh học chặt: cấm đồ tươi, hạt giống.' },
  { code: 'EU', label: '🇪🇺 Châu Âu (Từ 550k · 5–8 ngày)', samplePhone: '+49 151 2345 6789', samplePostal: '10117', sampleAddr: 'Unter den Linden 77, Berlin', note: 'Bắt buộc khai tờ khai điện tử CN23.' },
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
    badge: '4 tính năng',
    summary: 'Lấy tận nhà, giao từ tủ về nhà, quốc tế 6 nước, gửi nhờ người mang',
    children: [
      { label: 'Shipper lấy hàng tận nhà', sub: 'Hẹn khung giờ · vắng nhà tự cất vào tủ', href: '/send/1?mode=home', tag: 'Từ 22k' },
      { label: 'Chuyển từ Tủ sang Giao tận nhà', sub: 'Đổi phương thức nhận ngay trên đơn đang chờ', href: '/receive?mode=home', tag: 'Linh hoạt' },
      { label: 'Gửi hàng Quốc tế xuyên biên giới', sub: '6 quốc gia · AI kiểm hải quan CN23 · DDP/DDU', href: '/send/1?mode=international', tag: '6 nước' },
      { label: 'Gửi nhờ người tiện đường (Peer Carry)', sub: 'Ghép người xác thực CCCD · giữ tiền Escrow', href: '/carry', tag: 'Tiết kiệm' },
    ],
  },
  {
    id: 'smart-locker',
    title: 'Tiện ích tủ thông minh & Bảo mật',
    badge: '5 tính năng',
    summary: 'Khoang lạnh 2–8°C, chia sẻ mã mở tủ, chế độ gia đình, chống ép buộc, tranh chấp AI',
    children: [
      { label: 'Tủ giữ nhiệt lạnh 2–8°C', sub: 'Theo dõi biểu đồ nhiệt độ cảm biến thời gian thực', href: '/cold', tag: 'IoT Lạnh' },
      { label: 'Chia sẻ quyền mở tủ tạm thời', sub: 'Cấp link giới hạn giờ + OTP cho người thân lấy hộ', href: '/shares', tag: 'Ủy quyền' },
      { label: 'Chế độ Gia đình & Trợ năng', sub: 'Chữ lớn, hướng dẫn đơn giản cho người lớn tuổi/trẻ em', href: '/family', tag: 'Gia đình' },
      { label: 'Mã PIN chống ép buộc (Duress PIN)', sub: 'Báo động ngầm về trung tâm khi bị đe dọa mở tủ', href: '/settings/security', tag: 'An ninh' },
      { label: 'Đối chiếu bằng chứng & Tranh chấp AI', sub: 'So khớp ảnh/cân nặng lúc gửi và lúc mở khoang', href: '/disputes', tag: 'AI 98%' },
    ],
  },
  {
    id: 'member',
    title: 'Tài khoản Thành viên & Điểm xanh',
    badge: '4 tính năng',
    summary: 'Đăng nhập/Đăng ký, ví voucher hạng Vàng/Kim cương, giảm phát thải CO₂',
    children: [
      { label: 'Trang chủ Thành viên & Đơn gần đây', sub: 'Quản lý lịch sử gửi nhận và ghép đôi tủ nhanh', href: '/member', tag: 'Hồ sơ' },
      { label: 'Hạng thành viên & Ví Voucher', sub: 'Kích hoạt mã giảm phí ship & miễn phí bảo hiểm', href: '/account/membership', tag: 'Ưu đãi' },
      { label: 'Tích điểm Xanh (CO₂ Saved)', sub: 'Đổi điểm gộp chuyến xe lấy lượt gửi miễn phí', href: '/rewards', tag: 'ESG' },
      { label: 'Đăng nhập / Đăng ký định danh', sub: 'Xác thực OTP di động Việt Nam & mật khẩu mã hóa', href: '/login', tag: 'Auth' },
    ],
  },
  {
    id: 'hardware-ops',
    title: 'Màn hình Tủ Kiosk vật lý & Quản trị',
    badge: '4 tính năng',
    summary: 'Giao diện cảm ứng tại tủ, ghép đôi QR, điều hành Admin & IoT ESP32',
    children: [
      { label: 'Màn hình cảm ứng tại Tủ (Kiosk UI)', sub: 'Gửi không cần tài khoản & nhận hàng trực tiếp tại trạm', href: '/kiosk', tag: 'Kiosk' },
      { label: 'Ghép đôi Điện thoại – Màn hình Tủ', sub: 'Quét QR đồng bộ phiên thao tác thời gian thực', href: '/demo', tag: 'Sync' },
      { label: 'Trung tâm vận hành Admin & Rủi ro', sub: 'Giám sát 8 trạm tủ, duyệt đơn rủi ro, mở khẩn cấp', href: '/admin', tag: 'Admin' },
      { label: 'Thư viện toàn bộ 37 màn hình chi tiết', sub: 'Danh mục kiểm thử từng trạng thái giao diện gốc', href: '/screens', tag: '37 màn' },
    ],
  },
]

export default function CompactPreview({ initialTab = 'home' }: { initialTab?: CompactTab }) {
  const [tab, setTab] = useState<CompactTab>(initialTab)
  const [openTreeIds, setOpenTreeIds] = useState<Record<string, boolean>>({ shipping: true })
  const [showA11y, setShowA11y] = useState(false)
  const [largeType, setLargeType] = useState(false)
  const [quickTrackCode, setQuickTrackCode] = useState('TL-2058')

  // --- Luồng Đặt gửi Kiểu Cây (chỉ mở 1 nhánh tại 1 thời điểm) ---
  const [activeBranch, setActiveBranch] = useState<SendBranch>('mode')
  const [serviceMode, setServiceMode] = useState<ServiceMode>('LOCKER')
  const [declaredValue, setDeclaredValue] = useState(3_200_000)
  const [homeTimeSlot, setHomeTimeSlot] = useState(TIME_SLOTS[1])
  const [homeDirection, setHomeDirection] = useState<'DOOR_TO_DOOR' | 'PICKUP_TO_LOCKER'>('DOOR_TO_DOOR')
  const [intlCountry, setIntlCountry] = useState<string>('JP')
  const [intlSpeed, setIntlSpeed] = useState<'STANDARD' | 'EXPRESS'>('STANDARD')

  const [senderCity, setSenderCity] = useState('Thành phố Hồ Chí Minh')
  const [originLockerId, setOriginLockerId] = useState('sunrise')
  const [preferredCellCode, setPreferredCellCode] = useState('')
  const [editSenderFields, setEditSenderFields] = useState(false)
  const [senderName, setSenderName] = useState('Nguyễn Văn Minh')
  const [senderPhone, setSenderPhone] = useState('0901 234 118')
  const [senderCccd, setSenderCccd] = useState('079098001234')
  const [senderAddress, setSenderAddress] = useState('12 Lê Lợi, Phường Bến Nghé')

  const [receiverCity, setReceiverCity] = useState('Hà Nội')
  const [destLockerId, setDestLockerId] = useState('utt-hn')
  const [editReceiverFields, setEditReceiverFields] = useState(false)
  const [receiverName, setReceiverName] = useState('Trần Thị Lan')
  const [receiverPhone, setReceiverPhone] = useState('0987 654 214')
  const [receiverAddress, setReceiverAddress] = useState('45 Trần Duy Hưng, Cầu Giấy')

  const [itemCategory, setItemCategory] = useState('Quần áo & Phụ kiện')
  const [parcelSize, setParcelSize] = useState<'S' | 'M' | 'L'>('M')
  const [compartmentType, setCompartmentType] = useState<'STANDARD' | 'COLD'>('STANDARD')
  const [fragile, setFragile] = useState(false)
  const [payer, setPayer] = useState<'sender' | 'receiver'>('sender')
  const [quoteTotal, setQuoteTotal] = useState<number>(28_000)
  const [quoteBreakdown, setQuoteBreakdown] = useState<{ shippingFee: number; serviceFee: number; insuranceFee: number }>({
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
  const [cellFilter, setCellFilter] = useState<'ALL' | 'S' | 'M' | 'L' | 'COLD'>('ALL')
  const [showMapInSend, setShowMapInSend] = useState(false)

  const { data: lockersData, mutate: mutateLockers } = useSWR<LockersData>('/api/lockers', swrJsonFetcher, {
    refreshInterval: 10000,
  })
  const allLockers = lockersData?.lockers ?? []
  const senderLockers = allLockers.filter((l) => l.city === senderCity)
  const receiverLockers = allLockers.filter((l) => l.city === receiverCity)
  const browseLockers = browseCity === 'ALL' ? allLockers : allLockers.filter((l) => l.city === browseCity)
  const [selectedBrowseId, setSelectedBrowseId] = useState('utt-hn')

  const activeOrigin = senderLockers.find((l) => l.id === originLockerId) ?? senderLockers[0] ?? allLockers[0]
  const activeDest = receiverLockers.find((l) => l.id === destLockerId) ?? receiverLockers[0] ?? allLockers[0]
  const activeBrowseLocker =
    browseLockers.find((l) => l.id === selectedBrowseId) ?? browseLockers[0] ?? allLockers[0]

  // --- Nhận hàng gọn ---
  const [receiveOrderId, setReceiveOrderId] = useState('TL-2058')
  const [receiveMode, setReceiveMode] = useState<'LOCKER' | 'HOME'>('LOCKER')
  const [otpInput, setOtpInput] = useState('')
  const [receiveMsg, setReceiveMsg] = useState('')
  const [homeDeliveryAddr, setHomeDeliveryAddr] = useState('54 Triều Khúc, Thanh Xuân, Hà Nội')
  const [showOrderDetailTree, setShowOrderDetailTree] = useState(false)

  const { data: verifySnap, mutate: mutateVerify } = useSWR<VerificationSnapshot>(
    tab === 'receive' ? `/api/verification?orderId=${encodeURIComponent(receiveOrderId)}` : null,
    swrJsonFetcher
  )

  const countrySpec = COUNTRIES.find((c) => c.code === intlCountry) ?? COUNTRIES[0]

  // Tính giá trực tiếp từ backend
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
        receiverCity: serviceMode === 'INTERNATIONAL' ? countrySpec.label.slice(3, 12).trim() : receiverCity,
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

  async function handleVerifyOtp() {
    const codeToUse = otpInput.trim() || verifySnap?.demoOtp || ''
    const res = await apiRequest<{ status?: string }>(`/api/verification?orderId=${encodeURIComponent(receiveOrderId)}`, {
      method: 'POST',
      body: { action: 'verify-otp', value: codeToUse },
    })
    if (res.ok) {
      await mutateVerify()
      setReceiveMsg(`Đã xác thực & gửi lệnh mở khoang ${verifySnap?.orderDetails.cellCode ?? 'B2'} cho đơn ${receiveOrderId}!`)
    } else {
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
      setReceiveMsg(`Đã chuyển đơn ${receiveOrderId} sang Shipper giao tận nhà (${homeDeliveryAddr}).`)
    } else {
      setReceiveMsg(res.error)
    }
  }

  const modeSummary =
    serviceMode === 'LOCKER'
      ? 'Tại tủ 24/7'
      : serviceMode === 'HOME'
        ? `Tận nhà · ${homeTimeSlot.split(' · ')[0]}`
        : `Quốc tế · ${countrySpec.code}`

  return (
    <MainShell role={tab === 'receive' ? 'receiver' : 'sender'}>
      <div className={`compact-root ${largeType ? 'large-type' : ''}`}>
        {/* Thanh trạng thái Bản Xem Trước (tách biệt hoàn toàn với bản gốc) */}
        <div className="cp-preview-bar">
          <div className="cp-preview-badge">
            <FolderTree size={13} />
            <span>BẢN XEM TRƯỚC · GIAO DIỆN THU GỌN</span>
          </div>
          <Link href="/" target="_blank" className="cp-compare-link" title="Mở bản hiện tại ở tab mới để so sánh">
            So sánh bản cũ <ExternalLink size={11} />
          </Link>
        </div>

        {/* Header gọn 1 dòng */}
        <div className="cp-topbar">
          <BrandMark />
          <div className="cp-topbar-actions">
            <button
              type="button"
              className={`cp-icon-btn ${showA11y ? 'is-on' : ''}`}
              onClick={() => setShowA11y(!showA11y)}
              aria-label="Tuỳ chọn hiển thị"
              title="Tuỳ chọn cỡ chữ & trợ năng"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        </div>

        {showA11y && (
          <div className="cp-popover">
            <label className="cp-toggle-row">
              <input type="checkbox" checked={largeType} onChange={(e) => setLargeType(e.target.checked)} />
              <span>Chữ lớn dễ đọc (115%)</span>
            </label>
            <Link href="/screens" className="cp-mini-link">
              Mở danh mục 37 màn hình chi tiết →
            </Link>
          </div>
        )}

        {/* Thanh điều hướng ngang có thanh cuộn mượt (4 chế độ chính trên cùng 1 khung gọn) */}
        <div className="cp-nav-scroll" role="tablist" aria-label="Chế độ giao diện thu gọn">
          {(
            [
              ['home', 'Trang chủ & Cây'],
              ['send', 'Đặt gửi (Kiểu cây)'],
              ['receive', 'Nhận hàng gọn'],
              ['lockers', 'Tủ & Khoang (Cuộn)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`cp-nav-pill ${tab === id ? 'is-active' : ''}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ================= TAB 1: TRANG CHỦ & CÂY CHỨC NĂNG ================= */}
        {tab === 'home' && (
          <div className="cp-pane">
            <div className="cp-hero-compact">
              <h1>Bạn cần gửi hay nhận kiện hàng?</h1>
              <p>Giao diện thu gọn theo cấu trúc cây &amp; thanh cuộn — giữ đủ 100% tính năng.</p>
            </div>

            {/* 2 nút hành động chính đặt ngang gọn gàng thay vì 2 khối khổng lồ chiếm hết màn hình */}
            <div className="cp-dual-cta">
              <button type="button" className="cp-cta-card is-sender" onClick={() => setTab('send')}>
                <span className="cp-cta-icon">
                  <Package size={20} />
                </span>
                <strong>Gửi đồ ngay</strong>
                <small>Tại tủ · Tận nhà · Quốc tế</small>
              </button>
              <button type="button" className="cp-cta-card is-receiver" onClick={() => setTab('receive')}>
                <span className="cp-cta-icon">
                  <QrCode size={20} />
                </span>
                <strong>Nhận hàng</strong>
                <small>QR/OTP · CCCD · Giao nhà</small>
              </button>
            </div>

            {/* Ô tra cứu đơn gọn 1 dòng */}
            <div className="cp-quick-track">
              <Search size={15} className="muted" />
              <input
                aria-label="Nhập mã đơn tra cứu nhanh"
                value={quickTrackCode}
                onChange={(e) => setQuickTrackCode(e.target.value)}
                placeholder="Nhập mã đơn (VD: TL-2058)..."
              />
              <Link href={`/orders/${encodeURIComponent(quickTrackCode.trim() || 'TL-2057')}`} className="cp-track-btn">
                Tra cứu
              </Link>
            </div>

            {/* CÂY DANH MỤC TÍNH NĂNG (Tree View có thanh cuộn gọn) */}
            <div className="cp-section-head">
              <span>
                <FolderTree size={13} /> CÂY DANH MỤC TÍNH NĂNG (ĐỦ 100% NGHIỆP VỤ)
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
                {Object.values(openTreeIds).some(Boolean) ? 'Thu gọn hết' : 'Mở toàn bộ'}
              </button>
            </div>

            <div className="cp-tree-scroll-box" role="tree" aria-label="Cây tính năng SmartLocker AI">
              {FEATURE_TREE.map((group) => {
                const isOpen = !!openTreeIds[group.id]
                return (
                  <div key={group.id} className={`cp-tree-node ${isOpen ? 'is-open' : ''}`} role="treeitem" aria-expanded={isOpen}>
                    <button type="button" className="cp-tree-parent" onClick={() => toggleTree(group.id)}>
                      <span className="cp-tree-chevron">
                        {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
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

        {/* ================= TAB 2: ĐẶT GỬI KIỂU CÂY (ACCORDION 4 NHÁNH) ================= */}
        {tab === 'send' && (
          <div className="cp-pane">
            {createdOrder ? (
              <div className="cp-card cp-stack" style={{ textAlign: 'center' }}>
                <Pill tone="green">ĐÃ TẠO ĐƠN THÀNH CÔNG · GIỮ KHOANG {createdOrder.cell}</Pill>
                <h2 style={{ margin: '4px 0 0', fontSize: 20 }}>Mã đơn: {createdOrder.code}</h2>
                <small className="muted">
                  Trạm gửi: {createdOrder.lockerName} · Quét mã QR dưới đây tại đầu đọc tủ để mở ngăn {createdOrder.cell}
                </small>
                <QR value={createdOrder.qr} label={`QR mở tủ ${createdOrder.code}`} />
                <div className="cp-row-actions">
                  <button type="button" className="cp-btn-outline" onClick={() => setCreatedOrder(null)}>
                    Tạo đơn khác
                  </button>
                  <Link href={`/send/done?orderId=${encodeURIComponent(createdOrder.code)}`} className="cp-btn-primary">
                    Xem phiếu gửi đầy đủ <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="cp-hero-compact">
                  <h1>Đặt gửi theo nhánh cây</h1>
                  <p>Chỉ mở nhánh đang điền, các nhánh khác tự thu gọn thành 1 dòng tóm tắt để không bị rối mắt.</p>
                </div>

                <div className="cp-accordion-tree">
                  {/* NHÁNH 1: HÌNH THỨC & GIÁ TRỊ */}
                  <section className={`cp-acc-item ${activeBranch === 'mode' ? 'is-open' : 'is-done'}`}>
                    <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('mode')}>
                      <span className="cp-acc-step">1</span>
                      <span className="cp-acc-summary">
                        <strong>Hình thức &amp; Bảo mật</strong>
                        <small>
                          {modeSummary} · {declaredValue.toLocaleString('vi-VN')}đ
                          {declaredValue > 5_000_000 ? ' (CCCD bắt buộc)' : ''}
                        </small>
                      </span>
                      <ChevronDown size={16} className="cp-acc-arrow" />
                    </button>

                    {activeBranch === 'mode' && (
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

                        {/* Dùng Dropdown có thanh cuộn thay vì rải 6–8 nút chip chiếm nửa màn hình */}
                        {serviceMode === 'HOME' && (
                          <div className="cp-grid-2">
                            <label className="cp-field">
                              <span>Chiều phục vụ</span>
                              <select
                                value={homeDirection}
                                onChange={(e) => setHomeDirection(e.target.value as 'DOOR_TO_DOOR' | 'PICKUP_TO_LOCKER')}
                              >
                                <option value="DOOR_TO_DOOR">Lấy &amp; Giao tận nhà</option>
                                <option value="PICKUP_TO_LOCKER">Lấy tận nhà → Đưa vào tủ</option>
                              </select>
                            </label>
                            <label className="cp-field">
                              <span>Khung giờ hẹn (thanh cuộn)</span>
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
                            <div className="cp-grid-2">
                              <label className="cp-field">
                                <span>Quốc gia đến (cuộn chọn)</span>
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
                              <label className="cp-field">
                                <span>Tốc độ bay</span>
                                <select
                                  value={intlSpeed}
                                  onChange={(e) => setIntlSpeed(e.target.value as 'STANDARD' | 'EXPRESS')}
                                >
                                  <option value="STANDARD">Tiêu chuẩn (DDP bao thuế)</option>
                                  <option value="EXPRESS">Air Express 2–3 ngày (+35%)</option>
                                </select>
                              </label>
                            </div>
                            <div className="cp-inline-note">AI Hải quan: {countrySpec.note}</div>
                          </div>
                        )}

                        <div className="cp-value-compact">
                          <div className="cp-between">
                            <span className="small muted">Giá trị khai báo bảo hiểm:</span>
                            <strong>{declaredValue.toLocaleString('vi-VN')} đ</strong>
                          </div>
                          <input
                            className="slider"
                            type="range"
                            min={0}
                            max={10_000_000}
                            step={200_000}
                            value={declaredValue}
                            onChange={(e) => setDeclaredValue(Number(e.target.value))}
                          />
                          <div className="cp-inline-note">
                            <ShieldCheck size={13} />
                            {declaredValue > 5_000_000
                              ? 'Trên 5 triệu: Tự động kích hoạt bắt buộc CCCD gắn chip + giữ tiền Escrow.'
                              : 'Bảo mật tiêu chuẩn: Mở tủ bằng QR + OTP hoặc chạm CCCD.'}
                          </div>
                        </div>

                        <button type="button" className="cp-next-branch" onClick={() => setActiveBranch('sender')}>
                          Tiếp theo: Điểm gửi &amp; Người gửi <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </section>

                  {/* NHÁNH 2: NGƯỜI GỬI & TRẠM TỦ GỬI */}
                  <section className={`cp-acc-item ${activeBranch === 'sender' ? 'is-open' : ''}`}>
                    <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('sender')}>
                      <span className="cp-acc-step">2</span>
                      <span className="cp-acc-summary">
                        <strong>Người gửi &amp; Trạm tủ gửi</strong>
                        <small>
                          {senderName} · {serviceMode === 'HOME' ? senderAddress : `${activeOrigin?.name ?? 'Sunrise'} (${preferredCellCode ? `Ngăn ${preferredCellCode}` : 'Tự cấp ngăn'})`}
                        </small>
                      </span>
                      <ChevronDown size={16} className="cp-acc-arrow" />
                    </button>

                    {activeBranch === 'sender' && (
                      <div className="cp-acc-body">
                        {/* Thẻ CCCD đã quét thu gọn thành 1 dòng — bấm Sửa mới bung 4 ô input */}
                        <div className="cp-identity-pill">
                          <UserCheck size={15} />
                          <div>
                            <strong>{senderName}</strong> · {senderPhone}
                            <small>CCCD chip: {senderCccd} (Đã xác thực)</small>
                          </div>
                          <button type="button" className="cp-text-btn" onClick={() => setEditSenderFields(!editSenderFields)}>
                            {editSenderFields ? 'Thu gọn' : 'Sửa'}
                          </button>
                        </div>

                        {editSenderFields && (
                          <div className="cp-grid-2">
                            <label className="cp-field">
                              <span>Họ tên người gửi</span>
                              <input value={senderName} onChange={(e) => setSenderName(e.target.value)} />
                            </label>
                            <label className="cp-field">
                              <span>Số điện thoại</span>
                              <input value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} />
                            </label>
                            <label className="cp-field">
                              <span>Số CCCD (12 số)</span>
                              <input value={senderCccd} onChange={(e) => setSenderCccd(e.target.value)} />
                            </label>
                            <label className="cp-field">
                              <span>Địa chỉ lấy hàng</span>
                              <input value={senderAddress} onChange={(e) => setSenderAddress(e.target.value)} />
                            </label>
                          </div>
                        )}

                        <div className="cp-grid-2">
                          <label className="cp-field">
                            <span>Khu vực gửi</span>
                            <select
                              value={senderCity}
                              onChange={(e) => {
                                const city = e.target.value
                                setSenderCity(city)
                                const first = allLockers.find((l) => l.city === city)
                                if (first) setOriginLockerId(first.id)
                                setPreferredCellCode('')
                              }}
                            >
                              <option value="Thành phố Hồ Chí Minh">TP. Hồ Chí Minh</option>
                              <option value="Hà Nội">Hà Nội (có trạm UTT)</option>
                              <option value="Đà Nẵng">Đà Nẵng</option>
                            </select>
                          </label>

                          {serviceMode !== 'HOME' ? (
                            <label className="cp-field">
                              <span>Trạm tủ &amp; khoang trống</span>
                              <select
                                value={activeOrigin?.id ?? ''}
                                onChange={(e) => {
                                  setOriginLockerId(e.target.value)
                                  setPreferredCellCode('')
                                }}
                              >
                                {senderLockers.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.name} ({l.availableCounts.totalAvailable}/{l.availableCounts.totalCells} trống)
                                  </option>
                                ))}
                              </select>
                            </label>
                          ) : (
                            <label className="cp-field">
                              <span>Địa chỉ Shipper tới lấy</span>
                              <input value={senderAddress} onChange={(e) => setSenderAddress(e.target.value)} />
                            </label>
                          )}
                        </div>

                        {serviceMode !== 'HOME' && activeOrigin && (
                          <div className="cp-sub-collapsible">
                            <div className="cp-between">
                              <span className="small">
                                Trống: <strong>S:{activeOrigin.availableCounts.S}</strong> ·{' '}
                                <strong>M:{activeOrigin.availableCounts.M}</strong> ·{' '}
                                <strong>L:{activeOrigin.availableCounts.L}</strong> ·{' '}
                                <strong>Lạnh:{activeOrigin.availableCounts.COLD}</strong>
                              </span>
                              <button
                                type="button"
                                className="cp-text-btn"
                                onClick={() => setShowMapInSend(!showMapInSend)}
                              >
                                {showMapInSend ? 'Ẩn bản đồ & sơ đồ' : 'Mở bản đồ / chọn ngăn'}
                              </button>
                            </div>

                            {showMapInSend && (
                              <div className="cp-stack-sm" style={{ marginTop: 8 }}>
                                <ExpandableMap
                                  title={`Trạm tủ ${senderCity}`}
                                  points={senderLockers.map((l) => ({
                                    id: l.id,
                                    name: l.name,
                                    lat: l.lat,
                                    lng: l.lng,
                                    badge: l.available,
                                    address: l.address,
                                  }))}
                                  selectedId={activeOrigin.id}
                                  onSelect={(id) => {
                                    setOriginLockerId(id)
                                    setPreferredCellCode('')
                                  }}
                                />
                                {/* Khung cuộn giới hạn chiều cao cho sơ đồ khoang */}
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
                              </div>
                            )}
                          </div>
                        )}

                        <button type="button" className="cp-next-branch" onClick={() => setActiveBranch('receiver')}>
                          Tiếp theo: Người nhận &amp; Điểm đến <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </section>

                  {/* NHÁNH 3: NGƯỜI NHẬN & ĐIỂM ĐẾN */}
                  <section className={`cp-acc-item ${activeBranch === 'receiver' ? 'is-open' : ''}`}>
                    <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('receiver')}>
                      <span className="cp-acc-step">3</span>
                      <span className="cp-acc-summary">
                        <strong>Người nhận &amp; Điểm nhận</strong>
                        <small>
                          {receiverName} ·{' '}
                          {serviceMode === 'INTERNATIONAL'
                            ? countrySpec.label.slice(0, 14)
                            : serviceMode === 'HOME' && homeDirection === 'DOOR_TO_DOOR'
                              ? receiverAddress
                              : activeDest?.name ?? 'ĐH Công nghệ GTVT (UTT)'}
                        </small>
                      </span>
                      <ChevronDown size={16} className="cp-acc-arrow" />
                    </button>

                    {activeBranch === 'receiver' && (
                      <div className="cp-acc-body">
                        <div className="cp-identity-pill">
                          <Users size={15} />
                          <div>
                            <strong>{receiverName}</strong> · {receiverPhone}
                            <small>{receiverAddress}</small>
                          </div>
                          <button
                            type="button"
                            className="cp-text-btn"
                            onClick={() => setEditReceiverFields(!editReceiverFields)}
                          >
                            {editReceiverFields ? 'Thu gọn' : 'Sửa'}
                          </button>
                        </div>

                        {editReceiverFields && (
                          <div className="cp-grid-2">
                            <label className="cp-field">
                              <span>Họ tên người nhận</span>
                              <input value={receiverName} onChange={(e) => setReceiverName(e.target.value)} />
                            </label>
                            <label className="cp-field">
                              <span>Số điện thoại</span>
                              <input value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} />
                            </label>
                            <label className="cp-field cp-col-span-2">
                              <span>Địa chỉ người nhận</span>
                              <input value={receiverAddress} onChange={(e) => setReceiverAddress(e.target.value)} />
                            </label>
                          </div>
                        )}

                        {serviceMode !== 'INTERNATIONAL' && (
                          <div className="cp-grid-2">
                            <label className="cp-field">
                              <span>Tỉnh / Thành nhận</span>
                              <select
                                value={receiverCity}
                                onChange={(e) => {
                                  const city = e.target.value
                                  setReceiverCity(city)
                                  const first = allLockers.find((l) => l.city === city)
                                  if (first) setDestLockerId(first.id)
                                }}
                              >
                                <option value="Hà Nội">Hà Nội</option>
                                <option value="Thành phố Hồ Chí Minh">TP. Hồ Chí Minh</option>
                                <option value="Đà Nẵng">Đà Nẵng</option>
                              </select>
                            </label>
                            <label className="cp-field">
                              <span>Tủ đích (hoặc tủ dự phòng)</span>
                              <select value={activeDest?.id ?? ''} onChange={(e) => setDestLockerId(e.target.value)}>
                                {receiverLockers.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.name} ({l.availableCounts.totalAvailable} trống)
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}

                        <button type="button" className="cp-next-branch" onClick={() => setActiveBranch('item')}>
                          Tiếp theo: Kiện hàng &amp; Thanh toán <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </section>

                  {/* NHÁNH 4: HÀNG HOÁ AI & BÁO GIÁ GỌN */}
                  <section className={`cp-acc-item ${activeBranch === 'item' ? 'is-open' : ''}`}>
                    <button type="button" className="cp-acc-head" onClick={() => setActiveBranch('item')}>
                      <span className="cp-acc-step">4</span>
                      <span className="cp-acc-summary">
                        <strong>Kiện hàng &amp; Tổng cước</strong>
                        <small>
                          {itemCategory} · Cỡ {parcelSize} · <strong>{quoteTotal.toLocaleString('vi-VN')}đ</strong>
                        </small>
                      </span>
                      <ChevronDown size={16} className="cp-acc-arrow" />
                    </button>

                    {activeBranch === 'item' && (
                      <div className="cp-acc-body">
                        <div className="cp-grid-2">
                          <label className="cp-field">
                            <span>Loại hàng hoá</span>
                            <select value={itemCategory} onChange={(e) => setItemCategory(e.target.value)}>
                              <option>Quần áo &amp; Phụ kiện</option>
                              <option>Tài liệu &amp; Hồ sơ</option>
                              <option>Thiết bị điện tử</option>
                              <option>Thực phẩm / Quà tặng</option>
                              <option>Mỹ phẩm đóng hộp</option>
                            </select>
                          </label>
                          <label className="cp-field">
                            <span>Cỡ ngăn &amp; Nhiệt độ</span>
                            <select
                              value={`${parcelSize}-${compartmentType}`}
                              onChange={(e) => {
                                const [sz, ct] = e.target.value.split('-') as ['S' | 'M' | 'L', 'STANDARD' | 'COLD']
                                setParcelSize(sz)
                                setCompartmentType(ct)
                              }}
                            >
                              <option value="S-STANDARD">Ngăn S · Thường (nhỏ gọn)</option>
                              <option value="M-STANDARD">Ngăn M · Thường (tiêu chuẩn)</option>
                              <option value="L-STANDARD">Ngăn L · Thường (thùng lớn)</option>
                              <option value="M-COLD">Ngăn Lạnh 2–8°C (giữ nhiệt)</option>
                            </select>
                          </label>
                        </div>

                        <div className="cp-between">
                          <label className="cp-toggle-row">
                            <input type="checkbox" checked={fragile} onChange={(e) => setFragile(e.target.checked)} />
                            <span>Hàng dễ vỡ (+10k bọc chống sốc)</span>
                          </label>
                          {serviceMode !== 'INTERNATIONAL' && (
                            <select
                              className="cp-mini-select"
                              value={payer}
                              onChange={(e) => setPayer(e.target.value as 'sender' | 'receiver')}
                            >
                              <option value="sender">Người gửi trả</option>
                              <option value="receiver">Người nhận trả</option>
                            </select>
                          )}
                        </div>

                        {/* Phí thu gọn 1 dòng + bấm mới xổ cây chi tiết phí */}
                        <div className="cp-fee-tree">
                          <button type="button" className="cp-fee-head" onClick={() => setShowFeeTree(!showFeeTree)}>
                            <span>
                              {showFeeTree ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Tổng thanh toán tạm
                              tính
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
                                <span>├─ Phụ phí dịch vụ ({modeSummary})</span>
                                <b>{quoteBreakdown.serviceFee.toLocaleString('vi-VN')} đ</b>
                              </div>
                              <div>
                                <span>└─ Bảo hiểm &amp; định danh</span>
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
              </>
            )}
          </div>
        )}

        {/* ================= TAB 3: NHẬN HÀNG THU GỌN ================= */}
        {tab === 'receive' && (
          <div className="cp-pane">
            <div className="cp-hero-compact">
              <h1>Nhận hàng nhanh 1 khung</h1>
              <p>Gom tra cứu đơn, mở khoang QR/OTP và chuyển sang Giao tận nhà vào cùng một bố cục gọn.</p>
            </div>

            <div className="cp-card cp-stack-sm">
              <div className="cp-grid-2">
                <label className="cp-field">
                  <span>Chọn đơn mẫu / nhập mã</span>
                  <select value={receiveOrderId} onChange={(e) => setReceiveOrderId(e.target.value)}>
                    <option value="TL-2058">TL-2058 · Ngăn B2 (Tiêu chuẩn)</option>
                    <option value="TL-6205">TL-6205 · Đơn &gt;5tr (Bắt buộc CCCD)</option>
                  </select>
                </label>
                <label className="cp-field">
                  <span>Cách nhận hàng</span>
                  <select value={receiveMode} onChange={(e) => setReceiveMode(e.target.value as 'LOCKER' | 'HOME')}>
                    <option value="LOCKER">Mở tủ lấy ngay (0đ)</option>
                    <option value="HOME">Shipper giao tận nhà (+18k)</option>
                  </select>
                </label>
              </div>

              {/* Cây thông tin đơn thu gọn 1 dòng, bấm mới bung */}
              <div className="cp-fee-tree">
                <button
                  type="button"
                  className="cp-fee-head"
                  onClick={() => setShowOrderDetailTree(!showOrderDetailTree)}
                >
                  <span>
                    {showOrderDetailTree ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Chi tiết đơn{' '}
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
                      <Fingerprint size={15} /> Đơn giá trị cao trên 5 triệu: Vui lòng chạm CCCD gắn chip để mở khoang.
                    </div>
                    <Link href={`/receive/verify?method=id&orderId=${receiveOrderId}`} className="cp-btn-primary cp-full">
                      Quét chip CCCD mở ngăn {verifySnap.orderDetails.cellCode} <ArrowRight size={15} />
                    </Link>
                  </div>
                ) : (
                  <div className="cp-stack-sm">
                    <div className="cp-grid-2" style={{ alignItems: 'end' }}>
                      <label className="cp-field">
                        <span>Mã OTP 6 số {verifySnap?.demoOtp ? `(Gợi ý demo: ${verifySnap.demoOtp})` : ''}</span>
                        <input
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          placeholder={verifySnap?.demoOtp ?? 'Nhập 6 số OTP'}
                        />
                      </label>
                      <button type="button" className="cp-btn-primary" onClick={() => void handleVerifyOtp()}>
                        <Check size={15} /> Mở khoang {verifySnap?.orderDetails.cellCode ?? 'B2'}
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
                  <button type="button" className="cp-btn-primary cp-full" onClick={() => void handleScheduleHomeDelivery()}>
                    <Home size={15} /> Đặt Shipper giao tận nhà (+18.000đ)
                  </button>
                </div>
              )}

              {receiveMsg && <div className="cp-success-note">{receiveMsg}</div>}
            </div>
          </div>
        )}

        {/* ================= TAB 4: TỦ & KHOANG QUA THANH CUỘN ================= */}
        {tab === 'lockers' && (
          <div className="cp-pane">
            <div className="cp-hero-compact">
              <h1>Tra cứu Tủ &amp; Khoang trống</h1>
              <p>Danh sách trạm và ma trận 40 khoang được đặt trong vùng cuộn cố định — không làm trôi dài trang.</p>
            </div>

            <div className="cp-grid-2" style={{ marginBottom: 10 }}>
              <label className="cp-field">
                <span>Khu vực bản đồ</span>
                <select
                  value={browseCity}
                  onChange={(e) => {
                    const next = e.target.value
                    setBrowseCity(next)
                    const first = next === 'ALL' ? allLockers[0] : allLockers.find((l) => l.city === next)
                    if (first) setSelectedBrowseId(first.id)
                  }}
                >
                  <option value="Hà Nội">Hà Nội (UTT · Cầu Giấy · Hoàn Kiếm)</option>
                  <option value="Thành phố Hồ Chí Minh">TP. Hồ Chí Minh (3 trạm)</option>
                  <option value="Đà Nẵng">Đà Nẵng (2 trạm)</option>
                  <option value="ALL">Toàn quốc (8 trạm)</option>
                </select>
              </label>
              <label className="cp-field">
                <span>Lọc loại khoang</span>
                <select
                  value={cellFilter}
                  onChange={(e) => setCellFilter(e.target.value as 'ALL' | 'S' | 'M' | 'L' | 'COLD')}
                >
                  <option value="ALL">Tất cả khoang</option>
                  <option value="S">Chỉ khoang cỡ S</option>
                  <option value="M">Chỉ khoang cỡ M</option>
                  <option value="L">Chỉ khoang cỡ L</option>
                  <option value="COLD">Khoang lạnh 2–8°C</option>
                </select>
              </label>
            </div>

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

            {/* VÙNG CUỘN 1: Danh sách trạm tủ có thanh cuộn dọc gọn gàng */}
            <div className="cp-section-head" style={{ marginTop: 12 }}>
              <span>DANH SÁCH TRẠM ({browseLockers.length}) · CUỘN ĐỂ CHỌN</span>
              <span className="muted">Thanh cuộn dọc</span>
            </div>
            <div className="cp-station-scroll-box">
              {browseLockers.map((locker) => {
                const isSel = locker.id === activeBrowseLocker?.id
                return (
                  <button
                    type="button"
                    key={locker.id}
                    className={`cp-station-row ${isSel ? 'is-selected' : ''}`}
                    onClick={() => setSelectedBrowseId(locker.id)}
                  >
                    <MapPin size={14} />
                    <span className="cp-station-copy">
                      <strong>{locker.name}</strong>
                      <small>{locker.address}</small>
                    </span>
                    <span className="cp-station-badge">
                      {locker.availableCounts.totalAvailable}/{locker.availableCounts.totalCells} trống
                    </span>
                  </button>
                )
              })}
            </div>

            {/* VÙNG CUỘN 2: Sơ đồ khoang thời gian thực của trạm đang chọn */}
            {activeBrowseLocker && (
              <>
                <div className="cp-section-head" style={{ marginTop: 12 }}>
                  <span>SƠ ĐỒ KHOANG · {activeBrowseLocker.name.toUpperCase()}</span>
                  <span className="muted">
                    S:{activeBrowseLocker.availableCounts.S} · M:{activeBrowseLocker.availableCounts.M} · L:
                    {activeBrowseLocker.availableCounts.L} · ❄️{activeBrowseLocker.availableCounts.COLD}
                  </span>
                </div>
                <div className="cp-cell-scroll-box">
                  <div className="locker-grid">
                    {activeBrowseLocker.cells
                      .filter((c) => {
                        if (cellFilter === 'ALL') return true
                        if (cellFilter === 'COLD') return c.compartmentType === 'COLD'
                        return c.compartmentType === 'STANDARD' && c.size === cellFilter
                      })
                      .map((cell) => (
                        <div
                          key={cell.id}
                          className="locker-cell"
                          data-state={cell.state}
                          title={`${cell.code} · Cỡ ${cell.size}${cell.compartmentType === 'COLD' ? ' (Lạnh)' : ''} · ${cell.state}`}
                        >
                          {cell.code}
                        </div>
                      ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Thanh lối tắt đáy siêu gọn */}
        <div className="cp-footer-bar">
          <Link href="/kiosk">
            <MonitorSmartphone size={13} /> Kiosk Tủ
          </Link>
          <Link href="/member">
            <Sparkles size={13} /> Thành viên
          </Link>
          <Link href="/cold">
            <Snowflake size={13} /> Tủ lạnh
          </Link>
          <Link href="/admin">
            <Layers size={13} /> Admin
          </Link>
        </div>
      </div>
    </MainShell>
  )
}
