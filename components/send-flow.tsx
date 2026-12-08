'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronRight,
  CreditCard,
  Fingerprint,
  Globe,
  Home,
  MapPin,
  Package,
  QrCode,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Truck,
  WalletCards,
  Wifi,
} from 'lucide-react'
import { ExpandableMap } from '@/components/interactive-map'
import type { LockersData } from '@/lib/server/lockers'
import { apiRequest, swrJsonFetcher } from '@/lib/api'
import { demoOrder, payments } from '@/lib/mock'
import { vi } from '@/lib/i18n/vi'
import {
  Banner,
  Card,
  Eyebrow,
  Field,
  Header,
  Icons,
  MainShell,
  Pill,
  PrimaryButton,
  QR,
  StateControls,
  Stepper,
  palette,
} from '@/components/ui-kit'

const DRAFT_STORAGE_KEY = 'smartlocker_send_draft_v2'

type ServiceMode = 'LOCKER' | 'HOME' | 'INTERNATIONAL'
type HomeDirection = 'PICKUP_TO_LOCKER' | 'DOOR_TO_DOOR'
type HomeTimeSlot =
  | 'Sáng (08:00–12:00)'
  | 'Chiều (13:30–17:30)'
  | 'Tối (18:00–21:00)'
  | 'Hỏa tốc 45 phút'
type IntlCountryCode = 'SG' | 'JP' | 'KR' | 'US' | 'AU' | 'EU'

const COUNTRIES: Array<{
  code: IntlCountryCode
  name: string
  flag: string
  dialPrefix: string
  samplePostal: string
  sampleAddress: string
  baseLabel: string
  customsNote: string
}> = [
  {
    code: 'SG',
    name: 'Singapore',
    flag: '🇸🇬',
    dialPrefix: '+65 9123 4567',
    samplePostal: '238839',
    sampleAddress: '290 Orchard Road, Singapore',
    baseLabel: 'Từ 280k',
    customsNote: 'Cấm thuốc lá điện tử, kẹo cao su, chất lỏng >100ml.',
  },
  {
    code: 'JP',
    name: 'Nhật Bản',
    flag: '🇯🇵',
    dialPrefix: '+81 90 1234 5678',
    samplePostal: '100-0001',
    sampleAddress: '2-4-1 Marunouchi, Chiyoda-ku, Tokyo',
    baseLabel: 'Từ 390k',
    customsNote: 'Cấm thịt, xúc xích, thực phẩm tươi sống chưa kiểm dịch.',
  },
  {
    code: 'KR',
    name: 'Hàn Quốc',
    flag: '🇰🇷',
    dialPrefix: '+82 10 2345 6789',
    samplePostal: '04524',
    sampleAddress: '110 Sejong-daero, Jung-gu, Seoul',
    baseLabel: 'Từ 390k',
    customsNote: 'Cần khai báo rõ thành phần mỹ phẩm, thực phẩm khô.',
  },
  {
    code: 'US',
    name: 'Hoa Kỳ',
    flag: '🇺🇸',
    dialPrefix: '+1 415 555 0198',
    samplePostal: '94105',
    sampleAddress: '415 Mission Street, San Francisco, CA',
    baseLabel: 'Từ 550k',
    customsNote: 'FDA nghiêm ngặt: cấm thịt, trứng, hạt giống, pin rời.',
  },
  {
    code: 'AU',
    name: 'Úc',
    flag: '🇦🇺',
    dialPrefix: '+61 412 345 678',
    samplePostal: '2000',
    sampleAddress: '488 George Street, Sydney NSW',
    baseLabel: 'Từ 550k',
    customsNote: 'Kiểm dịch sinh học chặt: cấm đồ tươi, gỗ, hạt giống.',
  },
  {
    code: 'EU',
    name: 'Châu Âu',
    flag: '🇪🇺',
    dialPrefix: '+49 151 2345 6789',
    samplePostal: '10117',
    sampleAddress: 'Unter den Linden 77, Berlin',
    baseLabel: 'Từ 550k',
    customsNote: 'Bắt buộc khai báo tờ khai điện tử CN23 rõ giá trị.',
  },
]

const SAMPLE_INTL_ADDRESSES = new Set([
  '45 Trần Duy Hưng',
  ...COUNTRIES.map((c) => c.sampleAddress),
])
const SAMPLE_INTL_PHONES = new Set([
  '0987 654 214',
  ...COUNTRIES.map((c) => c.dialPrefix),
])

const TIME_SLOTS: Array<{ value: HomeTimeSlot; badge?: string }> = [
  { value: 'Sáng (08:00–12:00)' },
  { value: 'Chiều (13:30–17:30)' },
  { value: 'Tối (18:00–21:00)', badge: '+8k' },
  { value: 'Hỏa tốc 45 phút', badge: '+15k' },
]

const CITY_WARDS: Record<string, string[]> = {
  'Thành phố Hồ Chí Minh': ['Phường Bến Nghé', 'Phường Sài Gòn', 'Phường Đa Kao'],
  'Hà Nội': ['Phường Thanh Xuân Nam', 'Phường Trung Hoà', 'Phường Tràng Tiền'],
  'Đà Nẵng': ['Phường Hải Châu 1', 'Phường Phước Mỹ', 'Phường Thạch Thang'],
}

type SendDraft = {
  serviceMode: ServiceMode
  compartmentType: 'STANDARD' | 'COLD'
  originLockerId: string
  destLockerId: string
  preferredCellCode: string
  declaredValue: number
  senderName: string
  senderPhone: string
  senderCccd: string
  senderAddress: string
  senderCity: string
  senderWard: string
  senderScanned: boolean
  receiverName: string
  receiverPhone: string
  receiverCccd: string
  receiverAddress: string
  receiverCity: string
  receiverWard: string
  receiverScanned: boolean
  // Home
  homeDirection: HomeDirection
  homeTimeSlot: HomeTimeSlot
  coldChain: boolean
  fallbackToLocker: boolean
  // International
  intlCountry: IntlCountryCode
  intlSpeed: 'STANDARD' | 'EXPRESS'
  intlTaxTerm: 'DDP' | 'DDU'
  intlPostalCode: string
  intlItemEn: string
  exportPacking: boolean
  // Item
  fragile: boolean
  itemCategory: string
  photoName: string
  parcelSize: 'S' | 'M' | 'L'
  estimatedWeightKg: number
  estimatedSummary: string
  aiSafetyPassed: boolean
  aiSafetyNote: string
  pledgeAccepted: boolean
  payer: 'sender' | 'receiver'
  paymentMethod: string
  escrowEnabled: boolean
}

const DEFAULT_DRAFT: SendDraft = {
  serviceMode: 'LOCKER',
  compartmentType: 'STANDARD',
  originLockerId: 'sunrise',
  destLockerId: 'utt-hn',
  preferredCellCode: '',
  declaredValue: 3_200_000,
  senderName: 'Nguyễn Văn Minh',
  senderPhone: '0901 234 118',
  senderCccd: '079098001234',
  senderAddress: '12 Lê Lợi',
  senderCity: 'Thành phố Hồ Chí Minh',
  senderWard: 'Phường Bến Nghé',
  senderScanned: true,
  receiverName: 'Trần Thị Lan',
  receiverPhone: '0987 654 214',
  receiverCccd: '001300012345',
  receiverAddress: '45 Trần Duy Hưng',
  receiverCity: 'Hà Nội',
  receiverWard: 'Phường Trung Hoà',
  receiverScanned: false,
  homeDirection: 'DOOR_TO_DOOR',
  homeTimeSlot: 'Chiều (13:30–17:30)',
  coldChain: false,
  fallbackToLocker: true,
  intlCountry: 'JP',
  intlSpeed: 'STANDARD',
  intlTaxTerm: 'DDP',
  intlPostalCode: '100-0001',
  intlItemEn: 'Dried Coffee & Gift Box',
  exportPacking: true,
  fragile: false,
  itemCategory: 'Quần áo',
  photoName: '',
  parcelSize: 'M',
  estimatedWeightKg: 1.2,
  estimatedSummary: vi.aiEstimate,
  aiSafetyPassed: true,
  aiSafetyNote: 'AI kiểm tra hàng cấm: không phát hiện pin lithium, chất lỏng, vật sắc nhọn.',
  pledgeAccepted: true,
  payer: 'sender',
  paymentMethod: payments[0],
  escrowEnabled: false,
}

function loadDraft(): SendDraft {
  if (typeof window === 'undefined') return DEFAULT_DRAFT
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return DEFAULT_DRAFT
    return { ...DEFAULT_DRAFT, ...(JSON.parse(raw) as Partial<SendDraft>) }
  } catch {
    return DEFAULT_DRAFT
  }
}

function saveDraft(draft: SendDraft) {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // ignore
  }
}

function validatePhoneClient(raw: string) {
  const digits = raw.replace(/\D/g, '')
  const normalized = digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits
  return /^(03|05|07|08|09)\d{8}$/.test(normalized)
}

function validateIntlPhoneClient(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15
}

function validateCccdClient(raw: string) {
  return /^\d{12}$/.test(raw.replace(/\D/g, ''))
}

function validateFullNameClient(raw: string) {
  return raw.trim().split(/\s+/).filter(Boolean).length >= 2
}

type QuoteData = {
  serviceMode: ServiceMode
  shippingFee: number
  overweightFee: number
  serviceFee: number
  insuranceFee: number
  discountAmount: number
  totalAmount: number
  parcelSize: 'S' | 'M' | 'L'
  weightKg: number
  chargeableWeightKg: number
  receiverCapExceeded: boolean
  maxReceiverPayVnd: number
  etaLabel: string
  feeBreakdown: Array<{ label: string; amount: number }>
}

export function SendFlowScreens({
  route,
  query,
  typeClass,
  kids,
}: {
  route: string
  query: string
  typeClass: string
  kids: boolean
}) {
  const router = useRouter()
  const params = new URLSearchParams(query)
  const [draft, setDraft] = useState<SendDraft>(DEFAULT_DRAFT)
  const [hydrated, setHydrated] = useState(false)
  const [step1Errors, setStep1Errors] = useState<Record<string, string>>({})
  const [step2Error, setStep2Error] = useState('')
  const [estimating, setEstimating] = useState(false)
  const [quote, setQuote] = useState<QuoteData | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [regeneratingQr, setRegeneratingQr] = useState(false)
  const [qrOverride, setQrOverride] = useState<{ token: string; expired: boolean } | null>(null)
  const [showCellPicker, setShowCellPicker] = useState(false)
  const [droppedInLocker, setDroppedInLocker] = useState(false)

  const { data: lockersSnapshot } = useSWR<LockersData>(
    route === '/send/1' || route === '/send/2' ? '/api/lockers' : null,
    swrJsonFetcher,
    { refreshInterval: 8000 }
  )
  const allLockers = lockersSnapshot?.lockers ?? []
  const senderCityLockers = allLockers.filter((l) => l.city === draft.senderCity)
  const receiverCityLockers = allLockers.filter((l) => l.city === draft.receiverCity)
  const activeOriginLocker =
    senderCityLockers.find((l) => l.id === draft.originLockerId) ??
    senderCityLockers[0] ??
    allLockers[0]
  const activeDestLocker =
    receiverCityLockers.find((l) => l.id === draft.destLockerId) ??
    receiverCityLockers[0] ??
    allLockers[0]

  useEffect(() => {
    const stored = loadDraft()
    const payerParam = params.get('payer')
    const modeParam = params.get('mode')?.toLowerCase()
    const countrySpec = COUNTRIES.find((c) => c.code === stored.intlCountry) ?? COUNTRIES[1]

    if (modeParam === 'home') {
      stored.serviceMode = 'HOME'
      if (SAMPLE_INTL_PHONES.has(stored.receiverPhone) && stored.receiverPhone.startsWith('+')) {
        stored.receiverPhone = '0987 654 214'
      }
      if (SAMPLE_INTL_ADDRESSES.has(stored.receiverAddress)) {
        stored.receiverAddress = '45 Trần Duy Hưng'
      }
    } else if (modeParam === 'international' || modeParam === 'intl') {
      stored.serviceMode = 'INTERNATIONAL'
      stored.payer = 'sender'
      if (SAMPLE_INTL_PHONES.has(stored.receiverPhone)) {
        stored.receiverPhone = countrySpec.dialPrefix
      }
      if (SAMPLE_INTL_ADDRESSES.has(stored.receiverAddress)) {
        stored.receiverAddress = countrySpec.sampleAddress
      }
    } else if (modeParam === 'locker') {
      stored.serviceMode = 'LOCKER'
      if (SAMPLE_INTL_PHONES.has(stored.receiverPhone) && stored.receiverPhone.startsWith('+')) {
        stored.receiverPhone = '0987 654 214'
      }
      if (SAMPLE_INTL_ADDRESSES.has(stored.receiverAddress)) {
        stored.receiverAddress = '45 Trần Duy Hưng'
      }
    }

    if (payerParam === 'receiver' && stored.serviceMode !== 'INTERNATIONAL') stored.payer = 'receiver'
    else if (payerParam === 'sender') stored.payer = 'sender'

    setDraft(stored)
    saveDraft(stored)
    setHydrated(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, query])

  function updateDraft(patch: Partial<SendDraft>) {
    setDraft((prev) => {
      const next = { ...prev, ...patch }
      saveDraft(next)
      return next
    })
  }

  function switchServiceMode(mode: ServiceMode) {
    const countrySpec = COUNTRIES.find((c) => c.code === draft.intlCountry) ?? COUNTRIES[1]
    const patch: Partial<SendDraft> = { serviceMode: mode }

    if (mode === 'INTERNATIONAL') {
      patch.payer = 'sender'
      if (SAMPLE_INTL_PHONES.has(draft.receiverPhone)) patch.receiverPhone = countrySpec.dialPrefix
      if (SAMPLE_INTL_ADDRESSES.has(draft.receiverAddress)) patch.receiverAddress = countrySpec.sampleAddress
    } else {
      if (SAMPLE_INTL_PHONES.has(draft.receiverPhone) && draft.receiverPhone.startsWith('+')) {
        patch.receiverPhone = '0987 654 214'
      }
      if (SAMPLE_INTL_ADDRESSES.has(draft.receiverAddress)) {
        patch.receiverAddress = '45 Trần Duy Hưng'
      }
    }

    setStep1Errors({})
    updateDraft(patch)
  }

  function selectIntlCountry(code: IntlCountryCode) {
    const spec = COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[1]
    const patch: Partial<SendDraft> = { intlCountry: code, intlPostalCode: spec.samplePostal }
    if (SAMPLE_INTL_PHONES.has(draft.receiverPhone)) patch.receiverPhone = spec.dialPrefix
    if (SAMPLE_INTL_ADDRESSES.has(draft.receiverAddress)) patch.receiverAddress = spec.sampleAddress
    updateDraft(patch)
  }

  // Tính báo giá tự động từ backend khi ở Bước 3
  useEffect(() => {
    if (route !== '/send/3' || !hydrated) return
    let active = true
    apiRequest<QuoteData>('/api/orders/quote', {
      method: 'POST',
      body: {
        serviceMode: draft.serviceMode,
        compartmentType: draft.compartmentType,
        declaredValue: draft.declaredValue,
        parcelSize: draft.parcelSize,
        weightKg: draft.estimatedWeightKg,
        payer: draft.payer,
        fragile: draft.fragile,
        homeDirection: draft.homeDirection,
        homeTimeSlot: draft.homeTimeSlot,
        coldChain: draft.coldChain,
        intlCountry: draft.intlCountry,
        intlSpeed: draft.intlSpeed,
        intlTaxTerm: draft.intlTaxTerm,
        exportPacking: draft.exportPacking,
      },
    }).then((res) => {
      if (active && res.ok) setQuote(res.data)
    })
    return () => {
      active = false
    }
  }, [
    route,
    hydrated,
    draft.serviceMode,
    draft.compartmentType,
    draft.declaredValue,
    draft.parcelSize,
    draft.estimatedWeightKg,
    draft.payer,
    draft.fragile,
    draft.homeDirection,
    draft.homeTimeSlot,
    draft.coldChain,
    draft.intlCountry,
    draft.intlSpeed,
    draft.intlTaxTerm,
    draft.exportPacking,
  ])

  const orderIdParam = params.get('orderId') || demoOrder.id
  const { data: doneOrderData, mutate: mutateDoneOrder } = useSWR<{
    originLocker?: { id?: string }
    order: {
      code: string
      originLockerId?: string
      serviceMode?: ServiceMode
      fragile?: boolean
      serviceDetail?: Record<string, unknown> | null
      estimatedDeliveryLabel?: string
      declaredValue: number
      securityLevel: number
      payer: string
      totalAmount: number
      assignedCellCode: string
      originLockerName: string
      dropQrToken: string | null
      receiverOtpDemo: string | null
      escrowEnabled: boolean
    }
  }>(route === '/send/done' ? `/api/orders/${encodeURIComponent(orderIdParam)}` : null, swrJsonFetcher)

  const kidsNote = kids ? <div className="children-note">{vi.adultNote}</div> : null
  const valueTier =
    draft.declaredValue < 1_000_000 ? 0 : draft.declaredValue <= 5_000_000 ? 1 : 2
  const requiresExtraVerification = draft.declaredValue > 5_000_000
  const selectedCountry = COUNTRIES.find((c) => c.code === draft.intlCountry) ?? COUNTRIES[1]

  function handleStep1Next() {
    const errors: Record<string, string> = {}
    if (!validateFullNameClient(draft.senderName)) {
      errors.senderName = 'Nhập đầy đủ họ và tên (ít nhất 2 từ)'
    }
    if (!validatePhoneClient(draft.senderPhone)) {
      errors.senderPhone = 'Đầu số không phải di động Việt Nam'
    }
    if (!validateCccdClient(draft.senderCccd)) {
      const count = draft.senderCccd.replace(/\D/g, '').length
      errors.senderCccd = `CCCD gồm đúng 12 số (đang ${count}). Từ chối CMND 9 số cũ.`
    }
    if (draft.serviceMode === 'HOME' && !draft.senderAddress.trim()) {
      errors.senderAddress = 'Nhập địa chỉ để Shipper tới lấy hàng'
    }
    if (!validateFullNameClient(draft.receiverName)) {
      errors.receiverName = 'Nhập đầy đủ họ và tên người nhận (ít nhất 2 từ)'
    }
    if (draft.serviceMode === 'INTERNATIONAL') {
      if (!validateIntlPhoneClient(draft.receiverPhone)) {
        errors.receiverPhone = 'Nhập SĐT quốc tế hợp lệ (8–15 chữ số, ví dụ +81 90...)'
      }
      if (!draft.receiverAddress.trim()) {
        errors.receiverAddress = 'Vui lòng nhập địa chỉ nhận tại nước đến'
      }
    } else {
      if (!validatePhoneClient(draft.receiverPhone)) {
        errors.receiverPhone = 'Số điện thoại người nhận không đúng định dạng Việt Nam'
      }
      if (draft.receiverCccd.trim() && !validateCccdClient(draft.receiverCccd)) {
        errors.receiverCccd = 'CCCD người nhận phải gồm đúng 12 số'
      }
      if (
        draft.serviceMode === 'HOME' &&
        draft.homeDirection === 'DOOR_TO_DOOR' &&
        !draft.receiverAddress.trim()
      ) {
        errors.receiverAddress = 'Nhập địa chỉ nhà người nhận để Shipper giao tận tay'
      }
    }

    setStep1Errors(errors)
    if (Object.keys(errors).length > 0) return

    if (draft.serviceMode === 'HOME' && requiresExtraVerification && !draft.escrowEnabled) {
      updateDraft({ escrowEnabled: true })
    } else {
      saveDraft(draft)
    }
    router.push('/send/2')
  }

  async function runAiEstimate(
    category: string,
    photoName: string,
    fileSizeBytes?: number,
    customItemName?: string
  ) {
    setEstimating(true)
    const res = await apiRequest<{
      parcelSize: 'S' | 'M' | 'L'
      estimatedWeightKg: number
      summaryText: string
      aiSafetyPassed: boolean
      aiSafetyNote: string
    }>('/api/ai/estimate', {
      method: 'POST',
      body: {
        itemCategory: category,
        photoName,
        fileSizeBytes,
        itemName: customItemName ?? (draft.serviceMode === 'INTERNATIONAL' ? draft.intlItemEn : undefined),
        serviceMode: draft.serviceMode,
        intlCountry: draft.intlCountry,
      },
    })
    setEstimating(false)
    if (res.ok) {
      updateDraft({
        itemCategory: category,
        photoName,
        parcelSize: res.data.parcelSize,
        estimatedWeightKg: res.data.estimatedWeightKg,
        estimatedSummary: res.data.summaryText,
        aiSafetyPassed: res.data.aiSafetyPassed,
        aiSafetyNote: res.data.aiSafetyNote,
      })
    }
  }

  // Đồng bộ lại thông báo AI khi vừa bước sang Bước 2 theo đúng chế độ đã chọn
  useEffect(() => {
    if (route === '/send/2' && hydrated) {
      void runAiEstimate(draft.itemCategory, draft.photoName)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, hydrated, draft.serviceMode, draft.intlCountry])

  function handleStep2Next() {
    if (!draft.pledgeAccepted) {
      setStep2Error('Vui lòng đánh dấu cam kết không gửi hàng cấm trước khi tính phí.')
      return
    }
    if (!draft.aiSafetyPassed) {
      setStep2Error('Kiện hàng đang có cảnh báo hàng cấm từ AI. Vui lòng kiểm tra lại trước khi gửi.')
      return
    }
    setStep2Error('')
    saveDraft(draft)
    router.push(`/send/3?payer=${draft.serviceMode === 'INTERNATIONAL' ? 'sender' : draft.payer}`)
  }

  async function handleCreateOrder() {
    setSubmitting(true)
    setSubmitError('')
    const res = await apiRequest<{
      ok: boolean
      order: { code: string }
    }>('/api/orders', {
      method: 'POST',
      body: {
        channel: 'APP',
        serviceMode: draft.serviceMode,
        compartmentType: draft.compartmentType,
        declaredValue: draft.declaredValue,
        itemName:
          draft.serviceMode === 'INTERNATIONAL'
            ? `${draft.intlItemEn || draft.itemCategory} → ${selectedCountry.name}`
            : `${draft.itemCategory} · cỡ ${draft.parcelSize}`,
        itemCategory: draft.itemCategory,
        parcelSize: draft.parcelSize,
        estimatedWeightKg: draft.estimatedWeightKg,
        photoName: draft.photoName || undefined,
        pledgeAccepted: draft.pledgeAccepted,
        fragile: draft.fragile,
        homeDirection: draft.homeDirection,
        homeTimeSlot: draft.homeTimeSlot,
        coldChain: draft.coldChain,
        fallbackToLocker: draft.fallbackToLocker,
        intlCountry: draft.intlCountry,
        intlSpeed: draft.intlSpeed,
        intlTaxTerm: draft.intlTaxTerm,
        intlPostalCode: draft.intlPostalCode,
        intlItemEn: draft.intlItemEn,
        exportPacking: draft.exportPacking,
        senderName: draft.senderName,
        senderPhone: draft.senderPhone,
        senderCccd: draft.senderCccd,
        senderAddress: draft.senderAddress,
        senderCity: draft.senderCity,
        senderWard: draft.senderWard,
        receiverName: draft.receiverName,
        receiverPhone: draft.receiverPhone,
        receiverCccd: draft.serviceMode === 'INTERNATIONAL' ? undefined : draft.receiverCccd,
        receiverAddress: draft.receiverAddress,
        receiverCity: draft.serviceMode === 'INTERNATIONAL' ? selectedCountry.name : draft.receiverCity,
        receiverWard: draft.serviceMode === 'INTERNATIONAL' ? draft.intlPostalCode : draft.receiverWard,
        originLockerId: activeOriginLocker?.id || draft.originLockerId,
        destLockerId:
          draft.serviceMode === 'INTERNATIONAL'
            ? activeOriginLocker?.id || draft.originLockerId
            : activeDestLocker?.id || draft.destLockerId,
        preferredCellCode: draft.preferredCellCode || undefined,
        payer: draft.serviceMode === 'INTERNATIONAL' ? 'sender' : draft.payer,
        paymentMethod: draft.paymentMethod,
        escrowEnabled: draft.escrowEnabled,
      },
    })
    setSubmitting(false)

    if (!res.ok) {
      setSubmitError(res.error)
      return
    }

    router.push(`/send/done?orderId=${encodeURIComponent(res.data.order.code)}`)
  }

  async function handleRegenerateQr(orderCode: string) {
    setRegeneratingQr(true)
    const res = await apiRequest<{ ok: boolean; dropQrToken: string }>(
      `/api/orders/${encodeURIComponent(orderCode)}`,
      { method: 'PATCH', body: { action: 'regenerate-qr' } }
    )
    setRegeneratingQr(false)
    if (res.ok) {
      setQrOverride({ token: res.data.dropQrToken, expired: false })
      await mutateDoneOrder()
    }
  }

  const modeBadgeLabel =
    draft.serviceMode === 'HOME'
      ? draft.homeDirection === 'PICKUP_TO_LOCKER'
        ? 'Lấy tận nhà → Đưa vào tủ'
        : 'Lấy & Giao tận nhà'
      : draft.serviceMode === 'INTERNATIONAL'
        ? `Gửi Quốc tế · ${selectedCountry.name}`
        : 'Gửi tại tủ SmartLocker'

  if (route === '/send/1') {
    return (
      <MainShell role="sender">
        <div className={typeClass}>
          <Header title={`${vi.sender} · Thông tin`} role="sender" step={1} backHref="/" />
          <Stepper step={1} color={palette.sender} />
          <div className="main-screen">
            <div className="hero sender-info-hero">
              <div className="sender-info-meta">
                <div className="eyebrow-top">
                  <ShieldCheck size={15} />
                  BƯỚC 1 · HÌNH THỨC &amp; BẢO MẬT
                </div>
                <span className="sender-info-step">
                  01 <small>/ 03</small>
                </span>
              </div>
              <h1>Bảo mật &amp; thông tin</h1>
              <p>Chạm chọn hình thức gửi phù hợp để hệ thống cấu hình quy trình tự động.</p>
            </div>

            <div className="service-seg" role="tablist" aria-label="Chọn hình thức dịch vụ">
              <button
                type="button"
                role="tab"
                aria-selected={draft.serviceMode === 'LOCKER'}
                className={draft.serviceMode === 'LOCKER' ? 'is-active' : ''}
                onClick={() => switchServiceMode('LOCKER')}
              >
                <strong>
                  <Package size={14} /> Tại tủ
                </strong>
                <small>Từ 12.000 đ</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={draft.serviceMode === 'HOME'}
                className={draft.serviceMode === 'HOME' ? 'is-active' : ''}
                onClick={() => switchServiceMode('HOME')}
              >
                <strong>
                  <Home size={14} /> Tận nhà
                </strong>
                <small>Từ 22.000 đ</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={draft.serviceMode === 'INTERNATIONAL'}
                className={draft.serviceMode === 'INTERNATIONAL' ? 'is-active' : ''}
                onClick={() => switchServiceMode('INTERNATIONAL')}
              >
                <strong>
                  <Globe size={14} /> Quốc tế
                </strong>
                <small>6 quốc gia</small>
              </button>
            </div>

            {draft.serviceMode === 'HOME' && (
              <Card className="stack" style={{ marginBottom: 14 }}>
                <div className="eyebrow-top">TUỲ CHỌN SHIPPER TẬN NHÀ</div>
                <div className="chip-row">
                  <button
                    type="button"
                    className={`chip ${draft.homeDirection === 'DOOR_TO_DOOR' ? 'active' : ''}`}
                    onClick={() => updateDraft({ homeDirection: 'DOOR_TO_DOOR' })}
                  >
                    <Truck size={13} /> Lấy &amp; Giao tận nhà
                  </button>
                  <button
                    type="button"
                    className={`chip ${draft.homeDirection === 'PICKUP_TO_LOCKER' ? 'active' : ''}`}
                    onClick={() => updateDraft({ homeDirection: 'PICKUP_TO_LOCKER' })}
                  >
                    <Package size={13} /> Lấy tận nhà → Đưa vào tủ
                  </button>
                </div>
                <div className="eyebrow-top" style={{ marginTop: 2 }}>KHUNG GIỜ LẤY HÀNG</div>
                <div className="chip-row">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      type="button"
                      key={slot.value}
                      className={`chip ${draft.homeTimeSlot === slot.value ? 'active' : ''}`}
                      onClick={() => updateDraft({ homeTimeSlot: slot.value })}
                    >
                      {slot.value} {slot.badge ? `(${slot.badge})` : ''}
                    </button>
                  ))}
                </div>
                {draft.homeDirection === 'DOOR_TO_DOOR' && (
                  <label className="check-line">
                    <input
                      type="checkbox"
                      checked={draft.fallbackToLocker}
                      onChange={(e) => updateDraft({ fallbackToLocker: e.target.checked })}
                    />
                    <span>
                      <strong>Khách vắng nhà tự gửi vào tủ SmartLocker gần nhất</strong>
                      <small className="muted">Không mất phí giao lại, tự động gửi QR + OTP cho người nhận.</small>
                    </span>
                  </label>
                )}
              </Card>
            )}

            {draft.serviceMode === 'INTERNATIONAL' && (
              <Card className="stack" style={{ marginBottom: 14 }}>
                <div className="eyebrow-top">CHỌN QUỐC GIA &amp; GÓI VẬN CHUYỂN</div>
                <div className="chip-row">
                  {COUNTRIES.map((c) => (
                    <button
                      type="button"
                      key={c.code}
                      className={`chip ${draft.intlCountry === c.code ? 'active' : ''}`}
                      onClick={() => selectIntlCountry(c.code)}
                    >
                      {c.flag} {c.name} · {c.baseLabel}
                    </button>
                  ))}
                </div>
                <div className="chip-row">
                  <button
                    type="button"
                    className={`chip ${draft.intlSpeed === 'STANDARD' ? 'active' : ''}`}
                    onClick={() => updateDraft({ intlSpeed: 'STANDARD' })}
                  >
                    Tiêu chuẩn (4–7 ngày)
                  </button>
                  <button
                    type="button"
                    className={`chip ${draft.intlSpeed === 'EXPRESS' ? 'active' : ''}`}
                    onClick={() => updateDraft({ intlSpeed: 'EXPRESS' })}
                  >
                    Air Express 2–3 ngày (+35%)
                  </button>
                </div>
                <div className="chip-row">
                  <button
                    type="button"
                    className={`chip ${draft.intlTaxTerm === 'DDP' ? 'active' : ''}`}
                    onClick={() => updateDraft({ intlTaxTerm: 'DDP' })}
                  >
                    DDP · Bao trọn gói thuế
                  </button>
                  <button
                    type="button"
                    className={`chip ${draft.intlTaxTerm === 'DDU' ? 'active' : ''}`}
                    onClick={() => updateDraft({ intlTaxTerm: 'DDU' })}
                  >
                    DDU · Người nhận đóng thuế
                  </button>
                </div>
                <Banner tone="ai">
                  Hải quan {selectedCountry.name}: {selectedCountry.customsNote}
                </Banner>
              </Card>
            )}

            <Eyebrow>{vi.sections.value}</Eyebrow>
            <Card className="stack">
              <div className="value-heading">
                <div>
                  <div className="eyebrow-top">GIÁ TRỊ KHAI BÁO</div>
                  <div className="value" aria-live="polite">
                    {draft.declaredValue.toLocaleString('vi-VN')} đ
                  </div>
                </div>
                <Pill tone={requiresExtraVerification ? 'gold' : valueTier === 0 ? 'gray' : 'blue'}>
                  {requiresExtraVerification
                    ? 'Xác minh bắt buộc'
                    : valueTier === 0
                      ? 'Dưới 1 triệu'
                      : vi.security}
                </Pill>
              </div>
              <input
                className="slider"
                aria-label="Giá trị món hàng"
                type="range"
                min="0"
                max="10000000"
                step="100000"
                value={draft.declaredValue}
                onChange={(event) => updateDraft({ declaredValue: Number(event.target.value) })}
              />
              <div className="range-list">
                <span className={`range-item ${valueTier === 0 ? 'active' : ''}`}>Dưới 1tr</span>
                <span className={`range-item ${valueTier === 1 ? 'active' : ''}`}>1–5tr</span>
                <span className={`range-item ${valueTier === 2 ? 'active' : ''}`}>Trên 5tr</span>
              </div>
              <div
                className={`verification-status ${requiresExtraVerification ? 'is-required' : 'is-optional'}`}
                role="status"
              >
                <div className="verification-status-heading">
                  <ShieldCheck size={16} />
                  <strong>
                    {requiresExtraVerification
                      ? 'Đơn giá trị cao · bảo mật tăng cường'
                      : 'Bảo mật tiêu chuẩn SmartLocker'}
                  </strong>
                </div>
                <div className="verification-options">
                  <span className={requiresExtraVerification ? 'verification-option is-active' : 'verification-option'}>
                    <Fingerprint size={15} />
                    CCCD
                  </span>
                  <span className={requiresExtraVerification ? 'verification-option is-active' : 'verification-option'}>
                    <Wifi size={15} />
                    OTP
                  </span>
                </div>
                <small>
                  {draft.serviceMode === 'HOME' && requiresExtraVerification
                    ? 'Đơn >5tr giao tận nhà: Shipper bắt buộc đối chiếu CCCD + OTP tận tay và bật giữ tiền Escrow.'
                    : draft.serviceMode === 'INTERNATIONAL'
                      ? 'Gửi quốc tế: Bảo hiểm xuyên biên giới 1,2% & định danh CCCD người gửi trên tờ khai CN23.'
                      : requiresExtraVerification
                        ? 'Trên 5 triệu: bắt buộc xác minh người nhận bằng CCCD gắn chip trước khi mở tủ.'
                        : 'Nhận bằng QR + OTP hoặc chạm CCCD gắn chip.'}
                </small>
              </div>
            </Card>

            <Eyebrow>{vi.sections.sender}</Eyebrow>
            <Card className="stack">
              <div className="scan-status" role="status">
                <ShieldCheck size={17} />
                <span>Đã quét chip CCCD người gửi</span>
              </div>
              <div className="form-grid">
                <Field
                  label="Họ và tên"
                  value={draft.senderName}
                  onChange={(v) => updateDraft({ senderName: v })}
                  state={step1Errors.senderName ? 'error' : validateFullNameClient(draft.senderName) ? 'valid' : 'normal'}
                  hint={step1Errors.senderName || 'Hợp lệ · khớp chip CCCD'}
                />
                <Field
                  label="Số điện thoại"
                  inputMode="tel"
                  value={draft.senderPhone}
                  onChange={(v) => updateDraft({ senderPhone: v })}
                  state={step1Errors.senderPhone ? 'error' : validatePhoneClient(draft.senderPhone) ? 'valid' : 'normal'}
                  hint={step1Errors.senderPhone || 'Hợp lệ · di động VN'}
                />
                <Field
                  label="Số CCCD"
                  inputMode="numeric"
                  value={draft.senderCccd}
                  onChange={(v) => updateDraft({ senderCccd: v })}
                  state={step1Errors.senderCccd ? 'error' : validateCccdClient(draft.senderCccd) ? 'valid' : 'normal'}
                  hint={step1Errors.senderCccd || 'Hợp lệ · CCCD gắn chip'}
                />
                <div className="field-full">
                  <Field
                    label={draft.serviceMode === 'HOME' ? 'Địa chỉ Shipper tới lấy hàng' : 'Số nhà, đường'}
                    value={draft.senderAddress}
                    onChange={(v) => updateDraft({ senderAddress: v })}
                    state={step1Errors.senderAddress ? 'error' : 'normal'}
                    hint={step1Errors.senderAddress}
                  />
                </div>
                <select
                  className="select-like"
                  aria-label={vi.city}
                  value={draft.senderCity}
                  onChange={(e) => {
                    const nextCity = e.target.value
                    const firstInCity = allLockers.find((l) => l.city === nextCity)
                    updateDraft({
                      senderCity: nextCity,
                      senderWard: (CITY_WARDS[nextCity] ?? ['Phường Bến Nghé'])[0],
                      originLockerId: firstInCity?.id ?? draft.originLockerId,
                      preferredCellCode: '',
                    })
                  }}
                >
                  <option>Thành phố Hồ Chí Minh</option>
                  <option>Hà Nội</option>
                  <option>Đà Nẵng</option>
                </select>
                <select
                  className="select-like"
                  aria-label={vi.ward}
                  value={draft.senderWard}
                  onChange={(e) => updateDraft({ senderWard: e.target.value })}
                >
                  {(CITY_WARDS[draft.senderCity] ?? ['Phường Bến Nghé', 'Phường Sài Gòn']).map((w) => (
                    <option key={w}>{w}</option>
                  ))}
                </select>
              </div>
            </Card>

            {draft.serviceMode !== 'HOME' && senderCityLockers.length > 0 && (
              <>
                <Eyebrow
                  right={
                    <span className="small muted">
                      Bản đồ nhảy theo {draft.senderCity}
                    </span>
                  }
                >
                  {draft.serviceMode === 'INTERNATIONAL' ? 'TỦ THU GOM XUẤT KHẨU & KHOANG TRỐNG' : 'CHỌN TỦ GỬI & XEM KHOANG TRỐNG'}
                </Eyebrow>
                <Card className="stack">
                  <ExpandableMap
                    title={`Trạm tủ tại ${draft.senderCity}`}
                    points={senderCityLockers.map((l) => ({
                      id: l.id,
                      name: l.name,
                      lat: l.lat,
                      lng: l.lng,
                      badge: l.available,
                      address: l.address,
                    }))}
                    selectedId={activeOriginLocker?.id}
                    onSelect={(id) => updateDraft({ originLockerId: id, preferredCellCode: '' })}
                  />
                  <div className="chip-row">
                    {senderCityLockers.map((l) => (
                      <button
                        type="button"
                        key={l.id}
                        className={`chip ${activeOriginLocker?.id === l.id ? 'active' : ''}`}
                        onClick={() => updateDraft({ originLockerId: l.id, preferredCellCode: '' })}
                      >
                        <MapPin size={12} /> {l.name} ({l.availableCounts.totalAvailable} trống)
                      </button>
                    ))}
                  </div>
                  {activeOriginLocker && (
                    <div className="notice" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span>
                        <strong>{activeOriginLocker.name}:</strong> Trống{' '}
                        <strong>{activeOriginLocker.available}</strong>
                        {draft.preferredCellCode ? ` · Đã chọn khoang ${draft.preferredCellCode}` : ' · Cấp khoang tự động'}
                      </span>
                      <button
                        type="button"
                        className="chip"
                        onClick={() => setShowCellPicker(!showCellPicker)}
                      >
                        {showCellPicker ? 'Ẩn sơ đồ' : 'Chọn khoang'}
                      </button>
                    </div>
                  )}
                  {showCellPicker && activeOriginLocker && (
                    <div>
                      <div className="small muted" style={{ marginBottom: 8 }}>
                        Chạm vào ô màu xanh để giữ đúng khoang trống bạn muốn (ô vàng đang có hàng, ô đỏ bảo trì):
                      </div>
                      <div className="locker-grid">
                        {activeOriginLocker.cells.map((cell) => {
                          const canPick = cell.rawState === 'AVAILABLE'
                          const isPicked = draft.preferredCellCode === cell.code
                          return (
                            <button
                              type="button"
                              key={cell.id}
                              disabled={!canPick}
                              className={`locker-cell locker-cell-btn ${isPicked ? 'is-picked' : ''}`}
                              data-state={cell.state}
                              title={`${cell.code} · cỡ ${cell.size}${cell.compartmentType === 'COLD' ? ' (Lạnh)' : ''} · ${cell.state}`}
                              onClick={() =>
                                updateDraft({
                                  preferredCellCode: isPicked ? '' : cell.code,
                                  parcelSize: cell.size,
                                  compartmentType: cell.compartmentType,
                                })
                              }
                            >
                              {cell.code}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </Card>
              </>
            )}

            <Eyebrow>
              {draft.serviceMode === 'INTERNATIONAL'
                ? `NGƯỜI NHẬN TẠI ${selectedCountry.name.toUpperCase()}`
                : vi.sections.receiver}
            </Eyebrow>
            <Card className="stack">
              {draft.serviceMode !== 'INTERNATIONAL' && (
                <button
                  type="button"
                  className="dashed-action"
                  onClick={() =>
                    updateDraft({
                      receiverName: 'Trần Thị Lan',
                      receiverPhone: '0987 654 214',
                      receiverCccd: '001300012345',
                      receiverAddress: '45 Trần Duy Hưng',
                      receiverScanned: true,
                    })
                  }
                >
                  <Fingerprint size={17} />
                  {draft.receiverScanned ? 'Đã quét chip CCCD người nhận · chạm lại để cập nhật' : vi.scan}
                </button>
              )}
              <div className="form-grid">
                <Field
                  label="Họ và tên"
                  value={draft.receiverName}
                  onChange={(v) => updateDraft({ receiverName: v })}
                  state={step1Errors.receiverName ? 'error' : validateFullNameClient(draft.receiverName) ? 'valid' : 'normal'}
                  hint={step1Errors.receiverName || 'Hợp lệ · khớp đơn'}
                />
                <Field
                  label={draft.serviceMode === 'INTERNATIONAL' ? 'SĐT quốc tế (kèm mã vùng)' : 'Số điện thoại'}
                  inputMode="tel"
                  value={draft.receiverPhone}
                  onChange={(v) => updateDraft({ receiverPhone: v })}
                  state={
                    step1Errors.receiverPhone
                      ? 'error'
                      : (draft.serviceMode === 'INTERNATIONAL'
                          ? validateIntlPhoneClient(draft.receiverPhone)
                          : validatePhoneClient(draft.receiverPhone))
                        ? 'valid'
                        : 'normal'
                  }
                  hint={
                    step1Errors.receiverPhone ||
                    (draft.serviceMode === 'INTERNATIONAL' ? `Mã vùng quốc tế (${selectedCountry.code})` : 'Hợp lệ · di động VN')
                  }
                />
                {draft.serviceMode === 'INTERNATIONAL' ? (
                  <>
                    <Field
                      label="Mã bưu chính (Postal Code)"
                      value={draft.intlPostalCode}
                      onChange={(v) => updateDraft({ intlPostalCode: v })}
                      placeholder={selectedCountry.samplePostal}
                    />
                    <div className="field-full">
                      <Field
                        label={`Địa chỉ nhận tại ${selectedCountry.name}`}
                        value={draft.receiverAddress}
                        onChange={(v) => updateDraft({ receiverAddress: v })}
                        state={step1Errors.receiverAddress ? 'error' : 'normal'}
                        hint={step1Errors.receiverAddress}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <Field
                      label="Số CCCD"
                      inputMode="numeric"
                      value={draft.receiverCccd}
                      onChange={(v) => updateDraft({ receiverCccd: v })}
                      state={step1Errors.receiverCccd ? 'error' : validateCccdClient(draft.receiverCccd) ? 'valid' : 'normal'}
                      hint={step1Errors.receiverCccd || 'Hợp lệ · CCCD gắn chip'}
                    />
                    {draft.serviceMode === 'HOME' && draft.homeDirection === 'PICKUP_TO_LOCKER' ? (
                      <Field
                        label="Tủ đích nhận hàng"
                        value="Tủ Sunrise A12 (hoặc đổi tại mục Tủ gần đây)"
                        hint="Người nhận sẽ ra tủ này mở ngăn"
                      />
                    ) : (
                      <Field
                        label={draft.serviceMode === 'HOME' ? 'Địa chỉ giao tận nhà' : 'Số nhà, đường'}
                        value={draft.receiverAddress}
                        onChange={(v) => updateDraft({ receiverAddress: v })}
                        state={step1Errors.receiverAddress ? 'error' : 'normal'}
                        hint={step1Errors.receiverAddress}
                      />
                    )}
                    <select
                      className="select-like"
                      aria-label={vi.city}
                      value={draft.receiverCity}
                      onChange={(e) => {
                        const nextCity = e.target.value
                        const firstInCity = allLockers.find((l) => l.city === nextCity)
                        updateDraft({
                          receiverCity: nextCity,
                          receiverWard: (CITY_WARDS[nextCity] ?? ['Phường Trung Hoà'])[0],
                          destLockerId: firstInCity?.id ?? draft.destLockerId,
                        })
                      }}
                    >
                      <option>Hà Nội</option>
                      <option>Thành phố Hồ Chí Minh</option>
                      <option>Đà Nẵng</option>
                    </select>
                    <select
                      className="select-like"
                      aria-label={vi.ward}
                      value={draft.receiverWard}
                      onChange={(e) => updateDraft({ receiverWard: e.target.value })}
                    >
                      {(CITY_WARDS[draft.receiverCity] ?? ['Phường Trung Hoà', 'Phường Bến Nghé']).map((w) => (
                        <option key={w}>{w}</option>
                      ))}
                    </select>
                    {(draft.serviceMode === 'LOCKER' ||
                      (draft.serviceMode === 'HOME' && draft.homeDirection === 'PICKUP_TO_LOCKER')) &&
                      receiverCityLockers.length > 0 && (
                        <div className="field-full">
                          <span className="field-label" style={{ display: 'block', marginBottom: 6, fontSize: 11, fontWeight: 650 }}>
                            Trạm tủ nhận tại {draft.receiverCity} (kèm khoang trống thực tế)
                          </span>
                          <select
                            className="select-like"
                            aria-label="Trạm tủ đích nhận hàng"
                            value={activeDestLocker?.id ?? ''}
                            onChange={(e) => updateDraft({ destLockerId: e.target.value })}
                          >
                            {receiverCityLockers.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name} — Trống: {l.available}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                  </>
                )}
              </div>
            </Card>
            {Object.keys(step1Errors).length > 0 && (
              <Banner tone="error">Vui lòng sửa các trường thông tin chưa hợp lệ trước khi tiếp tục.</Banner>
            )}
            {kidsNote}
            <PrimaryButton onClick={handleStep1Next}>Tiếp tục · Khai báo hàng hoá</PrimaryButton>
          </div>
        </div>
        <StateControls />
      </MainShell>
    )
  }

  if (route === '/send/2') {
    return (
      <MainShell role="sender">
        <div className={typeClass}>
          <Header title={`${vi.sender} · ${vi.send2}`} role="sender" step={2} backHref="/send/1" />
          <Stepper step={2} color={palette.sender} />
          <div className="main-screen">
            <div className="hero">
              <div className="eyebrow-top">BƯỚC 2 · {modeBadgeLabel.toUpperCase()}</div>
              <h1>Ảnh đồ vật &amp; Bảo vệ hàng</h1>
              <p>AI ước lượng kích thước, trọng lượng quy đổi và kiểm tra quy định hàng cấm.</p>
            </div>
            <label className="photo-box">
              <input
                className="photo-input"
                type="file"
                accept="image/*"
                aria-label={vi.photo}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) {
                    void runAiEstimate(draft.itemCategory, file.name, file.size)
                  }
                }}
              />
              <Image
                className="parcel-demo-image"
                src="/parcel-box-demo.png"
                alt="Ảnh minh hoạ kiện hàng bằng hộp carton"
                width={700}
                height={525}
              />
              <span>
                <span className="photo-icon">
                  <Camera size={23} />
                </span>
                <strong>{draft.photoName || vi.photo}</strong>
                <small>
                  {estimating
                    ? 'Đang phân tích kích thước & kiểm tra an toàn bằng AI…'
                    : draft.photoName
                      ? 'Đã phân tích ảnh kiện hàng · bấm để thay ảnh khác'
                      : 'Ảnh minh hoạ · chọn ảnh từ thiết bị để AI phân tích'}
                </small>
              </span>
            </label>
            <div className="ai-card" style={{ marginTop: 12 }}>
              <strong>
                <Sparkles size={14} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 5 }} />
                Ước lượng bằng AI
              </strong>
              <p>{draft.estimatedSummary}</p>
            </div>
            <div style={{ marginTop: 10 }}>
              <Banner tone="success">{vi.weigh}</Banner>
              {draft.serviceMode !== 'HOME' && activeOriginLocker && (
                <div style={{ marginTop: 8 }}>
                  {(() => {
                    const neededCount =
                      draft.compartmentType === 'COLD'
                        ? activeOriginLocker.availableCounts.COLD
                        : activeOriginLocker.availableCounts[draft.parcelSize]
                    const labelNeeded =
                      draft.compartmentType === 'COLD'
                        ? 'khoang lạnh 2–8°C'
                        : `khoang cỡ ${draft.parcelSize}`
                    if (neededCount > 0) {
                      return (
                        <Banner tone="info">
                          Tủ <strong>{activeOriginLocker.name}</strong> hiện còn{' '}
                          <strong>{neededCount} {labelNeeded}</strong> trống sẵn sàng nhận hàng
                          {draft.preferredCellCode ? ` (đang giữ lựa chọn khoang ${draft.preferredCellCode})` : ''}.
                        </Banner>
                      )
                    }
                    const altLocker = senderCityLockers.find((l) =>
                      draft.compartmentType === 'COLD'
                        ? l.availableCounts.COLD > 0
                        : l.availableCounts[draft.parcelSize] > 0
                    )
                    return (
                      <Banner tone="warning">
                        Tủ {activeOriginLocker.name} tạm hết {labelNeeded} trống.{' '}
                        {altLocker ? (
                          <button
                            type="button"
                            className="chip"
                            style={{ marginLeft: 6 }}
                            onClick={() => updateDraft({ originLockerId: altLocker.id, preferredCellCode: '' })}
                          >
                            Đổi sang {altLocker.name}
                          </button>
                        ) : (
                          'Hệ thống sẽ tự nâng lên cỡ khoang lớn hơn còn trống.'
                        )}
                      </Banner>
                    )
                  })()}
                </div>
              )}
              <div style={{ marginTop: 8 }}>
                <Banner tone={draft.aiSafetyPassed ? 'ai' : 'error'}>{draft.aiSafetyNote}</Banner>
              </div>
            </div>

            {draft.serviceMode === 'INTERNATIONAL' && (
              <Card className="stack" style={{ marginTop: 12 }}>
                <Field
                  label="Mô tả hàng cho Tờ khai Hải quan (CN23 · Tiếng Anh)"
                  value={draft.intlItemEn}
                  onChange={(v) => {
                    updateDraft({ intlItemEn: v })
                    void runAiEstimate(draft.itemCategory, draft.photoName, undefined, v)
                  }}
                  placeholder="Ví dụ: Dried Coffee & Silk Scarf"
                  hint="Thử nhập từ bị cấm (vd: thịt, xúc xích, pin) để xem AI cảnh báo hải quan"
                />
              </Card>
            )}

            <Eyebrow>LOẠI HÀNG</Eyebrow>
            <div className="chip-row">
              {vi.types.map((type) => (
                <button
                  type="button"
                  key={type}
                  onClick={() => void runAiEstimate(type, draft.photoName)}
                  className={`chip ${draft.itemCategory === type ? 'active' : ''}`}
                  aria-pressed={draft.itemCategory === type}
                >
                  {type}
                </button>
              ))}
            </div>

            <Eyebrow>BẢO VỆ HÀNG ĐẶC BIỆT</Eyebrow>
            <Card className="stack">
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={draft.fragile}
                  onChange={(e) => updateDraft({ fragile: e.target.checked })}
                />
                <span>
                  <strong>
                    <ShieldAlert size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                    Hàng dễ vỡ · chống sốc (+{draft.serviceMode === 'INTERNATIONAL' ? '45.000' : '10.000'} đ)
                  </strong>
                  <small className="muted">Đóng gói chống va đập &amp; chụp ảnh đối soát nguyên vẹn trước/sau.</small>
                </span>
              </label>

              {draft.serviceMode === 'LOCKER' && (
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={draft.compartmentType === 'COLD'}
                    onChange={(e) =>
                      updateDraft({ compartmentType: e.target.checked ? 'COLD' : 'STANDARD' })
                    }
                  />
                  <span>
                    <strong>
                      <Snowflake size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                      Lưu ngăn mát tủ giữ nhiệt 2–8°C (+8.000 đ)
                    </strong>
                    <small className="muted">Dành cho thực phẩm, bánh kem, dược phẩm cần bảo quản lạnh tại tủ.</small>
                  </span>
                </label>
              )}

              {draft.serviceMode === 'HOME' && (
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={draft.coldChain}
                    onChange={(e) => updateDraft({ coldChain: e.target.checked })}
                  />
                  <span>
                    <strong>
                      <Snowflake size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                      Túi giữ lạnh 2–8°C khi giao tận nhà (+12.000 đ)
                    </strong>
                    <small className="muted">Bảo quản lạnh xuyên suốt quá trình shipper lấy &amp; giao hàng.</small>
                  </span>
                </label>
              )}

              {draft.serviceMode === 'INTERNATIONAL' && (
                <label className="check-line">
                  <input
                    type="checkbox"
                    checked={draft.exportPacking}
                    onChange={(e) => updateDraft({ exportPacking: e.target.checked })}
                  />
                  <span>
                    <strong>Đóng gói chuẩn xuất khẩu hàng không (+45.000 đ)</strong>
                    <small className="muted">Hub SmartLocker hút chân không &amp; gia cố thùng carton 5 lớp.</small>
                  </span>
                </label>
              )}
            </Card>

            <Card style={{ marginTop: 14 }}>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={draft.pledgeAccepted}
                  onChange={(e) => updateDraft({ pledgeAccepted: e.target.checked })}
                />
                <span>{vi.pledge}</span>
              </label>
            </Card>
            {step2Error && (
              <div style={{ marginTop: 10 }}>
                <Banner tone="error">{step2Error}</Banner>
              </div>
            )}
            {kidsNote}
            <PrimaryButton onClick={handleStep2Next} icon={<ArrowRight />}>
              {vi.calculate}
            </PrimaryButton>
          </div>
        </div>
        <StateControls />
      </MainShell>
    )
  }

  if (route === '/send/3') {
    const isIntl = draft.serviceMode === 'INTERNATIONAL'
    const payerReceiver = !isIntl && draft.payer === 'receiver'
    const breakdown = quote?.feeBreakdown ?? [
      { label: `Cỡ ${draft.parcelSize} · ${draft.estimatedWeightKg.toFixed(1).replace('.', ',')} kg`, amount: 15_000 },
      { label: 'Bảo hiểm · 0,5% giá trị', amount: 16_000 },
    ]
    const totalAmount = quote?.totalAmount ?? breakdown.reduce((s, i) => s + i.amount, 0)

    return (
      <MainShell role="sender">
        <div className={typeClass}>
          <Header title={`${vi.sender} · ${vi.send3}`} role="sender" step={3} backHref="/send/2" />
          <Stepper step={3} color={palette.sender} />
          <div className="main-screen">
            <div className="hero">
              <div className="eyebrow-top">BƯỚC 3 · {modeBadgeLabel.toUpperCase()}</div>
              <h1>{payerReceiver ? 'Người nhận trả phí' : 'Người gửi trả phí'}</h1>
              <p>{quote?.etaLabel ?? 'Kiểm tra chi tiết cước & phụ phí trước khi tạo đơn.'}</p>
            </div>

            {!isIntl && (
              <div className="mobile-tabs">
                <Link
                  href="/send/3"
                  className={!payerReceiver ? 'active' : ''}
                  onClick={() => updateDraft({ payer: 'sender' })}
                >
                  Người gửi trả
                </Link>
                <Link
                  href="/send/3?payer=receiver"
                  className={payerReceiver ? 'active' : ''}
                  onClick={() => updateDraft({ payer: 'receiver' })}
                >
                  Người nhận trả
                </Link>
              </div>
            )}

            <Card style={{ marginTop: 13 }}>
              <div className="eyebrow-top">CHI TIẾT CƯỚC &amp; PHỤ PHÍ</div>
              {breakdown.map((item) => (
                <div className="money-row" key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.amount.toLocaleString('vi-VN')} đ</strong>
                </div>
              ))}
              <div className="money-total">
                <span>{payerReceiver ? 'Tổng phí người nhận trả' : 'Tổng thanh toán'}</span>
                <strong>{totalAmount.toLocaleString('vi-VN')} đ</strong>
              </div>
            </Card>

            {payerReceiver ? (
              <div className="stack" style={{ marginTop: 12 }}>
                <Banner tone="success">Không cần thanh toán bây giờ.</Banner>
                <Banner tone="ai">
                  SMS gửi tới {draft.receiverPhone} kèm phí tạm tính và nút xác nhận.
                </Banner>
                <Banner tone={quote?.receiverCapExceeded ? 'error' : 'warning'}>
                  {quote?.receiverCapExceeded
                    ? `Tổng phí ${totalAmount.toLocaleString('vi-VN')} đ vượt hạn mức người nhận trả (${quote.maxReceiverPayVnd.toLocaleString('vi-VN')} đ). Vui lòng chuyển Người gửi trả.`
                    : `Hạn mức người nhận trả tối đa: ${(quote?.maxReceiverPayVnd ?? 50_000).toLocaleString('vi-VN')} đ.`}
                </Banner>
              </div>
            ) : (
              <Card className="stack" style={{ marginTop: 12 }}>
                <QR value={`smartlocker://pay/${draft.serviceMode}?amount=${totalAmount}`} />
                <div className="small muted" style={{ textAlign: 'center' }}>
                  Sẵn sàng xác nhận thanh toán {totalAmount.toLocaleString('vi-VN')} đ…
                </div>
                {isIntl && (
                  <div className="small muted" style={{ textAlign: 'center' }}>
                    Thuế nhập khẩu: {draft.intlTaxTerm === 'DDP' ? 'DDP (Người gửi trả trọn gói)' : 'DDU (Người nhận đóng thuế tại nước đến)'}
                  </div>
                )}
              </Card>
            )}

            <Eyebrow>{vi.sections.payment}</Eyebrow>
            <div className="chip-row payment-chip-row">
              {payments.map((p, i) => (
                <button
                  type="button"
                  className={`chip ${draft.paymentMethod === p ? 'active' : ''}`}
                  key={p}
                  onClick={() => updateDraft({ paymentMethod: p })}
                  aria-pressed={draft.paymentMethod === p}
                >
                  {i === 0 ? (
                    <Icons.ScanLine size={13} />
                  ) : i === 1 ? (
                    <WalletCards size={13} />
                  ) : i === 2 ? (
                    <CreditCard size={13} />
                  ) : (
                    <Package size={13} />
                  )}{' '}
                  {p}
                </button>
              ))}
            </div>

            <Card className="stack" style={{ marginTop: 12 }}>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={draft.escrowEnabled}
                  onChange={(event) => updateDraft({ escrowEnabled: event.target.checked })}
                />
                <span>
                  <strong>Bàn giao có điều kiện (Escrow)</strong>
                  <small className="muted">
                    Tiền được giữ an toàn, chỉ chuyển sau khi người nhận xác nhận hàng nguyên vẹn.
                  </small>
                </span>
              </label>
            </Card>

            {submitError && (
              <div style={{ marginTop: 10 }}>
                <Banner tone="error">{submitError}</Banner>
              </div>
            )}

            {kidsNote}
            <PrimaryButton
              onClick={() => void handleCreateOrder()}
              disabled={submitting || Boolean(quote?.receiverCapExceeded)}
            >
              {submitting
                ? 'Đang tạo đơn hàng…'
                : payerReceiver
                  ? 'Tạo đơn & gửi thông báo'
                  : `Thanh toán ${totalAmount.toLocaleString('vi-VN')} đ & tạo mã`}
            </PrimaryButton>
          </div>
        </div>
        <StateControls />
      </MainShell>
    )
  }

  // /send/done
  const order = doneOrderData?.order
  const orderCode = order?.code ?? orderIdParam
  const expired = qrOverride ? qrOverride.expired : params.get('expired') === '1'
  const qrValue = qrOverride?.token || order?.dropQrToken || `smartlocker://drop/${orderCode}`
  const orderMode = order?.serviceMode ?? 'LOCKER'
  const detail = order?.serviceDetail ?? null
  const isPickupAtLockerForReceiver =
    orderMode === 'LOCKER' || (orderMode === 'HOME' && detail?.homeDirection === 'PICKUP_TO_LOCKER')

  const securityLabel =
    order?.securityLevel === 3
      ? 'Cấp 3 · Trên 5 triệu (CCCD bắt buộc)'
      : order?.securityLevel === 1
        ? 'Cấp 1 · Dưới 1 triệu'
        : vi.security

  return (
    <MainShell role="sender">
      <div className={typeClass}>
        <Header title={`${vi.sender} · ${vi.done}`} role="sender" backHref="/send/3" />
        <div className="main-screen">
          <Banner tone={expired ? 'warning' : 'success'}>
            {expired
              ? 'Mã đã hết hạn'
              : orderMode === 'HOME'
                ? `Đơn Tận nhà #${orderCode} đã đặt lịch Shipper (${String(detail?.homeTimeSlot ?? 'Chiều')})`
                : orderMode === 'INTERNATIONAL'
                  ? `Đơn Quốc tế #${orderCode} (${String(detail?.airWaybill ?? 'AWB')}) đã giữ ngăn thu gom ${order?.assignedCellCode ?? 'B2'}`
                  : `Đơn #${orderCode} đã tạo · đã giữ ngăn ${order?.assignedCellCode ?? 'B2'} tại ${order?.originLockerName ?? 'Sunrise A12'}`}
          </Banner>
          <div className="hero-center" style={{ marginTop: 22 }}>
            <div className={expired ? 'expired-qr' : ''}>
              <QR size="large" value={qrValue} label={`Mã QR đơn gửi ${orderCode}`} />
            </div>
          </div>
          <div className="stack" style={{ marginTop: 17 }}>
            <div className="right">
              <Pill tone={orderMode === 'INTERNATIONAL' ? 'gold' : orderMode === 'HOME' ? 'green' : 'blue'}>
                {orderMode === 'INTERNATIONAL'
                  ? `Quốc tế · ${String(detail?.countryName ?? 'Nhật Bản')}`
                  : orderMode === 'HOME'
                    ? detail?.homeDirection === 'PICKUP_TO_LOCKER'
                      ? 'Lấy tận nhà → Đưa vào tủ'
                      : 'Lấy & Giao tận nhà'
                    : securityLabel}
              </Pill>
            </div>
            <Card>
              <SummaryRow label="Mã đơn" value={`#${orderCode}`} />
              {orderMode === 'INTERNATIONAL' && detail?.airWaybill ? (
                <SummaryRow label="Mã vận đơn bay (AWB)" value={String(detail.airWaybill)} />
              ) : null}
              {orderMode === 'HOME' && detail?.homeTimeSlot ? (
                <SummaryRow label="Khung giờ Shipper" value={String(detail.homeTimeSlot)} />
              ) : null}
              <SummaryRow
                label="Người trả phí"
                value={order?.payer === 'receiver' ? 'Người nhận' : 'Người gửi'}
              />
              <SummaryRow
                label="Tổng phí"
                value={`${(order?.totalAmount ?? 31_000).toLocaleString('vi-VN')} đ`}
              />
              <SummaryRow
                label={orderMode === 'INTERNATIONAL' ? 'Tủ thu gom xuất khẩu' : 'Tủ & ngăn liên kết'}
                value={`${order?.originLockerName ?? 'Sunrise A12'} · ngăn ${order?.assignedCellCode ?? 'B2'}`}
              />
              <SummaryRow label="Dự kiến" value={order?.estimatedDeliveryLabel ?? '48 giờ'} />
              {isPickupAtLockerForReceiver && order?.receiverOtpDemo && (
                <SummaryRow label="OTP người nhận (mô phỏng)" value={order.receiverOtpDemo} />
              )}
            </Card>

            {orderMode !== 'HOME' && !expired && (
              droppedInLocker ? (
                <Banner tone="success">
                  Cảm biến tủ đã xác nhận: Khoang {order?.assignedCellCode ?? 'B2'} đã đóng &amp; niêm phong kiện hàng!
                </Banner>
              ) : (
                <button
                  type="button"
                  className="chip"
                  style={{ width: '100%', justifyContent: 'center', minHeight: 42, fontWeight: 700 }}
                  onClick={async () => {
                    const res = await apiRequest('/api/hardware', {
                      method: 'POST',
                      body: {
                        event: 'DROP_OFF_CLOSED',
                        lockerId: draft.originLockerId || 'sunrise',
                        cellCode: order?.assignedCellCode ?? 'B2',
                        orderCode,
                        measuredWeightKg: draft.estimatedWeightKg,
                      },
                    })
                    if (res.ok) {
                      setDroppedInLocker(true)
                      await mutateDoneOrder()
                    }
                  }}
                >
                  Mô phỏng tại tủ: Quét QR bỏ đồ &amp; Đóng cửa khoang {order?.assignedCellCode ?? 'B2'}
                </button>
              )
            )}

            <Link href={`/orders/${orderCode}`} className="edit-order-link">
              <Package size={15} />
              <span>Theo dõi hành trình trực tiếp đơn #{orderCode}</span>
              <ChevronRight size={15} />
            </Link>

            {isPickupAtLockerForReceiver ? (
              <Link href={`/receive?orderId=${encodeURIComponent(orderCode)}`} className="edit-order-link">
                <QrCode size={15} />
                <span>Mở luồng người nhận / Đổi sang giao tận nhà</span>
                <ChevronRight size={15} />
              </Link>
            ) : (
              <Link href={`/track?order=${encodeURIComponent(orderCode)}`} className="edit-order-link">
                <ScanLine size={15} />
                <span>Tra cứu vận đơn (chia sẻ cho người nhận)</span>
                <ChevronRight size={15} />
              </Link>
            )}

            <Link href="/send/1" className="edit-order-link">
              <ArrowLeft size={15} />
              <span>Tạo đơn hàng mới</span>
              <ChevronRight size={15} />
            </Link>

            <div className="notice">
              {orderMode === 'HOME'
                ? 'Đưa mã QR này cho Shipper quét khi tới lấy hàng để niêm phong & chụp ảnh đối soát.'
                : orderMode === 'INTERNATIONAL'
                  ? 'Ra tủ SmartLocker quét mã bỏ hàng 24/7. Hub xuất khẩu sẽ tự nhận, đóng gói chuẩn hàng không và thông quan CN23.'
                  : 'Ra tủ quét mã này để mở ngăn bỏ đồ. Mã dùng một lần, tự hết hạn.'}
            </div>
            {expired && (
              <PrimaryButton
                onClick={() => void handleRegenerateQr(orderCode)}
                disabled={regeneratingQr}
              >
                {regeneratingQr ? 'Đang tạo mã mới…' : 'Tạo mã mới'}
              </PrimaryButton>
            )}
          </div>
        </div>
      </div>
      <StateControls />
    </MainShell>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
