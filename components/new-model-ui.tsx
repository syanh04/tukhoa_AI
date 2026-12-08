'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleAlert, WifiOff } from 'lucide-react'

export type DemoState = 'ready' | 'valid' | 'loading' | 'error' | 'empty' | 'offline' | 'locked'

export function useCountdown(initialSeconds: number) {
  const [remaining, setRemaining] = useState(initialSeconds)
  useEffect(() => {
    if (remaining <= 0) return
    const timer = window.setTimeout(() => setRemaining(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [remaining])
  return { remaining, reset: () => setRemaining(initialSeconds) }
}

export function FlowFrame({
  children,
  title,
  mode = 'phone',
  accent = 'sender',
  backHref,
  state = 'ready',
  largeType = false,
  childrenMode = false,
}: {
  children: ReactNode
  title: string
  mode?: 'phone' | 'kiosk'
  accent?: 'sender' | 'receiver' | 'kiosk' | 'vip'
  backHref?: string
  state?: DemoState
  largeType?: boolean
  childrenMode?: boolean
}) {
  return <main className={['new-flow', `new-flow--${mode}`, `new-flow--${accent}`, largeType && 'new-flow--large', childrenMode && 'new-flow--children'].filter(Boolean).join(' ')} data-state={state}>
    <div className="new-flow__container">
      <header className="new-flow__header">
        {backHref ? <Link className="new-flow__back" href={backHref} aria-label="Quay lại"><ArrowLeft aria-hidden="true" /></Link> : <span className="new-flow__brand-mark" aria-hidden="true">S</span>}
        <div className="new-flow__brand"><strong>SmartLocker <span>AI</span></strong><small>{mode === 'kiosk' ? 'SUNRISE A12 · TỦ THÔNG MINH' : 'GỬI NHẬN THÔNG MINH'}</small></div>
        <h1 className="new-flow__route-title">{title}</h1>
      </header>
      {state !== 'ready' && <DemoStateNotice state={state} />}
      {children}
      <footer className="new-flow__footer"><span>SmartLocker AI</span><span>Dữ liệu minh hoạ</span></footer>
    </div>
  </main>
}

export function DemoStateNotice({ state }: { state: DemoState }) {
  const content: Record<DemoState, { label: string; icon: ReactNode }> = {
    ready: { label: '', icon: null },
    valid: { label: 'Thông tin hợp lệ · Có thể tiếp tục.', icon: <Check aria-hidden="true" /> },
    loading: { label: 'Đang tải dữ liệu minh hoạ…', icon: <span className="new-spinner" aria-hidden="true" /> },
    error: { label: 'Không thể hoàn tất lúc này. Vui lòng kiểm tra thông tin.', icon: <CircleAlert aria-hidden="true" /> },
    empty: { label: 'Chưa có dữ liệu để hiển thị.', icon: <CircleAlert aria-hidden="true" /> },
    offline: { label: 'Đang mất kết nối. Vui lòng thử lại khi có mạng.', icon: <WifiOff aria-hidden="true" /> },
    locked: { label: 'Bạn đã nhập sai nhiều lần. Thử lại sau 15 phút.', icon: <CircleAlert aria-hidden="true" /> },
  }
  const item = content[state]
  return <div className={`new-state new-state--${state}`} role={state === 'error' || state === 'offline' || state === 'locked' ? 'alert' : 'status'} aria-live="polite">{item.icon}<span>{item.label}</span></div>
}

export function TextField({
  label,
  id,
  type = 'text',
  placeholder,
  value,
  onChange,
  invalid,
  hint,
  trailing,
  inputMode,
  autoComplete,
  readOnly = false,
}: {
  label: string
  id: string
  type?: string
  placeholder?: string
  value?: string
  onChange?: (value: string) => void
  invalid?: boolean
  hint?: string
  trailing?: ReactNode
  inputMode?: 'text' | 'numeric' | 'tel' | 'email' | 'decimal'
  autoComplete?: string
  readOnly?: boolean
}) {
  return <label className="new-field" htmlFor={id}>
    <span className="new-field__label">{label}</span>
    <span className={`new-field__control ${invalid ? 'is-invalid' : ''}`}>
      <input id={id} aria-label={label} aria-invalid={invalid || undefined} type={type} placeholder={placeholder} value={value} onChange={event => onChange?.(event.target.value)} inputMode={inputMode} autoComplete={autoComplete} readOnly={readOnly} />
      {trailing}
    </span>
    {hint && <small className={invalid ? 'new-field__hint is-invalid' : 'new-field__hint'}>{hint}</small>}
  </label>
}

export function PrimaryAction({ children, href, onClick, disabled, icon = true }: { children: ReactNode; href?: string; onClick?: () => void; disabled?: boolean; icon?: boolean }) {
  const content = <>{children}{icon && <ArrowRight aria-hidden="true" />}</>
  if (href) return <Link className="new-action" href={href} aria-disabled={disabled || undefined}>{content}</Link>
  return <button className="new-action" type="button" onClick={onClick} disabled={disabled}>{content}</button>
}

export function SecondaryAction({ children, href, onClick, type = 'button' }: { children: ReactNode; href?: string; onClick?: () => void; type?: 'button' | 'submit' }) {
  if (href) return <Link className="new-action new-action--secondary" href={href}>{children}</Link>
  return <button className="new-action new-action--secondary" type={type} onClick={onClick}>{children}</button>
}

export function OtpBoxes({ value, onChange, size = 'normal' }: { value: string; onChange: (value: string) => void; size?: 'normal' | 'large' }) {
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? '')
  function update(index: number, raw: string) {
    const pasted = raw.replace(/\D/g, '').slice(0, 6)
    const next = [...digits]
    if (pasted.length > 1) {
      pasted.split('').forEach((digit, offset) => { if (index + offset < 6) next[index + offset] = digit })
    } else {
      next[index] = pasted
    }
    onChange(next.join(''))
    const nextIndex = Math.min(index + Math.max(1, pasted.length), 5)
    requestAnimationFrame(() => document.getElementById(`flow-otp-${nextIndex}`)?.focus())
  }
  return <div className={`new-otp new-otp--${size}`} role="group" aria-label="Mã xác thực gồm 6 chữ số">{digits.map((digit, index) => <input key={index} id={`flow-otp-${index}`} aria-label={`Chữ số ${index + 1} trong mã xác thực`} inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} maxLength={6} value={digit} onChange={event => update(index, event.target.value)} onKeyDown={event => {
    if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault()
    if (event.key === 'Backspace' && !digits[index] && index > 0) document.getElementById(`flow-otp-${index - 1}`)?.focus()
  }} />)}</div>
}
