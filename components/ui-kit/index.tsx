'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Bell, Box, Check, CircleAlert, CloudOff, Download, DoorOpen, Fingerprint, Package, QrCode, ScanLine, ShieldCheck, Smartphone, Upload, Wifi } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

export const palette = { sender: '#185FA5', receiver: '#534AB7', kiosk: '#0F6E56', vip: '#BA7517', ai: '#F59E0B', ink: '#0F1B2D' } as const;
export function BrandMark() { return <div className="brand-mark"><DoorOpen size={19} strokeWidth={2.3} aria-hidden="true" /><span>smartlocker<span className="brand-ai">.ai</span></span></div>; }
export function Header({ title, role = 'sender', step, backHref = '/' }: { title: string; role?: keyof typeof palette; step?: number; backHref?: string }) { const color = palette[role]; return <header className="app-header" style={{ '--header-accent': color } as CSSProperties}><Link href={backHref} className="header-back" aria-label="Quay lại bước trước"><ArrowLeft size={19} aria-hidden="true" /></Link><Link href="/" className="header-home">Trang chủ</Link><div className="header-brand"><span className="header-brand-icon"><DoorOpen size={17} aria-hidden="true" /></span><div className="header-brand-copy"><div className="header-kicker">SMARTLOCKER AI</div><div className="header-title">{title}</div></div></div>{step ? <span className="header-step" aria-label={`Bước ${step} trên 3`}>{step}<span> / 3</span></span> : <span className="header-mark" aria-label="Được bảo mật"><ShieldCheck size={18} /><small>An toàn</small></span>}</header>; }
export function Stepper({ step = 1, color = palette.sender }: { step?: number; color?: string }) { return <div className="stepper" aria-label={`Bước ${step} trên 3`}>{[1,2,3].map(n => <span key={n} className={n <= step ? 'step-active' : ''} style={n <= step ? { backgroundColor: color } : undefined} />)}</div>; }
export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) { return <section className={`card ${className}`} style={style}>{children}</section>; }
export function Eyebrow({ children, right }: { children: ReactNode; right?: ReactNode }) { return <div className="eyebrow-row"><h2 className="eyebrow">{children}</h2>{right}</div>; }
export function Pill({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue'|'green'|'gold'|'pink'|'red'|'gray' }) { return <span className={`pill pill-${tone}`}>{children}</span>; }
export function Banner({ children, tone = 'info', icon }: { children: ReactNode; tone?: 'info'|'success'|'warning'|'error'|'ai'|'offline'; icon?: ReactNode }) { const Icon = tone === 'offline' ? CloudOff : tone === 'success' ? Check : tone === 'error' ? CircleAlert : tone === 'ai' ? Bell : ShieldCheck; return <div className={`banner banner-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{icon || <Icon size={18} />}<span>{children}</span></div>; }

export function PrimaryButton({
  children,
  href,
  onClick,
  disabled = false,
  type = 'button',
  color = palette.sender,
  icon,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  color?: string;
  icon?: ReactNode;
}) {
  const isRoleColor = color === palette.sender || color === palette.receiver;
  const style: CSSProperties = {
    backgroundColor: isRoleColor ? '#F59E0B' : color,
    color: isRoleColor ? '#0F1B2D' : '#FFFFFF',
    ...(disabled ? { opacity: 0.65, cursor: 'not-allowed' } : {}),
  };

  if (onClick || !href) {
    return (
      <button type={type} className="primary-button" style={style} onClick={onClick} disabled={disabled}>
        {children}
        {icon || <ArrowRight size={18} />}
      </button>
    );
  }

  return (
    <Link href={href} className="primary-button" style={style}>
      {children}
      {icon || <ArrowRight size={18} />}
    </Link>
  );
}

export function Field({
  label,
  value = '',
  onChange,
  state = 'normal',
  hint,
  placeholder,
  inputMode,
}: {
  label: string;
  value?: string;
  onChange?: (next: string) => void;
  state?: 'normal' | 'valid' | 'error';
  hint?: string;
  placeholder?: string;
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {onChange ? (
        <input
          aria-label={label}
          aria-invalid={state === 'error' || undefined}
          inputMode={inputMode}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder || label}
          className={`field-input field-${state}`}
        />
      ) : (
        <input
          aria-label={label}
          aria-invalid={state === 'error' || undefined}
          inputMode={inputMode}
          defaultValue={value}
          placeholder={placeholder || label}
          className={`field-input field-${state}`}
        />
      )}
      {hint && (
        <small className={`field-hint ${state === 'error' ? 'hint-error' : state === 'valid' ? 'hint-valid' : ''}`}>
          {state === 'valid' ? '✓ ' : ''}
          {hint}
        </small>
      )}
    </label>
  );
}

export function Choice({ icon, title, description, selected = false, disabled = false, onSelect }: { icon?: ReactNode; title: string; description: string; selected?: boolean; disabled?: boolean; onSelect?: () => void }) { return <button type="button" className={`choice ${selected ? 'choice-selected' : ''} ${disabled ? 'choice-disabled' : ''}`} aria-pressed={selected} disabled={disabled} onClick={onSelect}>{icon && <span className="choice-icon">{icon}</span>}<span className="choice-copy"><strong>{title}</strong><small>{description}</small></span><span className="radio-dot">{selected && <span />}</span></button>; }

export function QR({ size = 'normal', label = 'Mã QR SmartLocker', value }: { size?: 'small'|'normal'|'large'; label?: string; value?: string }) {
  const px = size === 'large' ? 128 : size === 'small' ? 56 : 92;
  return (
    <div className={`qr qr-${size}`} role="img" aria-label={label}>
      {value ? (
        <QRCodeSVG value={value} size={px} level="M" />
      ) : (
        <QrCode size={size === 'large' ? 76 : size === 'small' ? 32 : 54} strokeWidth={1.8} />
      )}
      <span>SMART LOCKER</span>
    </div>
  );
}

export function OTPBoxes({ locked = false }: { locked?: boolean }) { return <div className={`otp-row ${locked ? 'otp-error' : ''}`} aria-label="Mã OTP gồm 6 số">{Array.from({length:6}, (_,i) => <input key={i} aria-label={`Chữ số OTP thứ ${i+1}`} inputMode="numeric" maxLength={1} defaultValue={locked ? '' : ['4','8','2','9','1','3'][i]} />)}</div>; }
export function MainShell({ children, role = 'sender', wide = false }: { children: ReactNode; role?: 'sender'|'receiver'|'kiosk'|'vip'; wide?: boolean }) { return <main className={`page-shell ${wide ? 'page-wide' : ''}`} data-role={role}><div className="ambient" /><div className="page-content">{children}</div></main>; }
export function StateControls() { const [state, setState] = useState<string | null>(null); const choices = [{ id: 'loading', label: 'Tải', copy: 'Đang tải thông tin' }, { id: 'empty', label: 'Rỗng', copy: 'Chưa có dữ liệu để hiển thị' }, { id: 'error', label: 'Lỗi', copy: 'Không thể tải thông tin lúc này' }, { id: 'offline', label: 'Mạng', copy: 'Mất kết nối · dữ liệu có thể chưa được đồng bộ' }]; return <div className="state-preview"><div className="state-controls" aria-label="Trạng thái xem trước">{choices.map(choice => <button key={choice.id} aria-label={`Hiển thị trạng thái ${choice.copy}`} aria-pressed={state === choice.id} onClick={() => setState(state === choice.id ? null : choice.id)}>{choice.label}</button>)}</div>{state && <div className="state-sample" role={state === 'error' ? 'alert' : 'status'}>{state === 'loading' ? <><span className="skeleton-line"/><span className="skeleton-line short"/></> : choices.find(choice => choice.id === state)?.copy}</div>}</div>; }
export function StatusDot({ online = true }: { online?: boolean }) { return <span className={`status-dot ${online ? 'is-online' : ''}`}><Wifi size={13} />{online ? 'Đã đồng bộ' : 'Mất kết nối'}</span>; }
export const Icons = { Upload, Download, Box, ScanLine, Fingerprint, Smartphone, Wifi, ArrowLeft, ArrowRight, Bell, CloudOff };
