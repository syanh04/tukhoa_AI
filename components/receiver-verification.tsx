'use client'

import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  ArrowRight,
  Check,
  Clock3,
  CreditCard,
  Fingerprint,
  Home,
  KeyRound,
  QrCode,
  ShieldCheck,
  Smartphone,
  Truck,
  WalletCards,
} from 'lucide-react'
import type {
  VerificationAction,
  VerificationMethod,
  VerificationSnapshot,
} from '@/lib/server/verification'
import {
  Banner,
  Card,
  Choice,
  Header,
  MainShell,
  Pill,
  PrimaryButton,
  QR,
  StateControls,
  Stepper,
  palette,
} from '@/components/ui-kit'

type ReceiverVerificationProps = {
  route: string
  query: string
  initialVerification: VerificationSnapshot
}

function timeLabel(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function ReceiverVerification({
  route,
  query,
  initialVerification,
}: ReceiverVerificationProps) {
  const router = useRouter()
  const params = new URLSearchParams(query)
  const highValue = initialVerification.highValue
  const orderId = initialVerification.orderId
  const preferredMethod: VerificationMethod =
    highValue || params.get('method') === 'id' ? 'id' : 'qr-otp'
  const initialDetails = initialVerification.orderDetails
  const initialAlreadyHome =
    initialDetails?.serviceMode === 'HOME' &&
    initialDetails?.serviceDetail?.homeDirection === 'LOCKER_TO_HOME'
  const [selectedMethod, setSelectedMethod] = useState<VerificationMethod>(preferredMethod)
  const [receiveMode, setReceiveMode] = useState<'locker' | 'home'>(
    params.get('mode') === 'home' || initialAlreadyHome ? 'home' : 'locker'
  )
  const [homeAddress, setHomeAddress] = useState(
    initialDetails?.receiverAddress || '45 Trần Duy Hưng, Cầu Giấy, Hà Nội'
  )
  const [homeTimeSlot, setHomeTimeSlot] = useState<'Sáng (08:00–12:00)' | 'Chiều (13:30–17:30)' | 'Tối (18:00–21:00)' | 'Hỏa tốc 45 phút'>(
    (initialDetails?.serviceDetail?.homeTimeSlot as 'Chiều (13:30–17:30)') || 'Chiều (13:30–17:30)'
  )
  const [homeFragile, setHomeFragile] = useState(Boolean(initialDetails?.fragile))
  const [homeCold, setHomeCold] = useState(Boolean(initialDetails?.serviceDetail?.coldChain))
  const [homeFallback, setHomeFallback] = useState(true)
  const [homeScheduled, setHomeScheduled] = useState<{
    fee: number
    totalPayableAtDoor: number
    shipper: string
  } | null>(
    initialAlreadyHome
      ? {
          fee: initialDetails?.serviceFee ?? 22_000,
          totalPayableAtDoor: Number(initialDetails?.serviceDetail?.totalPayableAtDoor ?? initialDetails?.totalAmount ?? 22_000),
          shipper: String(initialDetails?.serviceDetail?.shipperName ?? 'Trần Quốc Khánh · Shipper đối tác'),
        }
      : null
  )
  const verificationUrl = `/api/verification?orderId=${encodeURIComponent(orderId)}`

  const {
    data: serverVerification = initialVerification,
    mutate: updateVerification,
    isValidating,
  } = useSWR<VerificationSnapshot>(
    verificationUrl,
    async (url: string) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error('Không tải được trạng thái xác minh.')
      return response.json() as Promise<VerificationSnapshot>
    },
    { fallbackData: initialVerification, revalidateOnFocus: false }
  )

  const [verificationOverride, setVerificationOverride] = useState<VerificationSnapshot | null>(null)
  const verification = verificationOverride ?? serverVerification
  const details = verification.orderDetails

  const [otp, setOtp] = useState('')
  const [orderCode, setOrderCode] = useState('')
  const [manualCodeOpen, setManualCodeOpen] = useState(false)
  const [qrUnlocked, setQrUnlocked] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'card'>('wallet')
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState(false)
  const [doorClosed, setDoorClosed] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [previewLockUntil] = useState(() => Date.now() + 15 * 60_000)
  const [error, setError] = useState(
    params.get('state') === 'wrong' ? 'OTP chưa đúng. Kiểm tra mã và thử lại.' : ''
  )
  const [notice, setNotice] = useState('')

  const digits = Array.from({ length: 6 }, (_, index) => otp[index] ?? '')
  const demoLocked = params.get('state') === 'locked'
  const lockedUntil =
    demoLocked && !verification.lockedUntil ? previewLockUntil : verification.lockedUntil
  const locked = demoLocked || verification.status === 'locked'
  const resendSeconds = Math.max(0, Math.ceil((verification.resendAvailableAt - now) / 1000))
  const otpRemainingMs = Math.max(0, verification.otpExpiresAt - now)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  function urlFor(path: string, method: VerificationMethod = selectedMethod) {
    const search = new URLSearchParams({ orderId, method })
    return `${path}?${search.toString()}`
  }

  async function sendAction(action: VerificationAction, value = '') {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/verification?orderId=${encodeURIComponent(orderId)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, value }),
      })
      const result = (await response.json()) as VerificationSnapshot & { error?: string }
      if (result.orderId) {
        setVerificationOverride(result)
        setNow(Date.now())
        await updateVerification(result, false)
      }
      if (!response.ok) {
        setError(result.error || 'Không thể xác minh lúc này.')
        return null
      }
      return result
    } catch {
      setError('Không kết nối được máy chủ xác minh. Hãy thử lại.')
      return null
    } finally {
      setBusy(false)
    }
  }

  async function submitOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await sendAction('verify-otp', otp)) router.push(urlFor('/receive/pay', 'qr-otp'))
  }

  async function submitOrderCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await sendAction('confirm-order-code', orderCode)) {
      setNotice('Mã đơn đã khớp. Bạn vẫn cần OTP để xác minh người nhận.')
      setManualCodeOpen(false)
    }
  }

  async function scanIdentity() {
    if (await sendAction('scan-id', '')) router.push(urlFor('/receive/pay', 'id'))
  }

  async function resendOtp() {
    const updated = await sendAction('resend-otp')
    if (updated) {
      setNotice(`Đã tạo lại OTP mới: ${updated.demoOtp} (hiệu lực 04:12).`)
    }
  }

  async function completePaymentAndOpen() {
    setPaying(true)
    setError('')
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/pay`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ method: paymentMethod }),
      })
      const payload = (await response.json()) as {
        ok?: boolean
        verification?: VerificationSnapshot
        error?: string
      }
      if (!response.ok) {
        setError(payload.error || 'Không thể hoàn tất thanh toán lúc này.')
        return
      }
      if (payload.verification) {
        setVerificationOverride(payload.verification)
        await updateVerification(payload.verification, false)
      }
      router.push(urlFor('/receive/done', verification.verifiedMethod ?? preferredMethod))
    } catch {
      setError('Mất kết nối máy chủ thanh toán. Vui lòng thử lại.')
    } finally {
      setPaying(false)
    }
  }

  async function confirmDoorClosedSensor() {
    setBusy(true)
    try {
      const res = await fetch('/api/hardware', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          event: 'PICKUP_DOOR_CLOSED',
          orderCode: orderId,
          cellCode,
        }),
      })
      if (res.ok) setDoorClosed(true)
    } finally {
      setBusy(false)
    }
  }

  function handleOtpKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) {
      event.preventDefault()
      return
    }
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      const previous = document.getElementById(`otp-${index}`)
      previous?.focus()
    }
  }

  function updateOtpDigit(index: number, rawValue: string) {
    const value = rawValue.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[index] = value
    setOtp(next.join(''))
    if (value && index < 5) document.getElementById(`otp-${index + 2}`)?.focus()
  }

  const title =
    route === '/receive'
      ? 'Người nhận · Cách nhận'
      : route === '/receive/order'
        ? 'Người nhận · Chi tiết đơn'
        : route === '/receive/pay'
          ? 'Người nhận · Thanh toán khi lấy'
          : route === '/receive/done'
            ? 'Người nhận · Hoàn tất'
            : `Người nhận · ${preferredMethod === 'id' ? 'CCCD gắn chip' : 'QR + OTP'}`

  const backHref =
    route === '/receive'
      ? '/'
      : route === '/receive/order'
        ? `/receive?orderId=${encodeURIComponent(orderId)}`
        : route === '/receive/verify'
          ? urlFor('/receive/order')
          : route === '/receive/pay'
            ? urlFor('/receive/verify', verification.verifiedMethod ?? preferredMethod)
            : '/'

  const cellCode = details?.cellCode ?? 'B2'
  const amountDue = details?.totalAmount ?? 29_500
  const baseOrderDue = details?.baseOrderDue ?? (details?.payer === 'receiver' && details?.paymentStatus !== 'PAID' ? 29_500 : 0)
  const homeFeePreview =
    22_000 +
    (homeTimeSlot === 'Hỏa tốc 45 phút' ? 15_000 : homeTimeSlot === 'Tối (18:00–21:00)' ? 8_000 : 0) +
    (homeFragile ? 10_000 : 0) +
    (homeCold ? 12_000 : 0)
  const totalDoorPreview = baseOrderDue + homeFeePreview

  async function scheduleHomeDelivery() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/home-delivery`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'schedule',
          address: homeAddress,
          timeSlot: homeTimeSlot,
          fragile: homeFragile,
          coldChain: homeCold,
          fallbackToLocker: homeFallback,
        }),
      })
      const payload = (await response.json()) as {
        ok?: boolean
        homeDeliveryFee?: number
        totalPayableAtDoor?: number
        detail?: { shipperName?: string }
        error?: string
      }
      if (!response.ok) {
        setError(payload.error || 'Không thể đặt lịch giao tận nhà.')
        return
      }
      setHomeScheduled({
        fee: payload.homeDeliveryFee ?? homeFeePreview,
        totalPayableAtDoor: payload.totalPayableAtDoor ?? totalDoorPreview,
        shipper: payload.detail?.shipperName ?? 'Shipper đối tác SmartLocker',
      })
      await updateVerification()
    } catch {
      setError('Mất kết nối máy chủ. Vui lòng thử lại.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelHomeDelivery() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/home-delivery`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      })
      if (response.ok) {
        setHomeScheduled(null)
        setReceiveMode('locker')
        await updateVerification()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <MainShell role="receiver">
      <Header
        title={title}
        role={route === '/receive/verify' && preferredMethod === 'id' ? 'kiosk' : 'receiver'}
        backHref={backHref}
        step={
          route === '/receive/order'
            ? undefined
            : route === '/receive/pay'
              ? 3
              : route === '/receive/verify'
                ? 2
                : undefined
        }
      />
      {route !== '/receive' && route !== '/receive/done' && route !== '/receive/pay' && (
        <Stepper
          step={route === '/receive/order' ? 1 : route === '/receive/verify' ? 2 : 1}
          color={palette.receiver}
        />
      )}
      <div className="main-screen verification-screen">
        {route === '/receive' && (
          <>
            <div className="hero">
              <div className="eyebrow-top">ĐƠN HÀNG DÀNH CHO BẠN</div>
              <h1>Đơn #{orderId} đang chờ bạn</h1>
              <p>
                Giá trị khai báo{' '}
                <strong>{verification.declaredValue.toLocaleString('vi-VN')} đ</strong>
              </p>
            </div>
            {highValue && (
              <Banner tone="warning">
                Đơn từ 5 triệu trở lên cần xác minh CCCD gắn chip trước khi mở tủ.
              </Banner>
            )}
            <div className="verification-methods">
              <Choice
                icon={<QrCode size={19} />}
                title="Mã QR đơn + OTP tại tủ"
                description={
                  highValue
                    ? 'Không khả dụng cho đơn giá trị cao'
                    : 'Dùng mã trong ứng dụng và OTP gửi về số điện thoại'
                }
                selected={receiveMode === 'locker' && selectedMethod === 'qr-otp'}
                disabled={highValue}
                onSelect={() => {
                  setReceiveMode('locker')
                  setSelectedMethod('qr-otp')
                }}
              />
              <Choice
                icon={<Fingerprint size={19} />}
                title="Chạm chip CCCD tại tủ"
                description="Xác minh trực tiếp tại đầu đọc của tủ · dùng được cho mọi đơn"
                selected={receiveMode === 'locker' && selectedMethod === 'id'}
                onSelect={() => {
                  setReceiveMode('locker')
                  setSelectedMethod('id')
                }}
              />
              <Choice
                icon={<Home size={19} />}
                title="Đổi sang Giao tận nhà"
                description="Bận không ra được tủ? Shipper lấy từ tủ giao tận cửa · từ 22.000 đ"
                selected={receiveMode === 'home'}
                onSelect={() => {
                  setReceiveMode('home')
                  setError('')
                }}
              />
            </div>

            {receiveMode === 'home' ? (
              <>
                <Card className="stack">
                  <div className="eyebrow-top">GIAO TỪ TỦ VỀ TẬN NHÀ</div>
                  <label className="field">
                    <span className="field-label">Địa chỉ nhận hàng tận nhà</span>
                    <input
                      className="field-input field-normal"
                      value={homeAddress}
                      onChange={(e) => setHomeAddress(e.target.value)}
                      placeholder="Số nhà, đường, quận/huyện"
                    />
                  </label>
                  <div className="eyebrow-top">KHUNG GIỜ GIAO</div>
                  <div className="chip-row">
                    {(['Sáng (08:00–12:00)', 'Chiều (13:30–17:30)', 'Tối (18:00–21:00)', 'Hỏa tốc 45 phút'] as const).map((slot) => (
                      <button
                        type="button"
                        key={slot}
                        className={`chip ${homeTimeSlot === slot ? 'active' : ''}`}
                        onClick={() => setHomeTimeSlot(slot)}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                  <label className="check-line">
                    <input type="checkbox" checked={homeFragile} onChange={(e) => setHomeFragile(e.target.checked)} />
                    <span>Hàng dễ vỡ · chống sốc (+10.000 đ)</span>
                  </label>
                  <label className="check-line">
                    <input type="checkbox" checked={homeCold} onChange={(e) => setHomeCold(e.target.checked)} />
                    <span>Túi giữ lạnh 2–8°C (+12.000 đ)</span>
                  </label>
                  <label className="check-line">
                    <input type="checkbox" checked={homeFallback} onChange={(e) => setHomeFallback(e.target.checked)} />
                    <span>Nếu vắng nhà, tự gửi lại vào tủ SmartLocker gần nhất</span>
                  </label>
                  <div className="money-row" style={{ marginTop: 4 }}>
                    <span>Phí đơn hàng còn cần trả</span>
                    <strong>{baseOrderDue.toLocaleString('vi-VN')} đ</strong>
                  </div>
                  <div className="money-row">
                    <span>Phụ phí Shipper giao tận nhà</span>
                    <strong>+{homeFeePreview.toLocaleString('vi-VN')} đ</strong>
                  </div>
                  <div className="money-total">
                    <span>Tổng thanh toán khi nhận tại nhà</span>
                    <strong>{totalDoorPreview.toLocaleString('vi-VN')} đ</strong>
                  </div>
                </Card>
                {highValue && (
                  <Banner tone="warning">
                    Đơn trên 5 triệu: Shipper bắt buộc đối chiếu CCCD gắn chip + OTP tận tay khi giao.
                  </Banner>
                )}
                {error && <Banner tone="error">{error}</Banner>}
                {homeScheduled ? (
                  <>
                    <Banner tone="success">
                      Đã điều phối {homeScheduled.shipper} lấy từ ngăn {cellCode} giao tận nhà · Cần thanh toán khi nhận: {homeScheduled.totalPayableAtDoor.toLocaleString('vi-VN')} đ.
                    </Banner>
                    <PrimaryButton href={`/orders/${orderId}`} icon={<Truck size={18} />}>
                      Theo dõi Shipper trên bản đồ
                    </PrimaryButton>
                    <button
                      type="button"
                      className="chip"
                      style={{ width: '100%', justifyContent: 'center', marginTop: 8, minHeight: 40 }}
                      disabled={busy}
                      onClick={() => void cancelHomeDelivery()}
                    >
                      Đổi ý · Hủy giao tận nhà để tự ra tủ lấy
                    </button>
                  </>
                ) : (
                  <PrimaryButton onClick={() => void scheduleHomeDelivery()} disabled={busy}>
                    {busy
                      ? 'Đang điều phối Shipper…'
                      : `Xác nhận giao tận nhà (Tổng ${totalDoorPreview.toLocaleString('vi-VN')} đ)`}
                  </PrimaryButton>
                )}
              </>
            ) : (
              <>
                <div className="verification-policy">
                  <ShieldCheck size={19} />
                  <span>
                    {highValue
                      ? 'Bắt buộc: xác minh bằng CCCD gắn chip.'
                      : 'Bạn có thể chọn QR + OTP hoặc CCCD gắn chip.'}
                  </span>
                  <Pill tone={highValue ? 'gold' : 'blue'}>
                    {highValue ? 'Trên 5 triệu · CCCD' : 'QR + OTP / CCCD'}
                  </Pill>
                </div>
                <PrimaryButton href={urlFor('/receive/order')}>Xem chi tiết đơn</PrimaryButton>
              </>
            )}
          </>
        )}

        {route === '/receive/order' && (
          <>
            <div className="order-hero">
              <div className="hero">
                <div className="eyebrow-top">ĐƠN HÀNG ĐẾN TAY BẠN</div>
                <h1>Chi tiết đơn hàng</h1>
              </div>
              <Pill tone="green">
                {details?.status === 'COMPLETED' ? 'Đã lấy hàng' : 'Đang chờ bạn lấy'}
              </Pill>
            </div>
            <Card className="verification-order-card">
              <Summary label="Mã đơn" value={`#${orderId}`} />
              <Summary label="Người gửi" value={details?.senderMasked ?? 'Nguyễn Văn M***'} />
              <Summary label="Món đồ" value={details?.itemName ?? 'Hộp quà chăm sóc'} />
              <Summary
                label="Giá trị khai báo"
                value={`${verification.declaredValue.toLocaleString('vi-VN')} đ`}
              />
              <Summary label="Tủ nhận" value={details?.lockerLabel ?? 'Sunrise A12 · ngăn B2'} />
              <Summary label="Hạn lấy hàng" value={details?.deadlineLabel ?? 'Còn 46 giờ'} />
            </Card>
            <Card className="verification-fee-card">
              <div className="eyebrow-top">PHÍ ĐƠN HÀNG</div>
              <div className="money-row">
                <span>Tiền ship</span>
                <strong>{(details?.shippingFee ?? 15_000).toLocaleString('vi-VN')} đ</strong>
              </div>
              <div className="money-row">
                <span>Bảo hiểm</span>
                <strong>{(details?.insuranceFee ?? 16_000).toLocaleString('vi-VN')} đ</strong>
              </div>
              {(details?.discountAmount ?? 0) > 0 && (
                <div className="money-row verification-discount">
                  <span>Voucher ưu đãi</span>
                  <strong>-{details.discountAmount.toLocaleString('vi-VN')} đ</strong>
                </div>
              )}
              <div className="money-total">
                <span>Tổng phải trả</span>
                <strong>{amountDue.toLocaleString('vi-VN')} đ</strong>
              </div>
              <div className="small muted">
                Người trả phí:{' '}
                {details?.payer === 'sender' || details?.paymentStatus === 'PAID'
                  ? 'Đã thanh toán trước bởi người gửi'
                  : 'bạn (người nhận)'}
              </div>
            </Card>
            <div className="verification-method-summary">
              <span>Phương thức xác minh</span>
              <strong>{selectedMethod === 'id' ? 'CCCD gắn chip' : 'QR + OTP'}</strong>
            </div>
            <PrimaryButton href={urlFor('/receive/verify')}>
              {amountDue > 0 ? 'Xác minh & thanh toán' : 'Xác minh để mở ngăn'}
            </PrimaryButton>
          </>
        )}

        {route === '/receive/verify' && (
          <>
            <div className="hero">
              <div className="eyebrow-top">BƯỚC 2 · XÁC MINH NGƯỜI NHẬN</div>
              <h1>{preferredMethod === 'id' ? 'Xác minh bằng CCCD' : 'Mở tủ bằng QR + OTP'}</h1>
              <p>
                Đơn <strong>#{orderId}</strong> · giá trị{' '}
                {verification.declaredValue.toLocaleString('vi-VN')} đ
              </p>
            </div>
            {highValue && preferredMethod !== 'id' && (
              <Banner tone="error">Đơn trên 5 triệu chỉ được xác minh bằng CCCD gắn chip.</Banner>
            )}
            {error && !locked && preferredMethod === 'qr-otp' && !qrUnlocked && (
              <Banner tone="error">{error}</Banner>
            )}
            {locked ? (
              <div role="alert">
                <Card className="verification-locked">
                  <span className="verification-lock-icon">
                    <Clock3 size={24} />
                  </span>
                  <div>
                    <strong>Đơn tạm khóa</strong>
                    <p>
                      Đã vượt quá số lần xác minh. Thử lại sau{' '}
                      {timeLabel(Math.max(0, lockedUntil - now))}.
                    </p>
                  </div>
                  <Pill tone="red">15 phút</Pill>
                </Card>
              </div>
            ) : preferredMethod === 'id' ? (
              <Card className="verification-id-card">
                <div className="verification-id-icon">
                  <Fingerprint size={27} />
                </div>
                <span className="eyebrow-top">XÁC MINH TẠI TỦ</span>
                <h2>Chạm chip CCCD để tiếp tục</h2>
                <p>Đưa CCCD gắn chip vào đầu đọc để hệ thống đối chiếu định danh người nhận.</p>
                <button
                  type="button"
                  className="verification-submit"
                  disabled={busy}
                  onClick={() => void scanIdentity()}
                >
                  <Fingerprint size={18} />
                  {busy ? 'Đang xác thực...' : 'Mô phỏng chạm chip CCCD'}
                </button>
                <div className="verification-demo-note">
                  <ShieldCheck size={15} />
                  Kết quả xác minh được lưu trực tiếp vào phiên đơn #{orderId}
                </div>
              </Card>
            ) : (
              <>
                {!qrUnlocked ? (
                  <Card className="verification-gate">
                    <div className="verification-gate-icon">
                      <Fingerprint size={22} />
                    </div>
                    <div className="eyebrow-top">MÃ NHẬN ĐƯỢC BẢO VỆ</div>
                    <h2>Xác thực để xem mã</h2>
                    <p>
                      Dùng vân tay hoặc khuôn mặt trên thiết bị để mở mã QR nhận hàng cho đơn #
                      {orderId}.
                    </p>
                    <button
                      type="button"
                      className="verification-submit"
                      onClick={() => setQrUnlocked(true)}
                    >
                      <Fingerprint size={18} />
                      Mô phỏng xác thực sinh trắc
                    </button>
                  </Card>
                ) : (
                  <Card className="verification-qr-card">
                    <div className="verification-qr-heading">
                      <span>
                        <QrCode size={19} />
                      </span>
                      <div>
                        <strong>Đưa mã này cho tủ quét</strong>
                        <small>Mã QR động gắn phiên xác minh đơn #{orderId}</small>
                      </div>
                    </div>
                    <QR
                      size="large"
                      value={`smartlocker://pickup/${orderId}?cell=${cellCode}`}
                      label={`Mã QR đơn ${orderId}`}
                    />
                    <div className="verification-otp-status">
                      <span className="verification-status-icon">
                        <Smartphone size={17} />
                      </span>
                      <span>
                        <strong>OTP đã gửi đến {verification.maskedPhone}</strong>
                        <small>Mã hết hạn sau {timeLabel(otpRemainingMs)}</small>
                      </span>
                      <span
                        className="verification-countdown"
                        role="timer"
                        aria-label={`OTP còn hạn ${timeLabel(otpRemainingMs)}`}
                      >
                        {timeLabel(otpRemainingMs)}
                      </span>
                    </div>
                    {error && (
                      <Banner tone="error">
                        {error}
                        {verification.status !== 'locked' &&
                          ` Còn ${verification.attemptsRemaining} lần thử.`}
                      </Banner>
                    )}
                    {notice && <Banner tone="success">{notice}</Banner>}
                    <form className="verification-otp-form" onSubmit={(e) => void submitOtp(e)}>
                      <label className="verification-label">Nhập OTP 6 số</label>
                      <div className="verification-otp-grid">
                        {digits.map((digit, index) => (
                          <input
                            key={index}
                            id={`otp-${index + 1}`}
                            aria-label={`Chữ số OTP thứ ${index + 1}`}
                            autoComplete={index === 0 ? 'one-time-code' : 'off'}
                            className={error ? 'has-error' : ''}
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={(event) => updateOtpDigit(index, event.target.value)}
                            onKeyDown={(event) => handleOtpKeyDown(event, index)}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="verification-submit"
                        disabled={busy || otp.length !== 6}
                      >
                        {busy ? 'Đang kiểm tra...' : 'Xác minh OTP'}
                      </button>
                    </form>
                    <div className="verification-resend-row">
                      <span>
                        {resendSeconds
                          ? `Gửi lại sau ${timeLabel(resendSeconds * 1000)}`
                          : 'Chưa nhận được mã?'}
                      </span>
                      <button
                        type="button"
                        disabled={busy || resendSeconds > 0}
                        onClick={() => void resendOtp()}
                      >
                        Gửi lại OTP
                      </button>
                    </div>
                    <div className="verification-demo-note">
                      <KeyRound size={15} />
                      <span>
                        Mã OTP hiện tại (SMS mô phỏng): <strong>{verification.demoOtp}</strong>
                      </span>
                    </div>
                  </Card>
                )}
                {!qrUnlocked && (
                  <div className="verification-privacy-note">
                    <ShieldCheck size={16} />
                    <span>Mã chỉ hiển thị sau bước xác nhận trên thiết bị.</span>
                  </div>
                )}
                <div className="verification-fallback">
                  <button
                    type="button"
                    aria-expanded={manualCodeOpen}
                    onClick={() => setManualCodeOpen((open) => !open)}
                  >
                    Không quét được QR? Nhập mã đơn <ArrowRight size={15} />
                  </button>
                  {manualCodeOpen && (
                    <form
                      className="verification-code-form"
                      onSubmit={(e) => void submitOrderCode(e)}
                    >
                      <label htmlFor="receiver-order-code">Mã đơn trên thông báo nhận hàng</label>
                      <div className="verification-code-control">
                        <input
                          id="receiver-order-code"
                          autoComplete="off"
                          value={orderCode}
                          onChange={(event) => setOrderCode(event.target.value)}
                          onKeyDown={(event) => {
                            if (
                              event.key === 'Enter' &&
                              (event.nativeEvent.isComposing || event.keyCode === 229)
                            )
                              event.preventDefault()
                          }}
                          placeholder={`Ví dụ: ${orderId}`}
                        />
                        <button type="submit" disabled={busy || !orderCode.trim()}>
                          {busy ? 'Đang kiểm tra' : 'Xác nhận mã đơn'}
                        </button>
                      </div>
                      {error && (
                        <span className="verification-inline-error" role="alert">
                          {error}
                        </span>
                      )}
                      {verification.orderCodeConfirmed && (
                        <small className="verification-code-success">
                          <Check size={14} />
                          Mã đơn đã khớp; OTP vẫn cần thiết để xác minh người nhận.
                        </small>
                      )}
                    </form>
                  )}
                  {notice && !qrUnlocked && <Banner tone="success">{notice}</Banner>}
                </div>
              </>
            )}
            {preferredMethod === 'id' && !locked && error && <Banner tone="error">{error}</Banner>}
            {preferredMethod === 'id' && !locked && notice && (
              <Banner tone="success">{notice}</Banner>
            )}
          </>
        )}

        {route === '/receive/pay' &&
          (isValidating && verification.status !== 'verified' ? (
            <Banner tone="info">Đang kiểm tra trạng thái xác minh...</Banner>
          ) : verification.status !== 'verified' ? (
            <>
              <Banner tone="warning">
                Chưa hoàn tất xác minh. Cần xác minh người nhận trước khi thanh toán.
              </Banner>
              <PrimaryButton href={urlFor('/receive/verify', preferredMethod)}>
                Quay lại xác minh
              </PrimaryButton>
            </>
          ) : (
            <>
              <Banner tone="success">
                Đã xác minh bằng {verification.verifiedMethod === 'id' ? 'CCCD gắn chip' : 'QR + OTP'}
                .{' '}
                {amountDue > 0
                  ? `Còn bước thanh toán để mở ngăn ${cellCode}.`
                  : `Đơn đã thanh toán trước · sẵn sàng mở ngăn ${cellCode}.`}
              </Banner>
              <Card className="verification-payment-card">
                <div className="eyebrow-top">CẦN THANH TOÁN</div>
                <div className="verification-payment-total">
                  {amountDue.toLocaleString('vi-VN')} đ
                </div>
                {amountDue > 0 ? (
                  paymentMethod === 'wallet' ? (
                    <>
                      <QR value={`smartlocker://pay/${orderId}?amount=${amountDue}`} />
                      <p className="small muted">Quét bằng ứng dụng ngân hàng · cổng mô phỏng</p>
                    </>
                  ) : (
                    <div className="verification-demo-note">
                      <CreditCard size={16} />
                      Thanh toán qua thẻ ngân hàng (cổng mô phỏng an toàn).
                    </div>
                  )
                ) : (
                  <p className="small muted">Người gửi đã thanh toán toàn bộ phí đơn hàng.</p>
                )}
              </Card>
              {amountDue > 0 && (
                <div className="verification-methods">
                  <Choice
                    title="Ví điện tử"
                    description="Thanh toán qua ví · mô phỏng"
                    icon={<WalletCards size={18} />}
                    selected={paymentMethod === 'wallet'}
                    onSelect={() => setPaymentMethod('wallet')}
                  />
                  <Choice
                    title="Thẻ ngân hàng"
                    description="Visa, Mastercard và thẻ nội địa"
                    icon={<CreditCard size={18} />}
                    selected={paymentMethod === 'card'}
                    onSelect={() => setPaymentMethod('card')}
                  />
                </div>
              )}
              {error && <Banner tone="error">{error}</Banner>}
              <Banner tone="warning">
                Hệ thống sẽ ghi nhận thanh toán, giải ngân Escrow (nếu có) và kích hoạt mở ngăn{' '}
                {cellCode}.
              </Banner>
              <PrimaryButton onClick={() => void completePaymentAndOpen()} disabled={paying}>
                {paying
                  ? 'Đang xử lý & mở ngăn...'
                  : amountDue > 0
                    ? `Xác nhận thanh toán ${amountDue.toLocaleString('vi-VN')} đ & mở ngăn`
                    : `Mở ngăn ${cellCode} ngay`}
              </PrimaryButton>
            </>
          ))}

        {route === '/receive/done' &&
          (isValidating && verification.status !== 'verified' ? (
            <Banner tone="info">Đang kiểm tra trạng thái xác minh...</Banner>
          ) : verification.status !== 'verified' ? (
            <>
              <Banner tone="warning">Chưa có xác minh hoàn tất cho đơn hàng này.</Banner>
              <PrimaryButton href={urlFor('/receive/verify', preferredMethod)}>
                Quay lại xác minh
              </PrimaryButton>
            </>
          ) : (
            <>
              <Banner tone="success">
                Hoàn tất: xác minh thành công, ngăn {cellCode} đã mở và ghi nhật ký bàn giao.
              </Banner>
              <div className="hero-center verification-done-hero">
                <div className="locker-letter">{cellCode}</div>
                <p className="muted small">NGĂN TỦ CỦA BẠN</p>
              </div>
              <Card className="verification-order-card">
                <div className="verification-summary-row">
                  <span>Mã đơn</span>
                  <strong>#{orderId}</strong>
                </div>
                <div className="verification-summary-row">
                  <span>Cách xác minh</span>
                  <strong>
                    {verification.verifiedMethod === 'id' || preferredMethod === 'id'
                      ? 'CCCD gắn chip'
                      : 'QR + OTP'}
                  </strong>
                </div>
                <div className="verification-summary-row">
                  <span>Ghi nhận ngăn</span>
                  <strong>
                    {cellCode} ·{' '}
                    {details?.openedAt
                      ? new Intl.DateTimeFormat('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        }).format(new Date(details.openedAt))
                      : 'Vừa mở'}
                  </strong>
                </div>
                <div className="verification-summary-row">
                  <span>Ảnh trước / sau</span>
                  <strong>Khớp {details?.evidenceMatchPct ?? 98}%</strong>
                </div>
                <div className="verification-summary-row">
                  <span>Cảm biến cửa ngăn {cellCode}</span>
                  <strong>{doorClosed ? 'Đã đóng · Khoang đã trống lại' : 'Đang mở chờ đóng cửa'}</strong>
                </div>
              </Card>
              {!doorClosed ? (
                <button
                  type="button"
                  className="verification-submit"
                  style={{ marginBottom: 10 }}
                  disabled={busy}
                  onClick={() => void confirmDoorClosedSensor()}
                >
                  {busy ? 'Đang đồng bộ cảm biến cửa…' : `Xác nhận đã lấy đồ & Đóng cửa ngăn ${cellCode}`}
                </button>
              ) : (
                <Banner tone="info">
                  Tín hiệu cảm biến cửa đã ghi nhận: Khoang {cellCode} đã chuyển về trạng thái TRỐNG cho khách tiếp theo.
                </Banner>
              )}
              <PrimaryButton href="/">Về màn hình đầu</PrimaryButton>
            </>
          ))}
      </div>
      <StateControls />
    </MainShell>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="verification-summary-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
