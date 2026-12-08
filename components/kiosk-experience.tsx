'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronRight,
  Fingerprint,
  Keyboard,
  Phone,
  QrCode,
  ScanLine,
  Volume2,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { apiRequest, swrJsonFetcher } from '@/lib/api'
import {
  FlowFrame,
  OtpBoxes,
  PrimaryAction,
  TextField,
  useCountdown,
  type DemoState,
} from './new-model-ui'
import { demoOrder, newModelDemo } from '@/lib/mock'

export function KioskExperience({
  route,
  query = '',
  state = 'ready',
}: {
  route: string
  query?: string
  state?: DemoState
}) {
  if (route === '/kiosk') return <KioskHome state={state} />
  if (route === '/kiosk/send') return <KioskSendDetails state={state} />
  if (route === '/kiosk/verify') return <KioskVerify query={query} state={state} />
  if (route === '/kiosk/items') return <KioskItems query={query} state={state} />
  if (route === '/kiosk/success') return <KioskSuccess query={query} state={state} />
  if (route === '/kiosk/member') return <KioskMember state={state} />
  if (route === '/kiosk/receive') return <KioskReceive query={query} state={state} />
  return null
}

function KioskHome({ state }: { state: DemoState }) {
  const [largeType, setLargeType] = useState(false)
  const [childrenMode, setChildrenMode] = useState(false)
  const [voiceActive, setVoiceActive] = useState(false)

  useEffect(() => {
    apiRequest<{ largeType: boolean; childrenMode: boolean }>('/api/preferences').then((res) => {
      if (res.ok) {
        setLargeType(res.data.largeType)
        setChildrenMode(res.data.childrenMode)
      }
    })
  }, [])

  function updatePref(next: { largeType?: boolean; childrenMode?: boolean }) {
    if (typeof next.largeType === 'boolean') setLargeType(next.largeType)
    if (typeof next.childrenMode === 'boolean') setChildrenMode(next.childrenMode)
    void apiRequest('/api/preferences', { method: 'PUT', body: next })
  }

  function speakGuide() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(
      'Xin chào quý khách đến với tủ thông minh Sunrise A12. Vui lòng chọn Gửi hàng hoặc Nhận hàng trên màn hình.'
    )
    utter.lang = 'vi-VN'
    utter.onstart = () => setVoiceActive(true)
    utter.onend = () => setVoiceActive(false)
    window.speechSynthesis.speak(utter)
  }

  return (
    <FlowFrame
      mode="kiosk"
      accent="kiosk"
      title="Bắt đầu"
      state={state}
      largeType={largeType}
      childrenMode={childrenMode}
    >
      <section className="kiosk-welcome">
        <p className="new-eyebrow">XIN CHÀO · {newModelDemo.kiosk.name}</p>
        <h2>Bạn muốn làm gì?</h2>
        <p>Chọn một dịch vụ để tiếp tục.</p>
      </section>
      <div className="kiosk-main-actions">
        <Link href="/kiosk/send" className="kiosk-main-action">
          <ArrowUpFromLine aria-hidden="true" />
          <strong>Gửi hàng</strong>
          <span>Gửi hàng nhanh, không cần tài khoản</span>
        </Link>
        <Link href="/kiosk/receive" className="kiosk-main-action kiosk-main-action--light">
          <ArrowDownToLine aria-hidden="true" />
          <strong>Nhận hàng</strong>
          <span>Quét mã, nhập OTP hoặc chạm CCCD</span>
        </Link>
      </div>
      <div className="kiosk-sub-actions">
        <Link href="/kiosk/member">
          <QrCode aria-hidden="true" />
          <span>Thành viên đăng nhập nhanh</span>
          <ChevronRight aria-hidden="true" />
        </Link>
        <Link href="/track">
          <ScanLine aria-hidden="true" />
          <span>Theo dõi đơn hàng</span>
          <ChevronRight aria-hidden="true" />
        </Link>
      </div>
      <div className="kiosk-settings">
        <label>
          <input
            type="checkbox"
            checked={largeType}
            onChange={(event) => updatePref({ largeType: event.target.checked })}
          />
          <span>Chữ lớn</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={childrenMode}
            onChange={(event) => updatePref({ childrenMode: event.target.checked })}
          />
          <span>Chế độ trẻ em</span>
        </label>
        <button
          type="button"
          aria-label="Bật hướng dẫn bằng giọng nói"
          aria-pressed={voiceActive}
          onClick={speakGuide}
        >
          <Volume2 aria-hidden="true" />
        </button>
      </div>
    </FlowFrame>
  )
}

function KioskSendDetails({ state }: { state: DemoState }) {
  const router = useRouter()
  const [fields, setFields] = useState<{ id: string; label: string; value: string; hint: string }[]>(
    newModelDemo.sendFields.map((field) => ({ ...field }))
  )
  const [active, setActive] = useState<string>(newModelDemo.sendFields[0].id)
  const [mode, setMode] = useState<'text' | 'number'>('text')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const update = (character: string) =>
    setFields((items) =>
      items.map((item) =>
        item.id === active
          ? {
              ...item,
              value:
                character === '⌫'
                  ? item.value.slice(0, -1)
                  : character === 'Khoảng trắng'
                    ? `${item.value} `
                    : `${item.value}${character}`,
            }
          : item
      )
    )

  const setDirectValue = (id: string, value: string) =>
    setFields((items) => items.map((item) => (item.id === id ? { ...item, value } : item)))

  const applyTone = (tone: string) =>
    setFields((items) =>
      items.map((item) => {
        if (item.id !== active || !item.value) return item
        const toneMarks: Record<string, string> = {
          Sắc: '\u0301',
          Huyền: '\u0300',
          Hỏi: '\u0309',
          Ngã: '\u0303',
          Nặng: '\u0323',
        }
        const chars = Array.from(item.value)
        const last = chars.pop() ?? ''
        return {
          ...item,
          value: `${chars.join('')}${last.normalize('NFD').replace(/[\u0300-\u036f]/g, '')}${toneMarks[tone]}`.normalize(
            'NFC'
          ),
        }
      })
    )

  async function handleStartKioskSend() {
    setBusy(true)
    setError('')
    const map = Object.fromEntries(fields.map((f) => [f.id, f.value]))
    const res = await apiRequest<{ draftId: string; challengeId: string }>('/api/kiosk/send/start', {
      method: 'POST',
      body: {
        lockerId: 'sunrise',
        declaredValue: map['parcel-value'],
        senderName: map['sender-name'],
        senderPhone: map['sender-phone'],
        receiverName: map['receiver-name'],
        receiverPhone: map['receiver-phone'],
      },
    })
    setBusy(false)

    if (!res.ok) {
      const firstFieldErr = res.fieldErrors ? Object.values(res.fieldErrors)[0] : ''
      setError(firstFieldErr || res.error)
      return
    }

    router.push(
      `/kiosk/verify?draftId=${encodeURIComponent(res.data.draftId)}&challengeId=${encodeURIComponent(res.data.challengeId)}`
    )
  }

  const rows = mode === 'number' ? ['1234567890', '0987654321', '⌫'] : ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

  return (
    <FlowFrame mode="kiosk" accent="kiosk" title="Thông tin gửi hàng" backHref="/kiosk" state={state}>
      <div className="kiosk-progress">
        <span className="is-active">
          1 <small>Thông tin</small>
        </span>
        <i />
        <span>
          2 <small>Xác minh</small>
        </span>
        <i />
        <span>
          3 <small>Hàng hoá</small>
        </span>
      </div>
      <div className="kiosk-send-layout">
        <section className="kiosk-form-panel" aria-label="Thông tin kiện hàng">
          {fields.map((field) => (
            <label
              className={`kiosk-entry ${active === field.id ? 'is-focused' : ''}`}
              key={field.id}
              htmlFor={field.id}
              onClick={() => setActive(field.id)}
            >
              <span>{field.label}</span>
              <input
                id={field.id}
                aria-label={field.label}
                value={field.value}
                onFocus={() => setActive(field.id)}
                onChange={(e) => setDirectValue(field.id, e.target.value)}
              />
              <small>{field.hint}</small>
            </label>
          ))}
        </section>
        <section className="virtual-keyboard" aria-label="Bàn phím ảo">
          <div className="keyboard-heading">
            <span>
              <Keyboard aria-hidden="true" /> Bàn phím cảm ứng
            </span>
            <div>
              <button type="button" aria-pressed={mode === 'text'} onClick={() => setMode('text')}>
                Chữ
              </button>
              <button
                type="button"
                aria-pressed={mode === 'number'}
                onClick={() => setMode('number')}
              >
                Số
              </button>
            </div>
          </div>
          <div className="keyboard-rows">
            {rows.map((row, index) => (
              <div className="keyboard-row" key={`${mode}-${index}`}>
                {Array.from(row).map((key, keyIndex) => (
                  <button type="button" key={`${key}-${keyIndex}`} onClick={() => update(key)}>
                    {key}
                  </button>
                ))}
              </div>
            ))}
            {mode === 'text' && (
              <>
                <div className="keyboard-row keyboard-row--marks">
                  {'ăâêôơưđ'.split('').map((character) => (
                    <button key={character} type="button" onClick={() => update(character)}>
                      {character}
                    </button>
                  ))}
                </div>
                <div className="keyboard-row keyboard-row--tones">
                  {['Sắc', 'Huyền', 'Hỏi', 'Ngã', 'Nặng'].map((tone) => (
                    <button key={tone} type="button" onClick={() => applyTone(tone)}>
                      {tone}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="keyboard-row">
              <button
                className="keyboard-space"
                type="button"
                onClick={() => update('Khoảng trắng')}
              >
                Khoảng trắng
              </button>
              <button type="button" onClick={() => update('⌫')} aria-label="Xoá ký tự">
                ⌫
              </button>
            </div>
          </div>
          <p className="keyboard-note">
            Đang nhập: <strong>{fields.find((field) => field.id === active)?.label}</strong>
          </p>
        </section>
      </div>
      {error && (
        <p className="new-error" role="alert">
          {error}
        </p>
      )}
      <PrimaryAction onClick={() => void handleStartKioskSend()} disabled={busy}>
        {busy ? 'Đang gửi mã OTP…' : 'Tiếp tục · xác minh SĐT'}
      </PrimaryAction>
    </FlowFrame>
  )
}

function KioskVerify({ query, state }: { query: string; state: DemoState }) {
  const router = useRouter()
  const params = new URLSearchParams(query)
  const queryDraftId = params.get('draftId') ?? ''
  const queryChallengeId = params.get('challengeId') ?? ''

  const [draftId, setDraftId] = useState(queryDraftId)
  const [challengeId, setChallengeId] = useState(queryChallengeId)
  const [maskedPhone, setMaskedPhone] = useState('0901 ••• 118')
  const [simulatedOtp, setSimulatedOtp] = useState('')
  const [resendAvailableAt, setResendAvailableAt] = useState(() => Date.now() + 30_000)
  const [now, setNow] = useState(() => Date.now())
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    if (queryDraftId) {
      apiRequest<{
        draft: { id: string; senderPhoneMasked: string }
        challenge: { challengeId: string; resendAvailableAt: number; simulatedOtp: string } | null
      }>(`/api/kiosk/send/${encodeURIComponent(queryDraftId)}`).then((res) => {
        if (active && res.ok) {
          setDraftId(res.data.draft.id)
          setMaskedPhone(res.data.draft.senderPhoneMasked)
          if (res.data.challenge) {
            setChallengeId(res.data.challenge.challengeId)
            setResendAvailableAt(res.data.challenge.resendAvailableAt)
            setSimulatedOtp(res.data.challenge.simulatedOtp)
          }
        }
      })
    } else {
      apiRequest<{
        draftId: string
        challengeId: string
        maskedPhone: string
        resendAvailableAt: number
        simulatedOtp: string
      }>('/api/kiosk/send/verify', {
        method: 'POST',
        body: { action: 'init-demo' },
      }).then((res) => {
        if (active && res.ok) {
          setDraftId(res.data.draftId)
          setChallengeId(res.data.challengeId)
          setMaskedPhone(res.data.maskedPhone)
          setResendAvailableAt(res.data.resendAvailableAt)
          setSimulatedOtp(res.data.simulatedOtp)
        }
      })
    }
    return () => {
      active = false
    }
  }, [queryDraftId])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const remaining = Math.max(0, Math.ceil((resendAvailableAt - now) / 1000))

  async function handleVerify() {
    setBusy(true)
    setError('')
    setNotice('')
    const res = await apiRequest<{ ok: boolean; draftId: string }>('/api/kiosk/send/verify', {
      method: 'POST',
      body: { action: 'verify', draftId, challengeId, code: otp },
    })
    setBusy(false)

    if (!res.ok) {
      setError(res.error)
      return
    }
    router.push(`/kiosk/items?draftId=${encodeURIComponent(draftId)}`)
  }

  async function handleResend() {
    setBusy(true)
    setError('')
    const res = await apiRequest<{ resendAvailableAt: number; simulatedOtp: string }>(
      '/api/kiosk/send/verify',
      {
        method: 'POST',
        body: { action: 'resend', draftId, challengeId },
      }
    )
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setResendAvailableAt(res.data.resendAvailableAt)
    setSimulatedOtp(res.data.simulatedOtp)
    setNow(Date.now())
    setNotice(`Đã gửi lại OTP mới (${res.data.simulatedOtp}).`)
  }

  return (
    <FlowFrame mode="kiosk" accent="kiosk" title="Xác minh SĐT" backHref="/kiosk/send" state={state}>
      <section className="kiosk-center-panel">
        <span className="new-icon new-icon--kiosk">
          <Phone aria-hidden="true" />
        </span>
        <p className="new-eyebrow">MÃ ĐÃ GỬI QUA SMS</p>
        <h2>Nhập mã 6 chữ số</h2>
        <p className="new-muted">
          Gửi đến <strong>{maskedPhone}</strong>
        </p>
        <OtpBoxes value={otp} onChange={setOtp} size="large" />
        {error && (
          <p className="new-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="new-note" role="status">
            {notice}
          </p>
        )}
        {simulatedOtp && (
          <p className="new-note">
            SMS mô phỏng tại tủ · Mã OTP: <strong>{simulatedOtp}</strong>
          </p>
        )}
        <button
          className="kiosk-resend kiosk-resend-button"
          type="button"
          onClick={() => void handleResend()}
          disabled={remaining > 0 || busy}
        >
          {remaining > 0 ? (
            <>
              Gửi lại sau <strong>00:{String(remaining).padStart(2, '0')}</strong>
            </>
          ) : (
            'Gửi lại mã xác thực'
          )}
        </button>
        <PrimaryAction onClick={() => void handleVerify()} disabled={busy || otp.length !== 6}>
          {busy ? 'Đang kiểm tra…' : 'Xác nhận số điện thoại'}
        </PrimaryAction>
      </section>
      <NumericKeyboard
        onKey={(key) =>
          setOtp((value) => (key === '⌫' ? value.slice(0, -1) : `${value}${key}`.slice(0, 6)))
        }
      />
    </FlowFrame>
  )
}

function NumericKeyboard({ onKey }: { onKey: (key: string) => void }) {
  return (
    <div className="kiosk-number-pad" aria-label="Bàn phím số">
      {'123456789⌫0'.split('').map((digit, index) => (
        <button
          type="button"
          key={`${digit}-${index}`}
          aria-label={digit === '⌫' ? 'Xoá một chữ số' : digit}
          onClick={() => onKey(digit)}
        >
          {digit}
        </button>
      ))}
    </div>
  )
}

type KioskDraftDetail = {
  draft: {
    id: string
    receiverName: string
    receiverPhoneMasked: string
    declaredValue: number
  }
  quote: {
    shippingFee: number
    insuranceFee: number
    totalAmount: number
    parcelSize: 'S' | 'M' | 'L'
  }
}

function KioskItems({ query, state }: { query: string; state: DemoState }) {
  const router = useRouter()
  const draftId = new URLSearchParams(query).get('draftId') ?? ''
  const [pledged, setPledged] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const { data } = useSWR<KioskDraftDetail>(
    draftId ? `/api/kiosk/send/${encodeURIComponent(draftId)}` : null,
    swrJsonFetcher
  )

  const receiverLabel = data
    ? `${data.draft.receiverName} · ${data.draft.receiverPhoneMasked}`
    : 'Trần Thị Lan · 0987 ••• 214'
  const declaredValue = data?.draft.declaredValue ?? 3_200_000
  const shippingFee = data?.quote.shippingFee ?? 15_000
  const insuranceFee = data?.quote.insuranceFee ?? 16_000
  const totalAmount = data?.quote.totalAmount ?? 31_000

  async function handleComplete() {
    setBusy(true)
    setError('')
    const res = await apiRequest<{ orderCode: string }>('/api/kiosk/send/complete', {
      method: 'POST',
      body: { draftId: draftId || undefined, pledgeAccepted: pledged, parcelSize: data?.quote.parcelSize ?? 'M' },
    })
    setBusy(false)

    if (!res.ok) {
      setError(res.error)
      return
    }
    router.push(`/kiosk/success?orderId=${encodeURIComponent(res.data.orderCode)}`)
  }

  return (
    <FlowFrame
      mode="kiosk"
      accent="kiosk"
      title="Hàng hoá và thanh toán"
      backHref="/kiosk/verify"
      state={state}
    >
      <div className="kiosk-progress">
        <span className="is-done">
          <Check aria-hidden="true" /> <small>Thông tin</small>
        </span>
        <i />
        <span className="is-done">
          <Check aria-hidden="true" /> <small>Xác minh</small>
        </span>
        <i />
        <span className="is-active">
          3 <small>Hàng hoá</small>
        </span>
      </div>
      <div className="kiosk-review-layout">
        <section className="kiosk-review-card">
          <p className="new-eyebrow">TÓM TẮT KIỆN HÀNG</p>
          <div className="review-line">
            <span>Người nhận</span>
            <strong>{receiverLabel}</strong>
          </div>
          <div className="review-line">
            <span>Giá trị khai báo</span>
            <strong>{declaredValue.toLocaleString('vi-VN')} đ</strong>
          </div>
          <div className="review-line">
            <span>Cỡ ngăn gợi ý</span>
            <strong>{data?.quote.parcelSize ?? 'M'} · tối đa 5 kg</strong>
          </div>
          <label className="new-check">
            <input
              type="checkbox"
              checked={pledged}
              onChange={(e) => setPledged(e.target.checked)}
            />
            <span>Tôi xác nhận hàng không thuộc danh mục cấm gửi.</span>
          </label>
        </section>
        <section className="kiosk-payment-card">
          <p className="new-eyebrow">PHÍ GỬI ƯỚC TÍNH</p>
          <div className="kiosk-price">
            {totalAmount.toLocaleString('vi-VN')} <small>đ</small>
          </div>
          <div className="review-line">
            <span>Phí gửi</span>
            <strong>{shippingFee.toLocaleString('vi-VN')} đ</strong>
          </div>
          <div className="review-line">
            <span>Bảo hiểm</span>
            <strong>{insuranceFee.toLocaleString('vi-VN')} đ</strong>
          </div>
          <p className="new-muted">Thanh toán tại tủ bằng QR ngân hàng hoặc ví.</p>
          <QRCodeSVG
            value={`https://smartlocker.ai/pay/kiosk?draft=${draftId || 'demo'}&amount=${totalAmount}`}
            size={142}
            level="M"
            aria-label="Mã QR thanh toán tại tủ"
          />
        </section>
      </div>
      {error && (
        <p className="new-error" role="alert">
          {error}
        </p>
      )}
      <PrimaryAction onClick={() => void handleComplete()} disabled={busy || !pledged}>
        {busy ? 'Đang tạo đơn và giữ ngăn…' : `Tạo đơn gửi · ${totalAmount.toLocaleString('vi-VN')} đ`}
      </PrimaryAction>
    </FlowFrame>
  )
}

function KioskSuccess({ query, state }: { query: string; state: DemoState }) {
  const router = useRouter()
  const orderCode = new URLSearchParams(query).get('orderId') || demoOrder.id
  const { remaining } = useCountdown(60)
  const [smsSent, setSmsSent] = useState(false)

  const { data } = useSWR<{
    order: { code: string; assignedCellCode: string; smsReceiptSent: boolean; receiverOtpDemo: string | null }
  }>(`/api/orders/${encodeURIComponent(orderCode)}`, swrJsonFetcher)

  useEffect(() => {
    if (data?.order.smsReceiptSent) setSmsSent(true)
  }, [data])

  useEffect(() => {
    if (remaining === 0) {
      router.push('/kiosk')
    }
  }, [remaining, router])

  async function handleSendSms() {
    const res = await apiRequest(`/api/orders/${encodeURIComponent(orderCode)}`, {
      method: 'PATCH',
      body: { action: 'send-sms-receipt' },
    })
    if (res.ok) setSmsSent(true)
  }

  return (
    <FlowFrame mode="kiosk" accent="kiosk" title="Gửi hàng thành công" state={state}>
      <div className="kiosk-success-layout">
        <section className="kiosk-success-copy">
          <span className="success-seal">
            <Check aria-hidden="true" />
          </span>
          <p className="new-eyebrow">
            ĐÃ TẠO ĐƠN GỬI · NGĂN {data?.order.assignedCellCode ?? 'B2'}
          </p>
          <h2>Mã vận đơn</h2>
          <strong className="parcel-code">{orderCode}</strong>
          <p>Quét mã QR để theo dõi, không cần cài ứng dụng.</p>
          <button
            type="button"
            className="new-action new-action--secondary"
            onClick={() => void handleSendSms()}
          >
            <Phone aria-hidden="true" />
            {smsSent ? 'Đã gửi link qua SMS' : 'Gửi link qua SMS'}
          </button>
        </section>
        <div className="tracking-qr-card">
          <QRCodeSVG
            value={`https://smartlocker.ai/track?order=${orderCode}`}
            size={210}
            level="M"
            aria-label={`Mã QR theo dõi vận đơn ${orderCode}`}
          />
          <small>THEO DÕI ĐƠN HÀNG</small>
          <p>Quét để theo dõi, không cần cài ứng dụng</p>
        </div>
        <div className="app-download-card">
          <QRCodeSVG
            value="https://smartlocker.ai/app"
            size={76}
            level="M"
            aria-label="Mã QR tải ứng dụng SmartLocker AI"
          />
          <span>
            <strong>Tải ứng dụng SmartLocker AI</strong>
            <small>Quản lý đơn hàng mọi lúc</small>
          </span>
        </div>
      </div>
      <div className="kiosk-countdown">
        <span className="countdown-ring" aria-label={`Còn ${remaining} giây`}>
          {remaining}
        </span>
        <span>
          <strong>Màn hình tự xoá sau {remaining} giây</strong>
          <small>Vui lòng lấy biên nhận SMS trước khi rời tủ.</small>
        </span>
      </div>
      <PrimaryAction href="/kiosk">Về trang chủ tủ</PrimaryAction>
    </FlowFrame>
  )
}

type KioskPairingData = {
  session: {
    sessionCode: string
    matchNumber: string
    lockerName: string
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED'
    pairedMemberName?: string | null
  }
}

function KioskMember({ state }: { state: DemoState }) {
  const router = useRouter()
  const [tab, setTab] = useState<'qr' | 'phone'>('qr')
  const [phone, setPhone] = useState('0901 234 118')
  const [challengeId, setChallengeId] = useState('')
  const [simulatedOtp, setSimulatedOtp] = useState('')
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const { data: pairing } = useSWR<KioskPairingData>('/api/pairing', swrJsonFetcher, {
    refreshInterval: 2500,
  })

  useEffect(() => {
    if (pairing?.session.status === 'APPROVED') {
      setNotice(`Đã xác nhận thành viên ${pairing.session.pairedMemberName ?? ''} tại tủ!`)
    }
  }, [pairing])

  async function handleSendOtp() {
    setBusy(true)
    setError('')
    setNotice('')
    const res = await apiRequest<{
      challengeId: string
      simulatedOtp: string
      memberName: string
    }>('/api/kiosk/member/otp', {
      method: 'POST',
      body: { action: 'send', phone },
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setChallengeId(res.data.challengeId)
    setSimulatedOtp(res.data.simulatedOtp)
    setNotice(`Đã gửi OTP tới thành viên ${res.data.memberName}. Mã mô phỏng: ${res.data.simulatedOtp}`)
  }

  async function handleVerifyMemberOtp() {
    setBusy(true)
    setError('')
    const res = await apiRequest('/api/kiosk/member/otp', {
      method: 'POST',
      body: { action: 'verify', challengeId, code: otp },
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    router.push('/member')
  }

  const sessionCode = pairing?.session.sessionCode ?? '7K2F'
  const matchNumber = pairing?.session.matchNumber ?? newModelDemo.kiosk.matchNumber

  return (
    <FlowFrame
      mode="kiosk"
      accent="vip"
      title="Thành viên đăng nhập nhanh"
      backHref="/kiosk"
      state={state}
    >
      <div className="kiosk-tabs" role="tablist" aria-label="Cách đăng nhập thành viên">
        <button
          id="tab-qr"
          role="tab"
          aria-selected={tab === 'qr'}
          aria-controls="panel-qr"
          onClick={() => setTab('qr')}
        >
          Quét QR bằng app
        </button>
        <button
          id="tab-phone"
          role="tab"
          aria-selected={tab === 'phone'}
          aria-controls="panel-phone"
          onClick={() => setTab('phone')}
        >
          Nhập SĐT và OTP
        </button>
      </div>
      {tab === 'qr' ? (
        <section
          className="kiosk-member-panel"
          id="panel-qr"
          role="tabpanel"
          aria-labelledby="tab-qr"
        >
          <div className="kiosk-member-qr">
            <QRCodeSVG
              value={`smartlocker://login?locker=SUNRISE-A12&session=${sessionCode}&match=${matchNumber}`}
              size={220}
              level="M"
              aria-label="Mã QR đăng nhập tủ Sunrise A12"
            />
          </div>
          <div>
            <p className="new-eyebrow">MỞ ỨNG DỤNG SMARTLOCKER · PHIÊN {sessionCode}</p>
            <h2>
              {pairing?.session.status === 'APPROVED'
                ? `Xin chào, ${pairing.session.pairedMemberName ?? 'Thành viên'}!`
                : 'Quét mã để đăng nhập'}
            </h2>
            <ol className="kiosk-steps">
              <li>Mở ứng dụng trên điện thoại.</li>
              <li>
                Chọn <strong>Quét QR đăng nhập tủ</strong> (hoặc mở{' '}
                <Link href={`/device/confirm?code=${encodeURIComponent(sessionCode)}`}>
                  màn hình xác nhận điện thoại
                </Link>
                ).
              </li>
              <li>Đối chiếu số khớp trước khi xác nhận.</li>
            </ol>
          </div>
          <div className="match-number match-number--kiosk">
            <small>SỐ KHỚP</small>
            <strong>{matchNumber}</strong>
          </div>
          <p className="new-note">
            {pairing?.session.status === 'APPROVED'
              ? 'Đã ghép đôi thành công! Bạn có thể tiếp tục gửi/nhận với ưu đãi thành viên.'
              : 'Chỉ xác nhận trên điện thoại nếu số này trùng khớp.'}
          </p>
        </section>
      ) : (
        <section
          className="kiosk-member-panel kiosk-member-panel--phone"
          id="panel-phone"
          role="tabpanel"
          aria-labelledby="tab-phone"
        >
          <span className="new-icon new-icon--vip">
            <Phone aria-hidden="true" />
          </span>
          <h2>Đăng nhập bằng số điện thoại</h2>
          <TextField
            id="vip-phone"
            label="Số điện thoại thành viên"
            placeholder="09xx xxx xxx"
            value={phone}
            onChange={setPhone}
            inputMode="tel"
            autoComplete="tel"
          />
          <PrimaryAction onClick={() => void handleSendOtp()} disabled={busy}>
            {busy ? 'Đang gửi…' : 'Gửi mã OTP'}
          </PrimaryAction>
          {error && (
            <p className="new-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="new-note" role="status">
              {notice}
            </p>
          )}
          <OtpBoxes value={otp} onChange={setOtp} size="large" />
          {challengeId && (
            <PrimaryAction
              onClick={() => void handleVerifyMemberOtp()}
              disabled={busy || otp.length !== 6}
            >
              Xác nhận đăng nhập ({simulatedOtp ? `OTP: ${simulatedOtp}` : '6 số'})
            </PrimaryAction>
          )}
          <p className="new-muted">Nhập mã SMS gồm 6 chữ số. Không cần mật khẩu.</p>
          <NumericKeyboard
            onKey={(key) =>
              setOtp((value) => (key === '⌫' ? value.slice(0, -1) : `${value}${key}`.slice(0, 6)))
            }
          />
        </section>
      )}
    </FlowFrame>
  )
}

function KioskReceive({ query, state }: { query: string; state: DemoState }) {
  const router = useRouter()
  const orderId = new URLSearchParams(query).get('orderId') || demoOrder.id
  const [method, setMethod] = useState<'qr' | 'otp' | 'id'>('qr')
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const { data: verification } = useSWR<{
    orderId: string
    demoOtp: string
    highValue: boolean
    orderDetails?: { lockerName: string; cellCode: string; totalAmount: number }
  }>(`/api/verification?orderId=${encodeURIComponent(orderId)}`, swrJsonFetcher)

  async function handleOpenLocker() {
    setError('')
    if (method === 'qr') {
      router.push(`/receive/verify?orderId=${encodeURIComponent(orderId)}&method=qr-otp`)
      return
    }

    setBusy(true)
    const action = method === 'id' ? 'scan-id' : 'verify-otp'
    const res = await apiRequest(`/api/verification?orderId=${encodeURIComponent(orderId)}`, {
      method: 'POST',
      body: { action, value: method === 'otp' ? otp : '' },
    })
    setBusy(false)

    if (!res.ok) {
      setError(res.error)
      return
    }

    const nextMethod = method === 'id' ? 'id' : 'qr-otp'
    router.push(`/receive/pay?orderId=${encodeURIComponent(orderId)}&method=${nextMethod}`)
  }

  return (
    <FlowFrame mode="kiosk" accent="receiver" title="Nhận hàng" backHref="/kiosk" state={state}>
      <section className="kiosk-center-panel">
        <span className="new-icon new-icon--receiver">
          <ArrowDownToLine aria-hidden="true" />
        </span>
        <p className="new-eyebrow">ĐƠN HÀNG DÀNH CHO BẠN</p>
        <h2>Xác minh để mở tủ</h2>
        <p className="new-muted">Chọn cách xác minh phù hợp để nhận kiện hàng.</p>
      </section>
      <div className="kiosk-receive-methods">
        <button type="button" aria-pressed={method === 'qr'} onClick={() => setMethod('qr')}>
          <QrCode aria-hidden="true" />
          <strong>Quét QR đơn</strong>
          <small>Quét mã trên tin nhắn hoặc trong app</small>
        </button>
        <button type="button" aria-pressed={method === 'otp'} onClick={() => setMethod('otp')}>
          <Phone aria-hidden="true" />
          <strong>Nhập OTP</strong>
          <small>Mã xác thực gửi tới điện thoại</small>
        </button>
        <button type="button" aria-pressed={method === 'id'} onClick={() => setMethod('id')}>
          <Fingerprint aria-hidden="true" />
          <strong>Chạm chip CCCD</strong>
          <small>Đặt CCCD lên đầu đọc của tủ</small>
        </button>
      </div>
      <section className="kiosk-receive-panel">
        {method === 'qr' ? (
          <>
            <ScanLine aria-hidden="true" />
            <strong>Đưa mã QR nhận hàng vào khung quét</strong>
            <small>Đơn #{orderId} · Sẵn sàng xác minh</small>
          </>
        ) : method === 'otp' ? (
          <>
            <p className="new-eyebrow">
              MÃ NHẬN HÀNG {verification?.demoOtp ? `· GỢI Ý: ${verification.demoOtp}` : ''}
            </p>
            <OtpBoxes value={otp} onChange={setOtp} size="large" />
            <NumericKeyboard
              onKey={(key) =>
                setOtp((value) => (key === '⌫' ? value.slice(0, -1) : `${value}${key}`.slice(0, 6)))
              }
            />
          </>
        ) : (
          <>
            <Fingerprint aria-hidden="true" />
            <strong>Đặt CCCD gắn chip lên đầu đọc</strong>
            <small>Giữ thẻ yên trong vài giây để xác thực.</small>
          </>
        )}
      </section>
      {error && (
        <p className="new-error" role="alert">
          {error}
        </p>
      )}
      <div className="kiosk-receive-bottom">
        <span>
          Đơn #{orderId} · Tủ {verification?.orderDetails?.lockerName ?? 'Sunrise A12'}
        </span>
        <Link href={`/receive?orderId=${encodeURIComponent(orderId)}`}>
          Xem chi tiết đơn trên điện thoại
        </Link>
      </div>
      <PrimaryAction
        onClick={() => void handleOpenLocker()}
        disabled={busy || (method === 'otp' && otp.length !== 6)}
      >
        {busy ? 'Đang xác minh…' : 'Xác nhận và mở ngăn'}
      </PrimaryAction>
    </FlowFrame>
  )
}
