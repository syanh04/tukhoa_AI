'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Clock3,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  Home,
  LockKeyhole,
  LogOut,
  QrCode,
  ScanLine,
  ShieldCheck,
  TicketPercent,
  Truck,
} from 'lucide-react'
import { apiRequest, swrJsonFetcher } from '@/lib/api'
import {
  FlowFrame,
  OtpBoxes,
  PrimaryAction,
  SecondaryAction,
  TextField,
  type DemoState,
} from './new-model-ui'

export function AccountExperience({
  route,
  query = '',
  state = 'ready',
}: {
  route: string
  query?: string
  state?: DemoState
}) {
  if (route === '/login') return <LoginScreen state={state} />
  if (route === '/register') return <RegisterScreen state={state} />
  if (route === '/verify-phone') return <PhoneOtpScreen query={query} state={state} />
  if (route === '/member') return <MemberHome state={state} />
  if (route === '/device/confirm') return <DeviceConfirm query={query} state={state} />
  if (route === '/track') return <TrackOrder query={query} state={state} />
  return null
}

function LoginScreen({ state }: { state: DemoState }) {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handlePasswordLogin() {
    setError('')
    setSubmitting(true)
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { mode: 'password', identifier, password },
    })
    setSubmitting(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    router.push('/member')
  }

  async function handleBiometricLogin() {
    setError('')
    setSubmitting(true)
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { mode: 'biometric', identifier },
    })
    setSubmitting(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    router.push('/member')
  }

  return (
    <FlowFrame title="Đăng nhập thành viên" state={state}>
      <section className="new-panel new-login">
        <div className="new-heading">
          <span className="new-icon new-icon--sender">
            <LockKeyhole aria-hidden="true" />
          </span>
          <div>
            <p className="new-eyebrow">TÀI KHOẢN CỦA BẠN</p>
            <h2>Chào mừng trở lại</h2>
            <p>Quản lý đơn gửi và nhận trong một nơi.</p>
          </div>
        </div>
        <div className="new-form">
          <TextField
            label="SĐT hoặc Gmail"
            id="login-identifier"
            placeholder="0901 234 118 hoặc lan.nguyen@gmail.com"
            value={identifier}
            onChange={setIdentifier}
            invalid={Boolean(error)}
            autoComplete="username"
          />
          <TextField
            label="Mật khẩu"
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Nhập mật khẩu"
            value={password}
            onChange={setPassword}
            invalid={Boolean(error)}
            autoComplete="current-password"
            trailing={
              <button
                type="button"
                className="new-icon-button"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            }
          />
        </div>
        {error && (
          <p className="new-error" role="alert">
            {error}
          </p>
        )}
        <div className="new-inline-between">
          <span className="new-muted">Bảo mật bằng mã hoá</span>
          <Link href="/register">Tạo tài khoản mới?</Link>
        </div>
        <PrimaryAction onClick={() => void handlePasswordLogin()} disabled={submitting}>
          {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </PrimaryAction>
        <SecondaryAction onClick={() => void handleBiometricLogin()}>
          <Fingerprint aria-hidden="true" />
          Dùng vân tay hoặc khuôn mặt
        </SecondaryAction>
        <div className="new-divider">
          <span>HOẶC</span>
        </div>
        <SecondaryAction href="/register">Đăng ký nhanh</SecondaryAction>
        <p className="new-note">
          Tài khoản mẫu: <strong>0901 234 118</strong> · mật khẩu <strong>SmartLocker@2026</strong>.{' '}
          <Link href="/kiosk">Hoặc gửi nhanh tại tủ.</Link>
        </p>
      </section>
    </FlowFrame>
  )
}

function RegisterScreen({ state }: { state: DemoState }) {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const strength =
    password.length === 0 ? 0 : password.length < 8 ? 1 : /[A-Z0-9!@#$%]/.test(password) ? 3 : 2

  async function handleRegister() {
    setError('')
    setFieldErrors({})
    setSubmitting(true)
    const res = await apiRequest<{ challengeId: string; maskedPhone: string; simulatedOtp: string }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: { fullName, phone, email, password, accepted },
      }
    )
    setSubmitting(false)

    if (!res.ok) {
      setError(res.error)
      setFieldErrors(res.fieldErrors ?? {})
      return
    }

    router.push(`/verify-phone?challengeId=${encodeURIComponent(res.data.challengeId)}`)
  }

  return (
    <FlowFrame title="Đăng ký nhanh" backHref="/login" state={state}>
      <section className="new-panel">
        <div className="new-heading">
          <span className="new-icon new-icon--sender">
            <ShieldCheck aria-hidden="true" />
          </span>
          <div>
            <p className="new-eyebrow">THÀNH VIÊN SMARTLOCKER</p>
            <h2>Tạo tài khoản của bạn</h2>
            <p>Xác thực số điện thoại để bảo vệ đơn hàng.</p>
          </div>
        </div>
        <div className="new-form">
          <TextField
            label="Họ và tên"
            id="register-name"
            placeholder="Nguyễn Văn An"
            value={fullName}
            onChange={setFullName}
            autoComplete="name"
            hint={fieldErrors.fullName || (state === 'error' ? 'Vui lòng nhập họ tên của bạn.' : undefined)}
            invalid={Boolean(fieldErrors.fullName) || state === 'error'}
          />
          <TextField
            label="Số điện thoại"
            id="register-phone"
            placeholder="09xx xxx xxx"
            value={phone}
            onChange={setPhone}
            inputMode="tel"
            autoComplete="tel"
            hint={fieldErrors.phone || (state === 'error' ? 'Số điện thoại chưa đúng định dạng.' : undefined)}
            invalid={Boolean(fieldErrors.phone) || state === 'error'}
          />
          <TextField
            label="Gmail"
            id="register-email"
            type="email"
            placeholder="ten@gmail.com"
            value={email}
            onChange={setEmail}
            inputMode="email"
            autoComplete="email"
            hint={fieldErrors.email || (state === 'error' ? 'Vui lòng nhập địa chỉ Gmail hợp lệ.' : undefined)}
            invalid={Boolean(fieldErrors.email) || state === 'error'}
          />
          <TextField
            label="Mật khẩu"
            id="register-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Ít nhất 8 ký tự"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            hint={
              fieldErrors.password ||
              (state === 'error' && password.length < 8 ? 'Mật khẩu cần ít nhất 8 ký tự.' : undefined)
            }
            invalid={Boolean(fieldErrors.password) || (state === 'error' && password.length < 8)}
            trailing={
              <button
                type="button"
                className="new-icon-button"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            }
          />
          <div
            className="new-strength"
            aria-label={`Độ mạnh mật khẩu: ${['chưa nhập', 'yếu', 'trung bình', 'mạnh'][strength]}`}
          >
            <span className={`is-${strength}`} />
            <span className={`is-${strength}`} />
            <span className={`is-${strength}`} />
            <small>{['Nhập mật khẩu', 'Yếu', 'Trung bình', 'Mạnh'][strength]}</small>
          </div>
        </div>
        <label className="new-check">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          <span>
            Tôi đồng ý với <Link href="/screens">Điều khoản sử dụng</Link> và{' '}
            <Link href="/settings/security">Chính sách bảo mật</Link>.
          </span>
        </label>
        {(fieldErrors.accepted || (state === 'error' && !accepted)) && (
          <p className="new-error" role="alert">
            {fieldErrors.accepted || 'Vui lòng đồng ý với điều khoản để tiếp tục.'}
          </p>
        )}
        {error && !fieldErrors.accepted && (
          <p className="new-error" role="alert">
            {error}
          </p>
        )}
        <PrimaryAction onClick={() => void handleRegister()} disabled={submitting}>
          {submitting ? 'Đang gửi mã OTP…' : 'Tiếp tục'}
        </PrimaryAction>
        <p className="new-note">Mã xác thực sẽ được gửi qua SMS để xác minh số điện thoại.</p>
      </section>
    </FlowFrame>
  )
}

type OtpChallengeInfo = {
  challengeId: string
  maskedPhone: string
  expiresAt: number
  resendAvailableAt: number
  lockedUntil?: number
  attemptsRemaining: number
  simulatedOtp?: string
}

function PhoneOtpScreen({ query, state }: { query: string; state: DemoState }) {
  const router = useRouter()
  const initialChallengeId = new URLSearchParams(query).get('challengeId') ?? ''

  const [otp, setOtp] = useState('')
  const [challenge, setChallenge] = useState<OtpChallengeInfo | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [locked, setLocked] = useState(state === 'locked')

  useEffect(() => {
    let active = true
    const url = initialChallengeId
      ? `/api/auth/verify-phone?challengeId=${encodeURIComponent(initialChallengeId)}`
      : '/api/auth/verify-phone'
    apiRequest<OtpChallengeInfo>(url).then((res) => {
      if (active && res.ok) {
        setChallenge(res.data)
        setNow(Date.now())
      }
    })
    return () => {
      active = false
    }
  }, [initialChallengeId])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const remaining = challenge
    ? Math.max(0, Math.ceil((challenge.resendAvailableAt - now) / 1000))
    : 0

  async function handleVerify() {
    if (!challenge) return
    setBusy(true)
    setError('')
    setNotice('')
    const res = await apiRequest<{ ok: boolean; locked?: boolean; lockedUntil?: number }>(
      '/api/auth/verify-phone',
      {
        method: 'POST',
        body: { action: 'verify', challengeId: challenge.challengeId, code: otp },
      }
    )
    setBusy(false)

    if (!res.ok) {
      setError(res.error)
      if (res.status === 423) setLocked(true)
      return
    }
    router.push('/member')
  }

  async function handleResend() {
    if (!challenge) return
    setBusy(true)
    setError('')
    const res = await apiRequest<OtpChallengeInfo>('/api/auth/verify-phone', {
      method: 'POST',
      body: { action: 'resend', challengeId: challenge.challengeId },
    })
    setBusy(false)

    if (!res.ok) {
      setError(res.error)
      return
    }
    setChallenge(res.data)
    setNow(Date.now())
    setNotice(`Đã gửi lại mã OTP mới (${res.data.simulatedOtp}).`)
  }

  return (
    <FlowFrame title="Xác thực số điện thoại" backHref="/register" state={state}>
      <section className="new-panel new-otp-panel">
        <span className="new-icon new-icon--sender">
          <ShieldCheck aria-hidden="true" />
        </span>
        <p className="new-eyebrow">BẢO VỆ TÀI KHOẢN</p>
        <h2>Nhập mã xác thực</h2>
        <p className="new-muted">
          Mã 6 chữ số đã gửi đến <strong>{challenge?.maskedPhone ?? '0901 ••• 118'}</strong>
        </p>
        <OtpBoxes value={otp} onChange={setOtp} />
        {(error || state === 'error') && !locked && (
          <p className="new-error" role="alert">
            {error || 'Mã không chính xác. Bạn còn 2 lần thử.'}
          </p>
        )}
        {locked && (
          <p className="new-error" role="alert">
            Tài khoản tạm khoá 15 phút do nhập sai mã quá nhiều lần.
          </p>
        )}
        {notice && (
          <p className="new-note" role="status">
            {notice}
          </p>
        )}
        {challenge?.simulatedOtp && (
          <p className="new-note">
            SMS mô phỏng · Mã OTP hiện tại: <strong>{challenge.simulatedOtp}</strong>
          </p>
        )}
        <button
          className="new-resend-button"
          type="button"
          onClick={() => void handleResend()}
          disabled={remaining > 0 || busy || locked}
        >
          {remaining > 0 ? (
            <>
              Gửi lại mã sau <strong>00:{String(remaining).padStart(2, '0')}</strong>
            </>
          ) : (
            'Gửi lại mã xác thực'
          )}
        </button>
        <PrimaryAction
          onClick={() => void handleVerify()}
          disabled={busy || locked || otp.length !== 6}
        >
          {busy ? 'Đang kiểm tra…' : 'Xác nhận số điện thoại'}
        </PrimaryAction>
        <SecondaryAction href="/register">Đổi số điện thoại</SecondaryAction>
      </section>
    </FlowFrame>
  )
}

type MemberOverviewResponse = {
  authenticated: boolean
  member: {
    fullName: string
    firstName: string
    phone: string
    email: string | null
    tierLabel: string
  }
  pendingReceiveCount: number
  latestReceiveOrderId: string
  orders: Array<{
    id: string
    item: string
    destination: string
    status: string
    rawStatus: string
    direction: 'send' | 'receive'
  }>
}

function MemberHome({ state }: { state: DemoState }) {
  const router = useRouter()
  const { data, isLoading, mutate } = useSWR<MemberOverviewResponse>(
    '/api/member/overview',
    swrJsonFetcher,
    { revalidateOnFocus: true }
  )

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' })
    await mutate()
    router.push('/login')
  }

  const memberName = data?.member.firstName ?? 'Lan'
  const tierLabel = data?.member.tierLabel ?? 'Thành viên Bạc'
  const orders = data?.orders ?? []
  const pendingCount = data?.pendingReceiveCount ?? 0
  const receiveHref = data?.latestReceiveOrderId
    ? `/receive?orderId=${encodeURIComponent(data.latestReceiveOrderId)}`
    : '/receive'

  return (
    <FlowFrame title="Trang chủ thành viên" state={state}>
      <section className="member-greeting">
        <div>
          <p className="new-eyebrow">{tierLabel.toUpperCase()}</p>
          <h2>Xin chào, {memberName}</h2>
          <p>Hôm nay bạn muốn gửi hay nhận hàng?</p>
        </div>
        <span className="member-avatar" aria-label={`Ảnh đại diện ${data?.member.fullName ?? 'Thành viên'}`}>
          {memberName.charAt(0).toUpperCase()}
        </span>
      </section>
      <div className="member-actions">
        <Link href="/send/1" className="member-action member-action--sender">
          <ArrowUpFromLine aria-hidden="true" />
          <strong>Gửi đồ</strong>
          <small>Tại tủ · Tận nhà · Quốc tế</small>
        </Link>
        <Link href={receiveHref} className="member-action member-action--receiver">
          <ArrowDownToLine aria-hidden="true" />
          <strong>Nhận đồ</strong>
          <small>Tại tủ hoặc Giao tận nhà</small>
          {pendingCount > 0 && <span className="member-count">{pendingCount}</span>}
        </Link>
      </div>
      <div className="member-tools" style={{ marginTop: 12, marginBottom: 6 }}>
        <Link href="/send/1?mode=home">
          <Truck aria-hidden="true" />
          <span>
            <strong>Shipper lấy tận nhà</strong>
            <small>Lấy tại cửa · từ 22.000 đ</small>
          </span>
        </Link>
        <Link href={`${receiveHref}${receiveHref.includes('?') ? '&' : '?'}mode=home`}>
          <Home aria-hidden="true" />
          <span>
            <strong>Nhận hàng tận nhà</strong>
            <small>Giao từ tủ về tận cửa</small>
          </span>
        </Link>
        <Link href="/send/1?mode=international">
          <Globe aria-hidden="true" />
          <span>
            <strong>Gửi hàng Quốc tế</strong>
            <small>Bỏ tủ 24/7 · AI khai CN23 đi 6 nước</small>
          </span>
        </Link>
      </div>
      <div className="new-section-title">
        <h3>Đơn của tôi</h3>
        <Link href="/track">Xem tất cả</Link>
      </div>
      {state === 'empty' || (!isLoading && orders.length === 0) ? (
        <div className="new-empty">Bạn chưa có đơn hàng nào.</div>
      ) : (
        <div className="member-order-list">
          {orders.map((order) => {
            const isDone = order.rawStatus === 'COMPLETED'
            return (
              <Link key={order.id} href={`/orders/${order.id}`} className="member-order">
                <span className={`order-type-icon ${isDone ? 'order-type-icon--vip' : ''}`}>
                  {order.direction === 'send' ? (
                    <ArrowUpFromLine aria-hidden="true" />
                  ) : (
                    <ArrowDownToLine aria-hidden="true" />
                  )}
                </span>
                <span className="member-order__text">
                  <strong>#{order.id}</strong>
                  <small>
                    {order.item} · {order.destination}
                  </small>
                </span>
                <span className={`order-status ${isDone ? 'order-status--done' : ''}`}>
                  {order.status}
                </span>
              </Link>
            )
          })}
        </div>
      )}
      <div className="member-tools">
        <Link href="/kiosk/member">
          <QrCode aria-hidden="true" />
          <span>
            <strong>Quét QR đăng nhập tủ</strong>
            <small>Đăng nhập thành viên nhanh</small>
          </span>
        </Link>
        <Link href="/account/membership">
          <TicketPercent aria-hidden="true" />
          <span>
            <strong>Thành viên và voucher</strong>
            <small>Điểm thưởng và ưu đãi của bạn</small>
          </span>
        </Link>
      </div>
      {data?.authenticated && (
        <SecondaryAction onClick={() => void handleLogout()}>
          <LogOut aria-hidden="true" />
          Đăng xuất ({data.member.fullName})
        </SecondaryAction>
      )}
    </FlowFrame>
  )
}

type PairingResponse = {
  session: {
    sessionCode: string
    matchNumber: string
    lockerName: string
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED'
    pairedMemberName?: string | null
  }
}

function DeviceConfirm({ query, state }: { query: string; state: DemoState }) {
  const router = useRouter()
  const code = new URLSearchParams(query).get('code') ?? ''
  const endpoint = code ? `/api/pairing?code=${encodeURIComponent(code)}` : '/api/pairing'
  const { data, mutate } = useSWR<PairingResponse>(endpoint, swrJsonFetcher)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  const session = data?.session

  async function respond(decision: 'approve' | 'reject') {
    setBusy(true)
    const res = await apiRequest('/api/pairing/respond', {
      method: 'POST',
      body: { sessionCode: session?.sessionCode, decision },
    })
    setBusy(false)
    if (res.ok) {
      await mutate()
      setFeedback(
        decision === 'approve'
          ? `Đã xác nhận đăng nhập vào tủ ${session?.lockerName ?? 'Sunrise A12'}.`
          : 'Đã từ chối yêu cầu đăng nhập tủ.'
      )
      window.setTimeout(() => router.push('/member'), 1200)
    }
  }

  return (
    <FlowFrame title="Xác nhận đăng nhập tủ" accent="vip" state={state}>
      <section className="new-panel new-confirm-panel">
        <div className="device-locker">
          <span className="new-icon new-icon--vip">
            <ScanLine aria-hidden="true" />
          </span>
          <span>
            <small>YÊU CẦU ĐĂNG NHẬP · PHIÊN {session?.sessionCode ?? '7K2F'}</small>
            <strong>Đăng nhập vào tủ {session?.lockerName ?? 'Sunrise A12'}?</strong>
          </span>
        </div>
        <p className="new-muted">Chỉ tiếp tục nếu bạn đang đứng trước tủ này.</p>
        <div className="match-number">
          <small>SỐ KHỚP</small>
          <strong>{session?.matchNumber ?? '47'}</strong>
        </div>
        <p className="match-instruction">Chỉ xác nhận nếu số này giống trên màn hình tủ</p>
        {feedback && (
          <p className="new-note" role="status">
            <Check aria-hidden="true" /> {feedback}
          </p>
        )}
        <PrimaryAction onClick={() => void respond('approve')} disabled={busy}>
          {busy ? 'Đang xác nhận…' : 'Xác nhận bằng vân tay'}
        </PrimaryAction>
        <SecondaryAction onClick={() => void respond('reject')}>Từ chối</SecondaryAction>
        <p className="new-note">
          <LockKeyhole aria-hidden="true" /> Không chia sẻ mã xác nhận với người khác.
        </p>
      </section>
    </FlowFrame>
  )
}

type TrackBasicResult = {
  orderId: string
  serviceMode?: string
  airWaybill?: string | null
  status: string
  estimatedDelivery: string
  maskedReceiverPhone: string
  hintLast4: string
}

type TrackUnlockedOrder = {
  code: string
  status: string
  itemName: string
  declaredValue: number
  senderName: string
  receiverName: string
  originLocker: string
  destLocker: string
  cellCode: string
  estimatedDelivery: string
  events: Array<{ id: string; title: string; detail: string; state: string; time: string | null }>
}

function TrackOrder({ query, state }: { query: string; state: DemoState }) {
  const initialCode = new URLSearchParams(query).get('order') || 'TL-2058'
  const [code, setCode] = useState(initialCode)
  const [showDetails, setShowDetails] = useState(false)
  const [credential, setCredential] = useState('')
  const [searching, setSearching] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState('')
  const [verifyError, setVerifyError] = useState('')
  const [result, setResult] = useState<TrackBasicResult | null>(null)
  const [unlocked, setUnlocked] = useState<TrackUnlockedOrder | null>(null)

  async function lookupOrder(orderCode: string) {
    if (!orderCode.trim()) return
    setSearching(true)
    setError('')
    setUnlocked(null)
    setVerifyError('')
    const res = await apiRequest<TrackBasicResult>(
      `/api/track?code=${encodeURIComponent(orderCode.trim())}`
    )
    setSearching(false)
    if (!res.ok) {
      setResult(null)
      setError(res.error)
      return
    }
    setResult(res.data)
  }

  useEffect(() => {
    if (state !== 'empty' && initialCode) {
      void lookupOrder(initialCode)
    }
  }, [initialCode, state])

  async function verifyDetails() {
    if (!result) return
    setVerifying(true)
    setVerifyError('')
    const res = await apiRequest<{ ok: boolean; order: TrackUnlockedOrder }>('/api/track', {
      method: 'POST',
      body: { code: result.orderId, credential },
    })
    setVerifying(false)
    if (!res.ok) {
      setVerifyError(res.error)
      return
    }
    setUnlocked(res.data.order)
  }

  return (
    <FlowFrame title="Theo dõi đơn hàng" state={state}>
      <section className="new-panel">
        <div className="new-heading">
          <span className="new-icon new-icon--receiver">
            <Clock3 aria-hidden="true" />
          </span>
          <div>
            <p className="new-eyebrow">TRA CỨU KHÔNG CẦN TÀI KHOẢN</p>
            <h2>Đơn hàng của bạn</h2>
            <p>Nhập mã vận đơn trên biên nhận hoặc tin nhắn.</p>
          </div>
        </div>
        <div className="track-search">
          <TextField
            id="track-code"
            label="Mã vận đơn"
            placeholder="Ví dụ: TL-2058"
            value={code}
            onChange={setCode}
            autoComplete="off"
          />
          <PrimaryAction onClick={() => void lookupOrder(code)} disabled={searching}>
            {searching ? 'Đang tìm…' : 'Tra cứu'}
          </PrimaryAction>
        </div>
        {(error || state === 'error') && (
          <p className="new-error" role="alert">
            {error || 'Mã không đúng, vui lòng thử lại.'}
          </p>
        )}
        {state !== 'empty' && result && (
          <div className="track-result">
            <div className="track-result__top">
              <div>
                <small>
                  TRẠNG THÁI ĐƠN #{result.orderId}
                  {result.airWaybill ? ` · ${result.airWaybill}` : ''}
                </small>
                <strong>{result.status}</strong>
              </div>
              <span className="track-status-dot" />
            </div>
            <div className="track-result__estimate">
              <span>Thời gian dự kiến</span>
              <strong>{result.estimatedDelivery}</strong>
            </div>

            {!unlocked ? (
              <>
                <div className="track-locked">
                  <LockKeyhole aria-hidden="true" />
                  <div>
                    <strong>Chi tiết hành trình đang được bảo vệ</strong>
                    <small>
                      Xác minh OTP qua SMS hoặc nhập 4 số cuối SĐT đã đăng ký (gợi ý thử:{' '}
                      <strong>{result.hintLast4}</strong>).
                    </small>
                  </div>
                </div>
                <button
                  className="new-action new-action--secondary"
                  type="button"
                  onClick={() => setShowDetails(!showDetails)}
                  aria-expanded={showDetails}
                >
                  Xác minh để xem chi tiết
                </button>
                {showDetails && (
                  <div className="new-form">
                    <TextField
                      id="track-otp"
                      label="Mã OTP hoặc 4 số cuối SĐT"
                      inputMode="numeric"
                      placeholder={`Ví dụ: ${result.hintLast4}`}
                      value={credential}
                      onChange={setCredential}
                      invalid={Boolean(verifyError)}
                      hint={verifyError || undefined}
                    />
                    <PrimaryAction onClick={() => void verifyDetails()} disabled={verifying}>
                      {verifying ? 'Đang xác minh…' : 'Mở khóa chi tiết hành trình'}
                    </PrimaryAction>
                  </div>
                )}
              </>
            ) : (
              <div className="new-form">
                <p className="new-note">
                  <strong>{unlocked.itemName}</strong> · Giá trị{' '}
                  {unlocked.declaredValue.toLocaleString('vi-VN')} đ · Tủ {unlocked.destLocker} (ngăn{' '}
                  {unlocked.cellCode})
                </p>
                <div className="member-order-list">
                  {unlocked.events.map((ev) => (
                    <div key={ev.id} className="member-order">
                      <span className="member-order__text">
                        <strong>{ev.title}</strong>
                        <small>{ev.detail}</small>
                      </span>
                      <span
                        className={`order-status ${ev.state === 'completed' ? 'order-status--done' : ''}`}
                      >
                        {ev.time
                          ? new Intl.DateTimeFormat('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            }).format(new Date(ev.time))
                          : ev.state === 'in_progress'
                            ? 'Đang xử lý'
                            : 'Chờ'}
                      </span>
                    </div>
                  ))}
                </div>
                <SecondaryAction href={`/orders/${unlocked.code}`}>
                  Xem bản đồ trực tiếp đơn #{unlocked.code}
                </SecondaryAction>
              </div>
            )}
          </div>
        )}
        {state === 'empty' && (
          <div className="new-empty">Nhập mã vận đơn để xem trạng thái đơn hàng.</div>
        )}
        <p className="new-note">Bạn không cần cài ứng dụng hoặc tạo tài khoản để tra cứu.</p>
      </section>
    </FlowFrame>
  )
}
