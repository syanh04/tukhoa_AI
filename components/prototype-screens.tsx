'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { ExpandableMap } from '@/components/interactive-map';
import type { LockersData, TrackingData } from '@/lib/server/lockers';
import { apiRequest, swrJsonFetcher } from '@/lib/api';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, Box, Check, CircleAlert, Copy, Home, Leaf, ListOrdered, LockKeyhole, MapPin, Play, ShieldAlert, Snowflake, Sparkles, Thermometer, Truck, Users, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { Header, MainShell } from '@/components/ui-kit';

const fallbackTemperature = [
  { time: '08:00', degrees: 4.2 }, { time: '09:00', degrees: 4.1 }, { time: '10:00', degrees: 4.4 },
  { time: '11:00', degrees: 4.3 }, { time: '12:00', degrees: 4.6 }, { time: '13:00', degrees: 4.4 },
];
const chartConfig = { degrees: { label: 'Nhiệt độ', color: '#0F6E56' } } satisfies ChartConfig;

type TabName = 'home' | 'orders' | 'lockers' | 'settings';
export function PrototypeBottomTabs({ active = 'home' }: { active?: TabName }) {
  const tabs = [
    { id: 'home' as const, href: '/', label: 'Trang chủ', icon: Home },
    { id: 'orders' as const, href: '/orders/TL-2057', label: 'Đơn của tôi', icon: ListOrdered },
    { id: 'lockers' as const, href: '/lockers', label: 'Tủ gần đây', icon: MapPin },
    { id: 'settings' as const, href: '/settings/security', label: 'Cài đặt', icon: LockKeyhole },
  ];
  return <nav className="prototype-tabs" aria-label="Điều hướng chính">{tabs.map(({ id, href, label, icon: Icon }) => <Link className={`prototype-tab ${active === id ? 'is-active' : ''}`} key={id} href={href} aria-current={active === id ? 'page' : undefined}><Icon size={19} aria-hidden="true"/><span>{label}</span>{active === id && <i aria-hidden="true"/>}</Link>)}</nav>;
}

function PrototypeFrame({ title, kicker, children, role = 'sender', active = 'home', largeClass = '' }: { title: string; kicker: string; children: React.ReactNode; role?: 'sender'|'receiver'|'kiosk'|'vip'; active?: TabName; largeClass?: string }) {
  return <MainShell role={role}><Header title={title} role={role}/><div className={`prototype-page ${largeClass}`}><div className="prototype-kicker">{kicker}</div>{children}<PrototypeBottomTabs active={active}/></div></MainShell>;
}
function FeatureTitle({ title, subtitle }: { title: string; subtitle: string }) { return <div className="prototype-title"><h1>{title}</h1><p>{subtitle}</p></div>; }
function SectionLabel({ children }: { children: React.ReactNode }) { return <h2 className="prototype-section-label">{children}</h2>; }
function PrimaryAction({ children, onClick, type = 'button', disabled = false }: { children: React.ReactNode; onClick?: () => void; type?: 'button'|'submit'; disabled?: boolean }) { return <button className="prototype-primary" type={type} onClick={onClick} disabled={disabled}>{children}<ArrowRight size={18} aria-hidden="true"/></button>; }
function DemoNote({ children }: { children: React.ReactNode }) { return <p className="prototype-note"><CircleAlert size={16} aria-hidden="true"/>{children}</p>; }
function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) { return <section className={`prototype-card ${className}`}>{children}</section>; }

function ErrorForm() {
  return <PrototypeFrame title="Người gửi · Thông tin" kicker="MÀN HÌNH 03 · KIỂM TRA BIỂU MẪU">
    <FeatureTitle title="Kiểm tra thông tin" subtitle="Các trường chưa hợp lệ cần được sửa trước khi tiếp tục."/>
    <Card className="prototype-stack">
      <label className="prototype-field">Họ và tên<input aria-invalid="true" defaultValue="An"/><small>Nhập đầy đủ họ và tên (ít nhất 2 từ)</small></label>
      <label className="prototype-field">Số điện thoại<input aria-invalid="true" inputMode="tel" defaultValue="0123 456 789"/><small>Đầu số không phải di động Việt Nam</small></label>
      <label className="prototype-field">Số CCCD<input aria-invalid="true" inputMode="numeric" defaultValue="0790980012"/><small>CCCD gồm đúng 12 số (đang 10)</small></label>
      <label className="prototype-field">Tỉnh / thành phố<select aria-invalid="true" defaultValue=""><option value="">Chọn tỉnh / thành phố</option><option>TP. Hồ Chí Minh</option></select><small>Bắt buộc</small></label>
      <label className="prototype-field">Phường / xã<select aria-invalid="true" defaultValue=""><option value="">Chọn phường / xã</option><option>Phường Bến Nghé</option></select><small>Bắt buộc</small></label>
      <DemoNote>Số CMND 9 số cũ bị từ chối theo quy định định danh.</DemoNote>
    </Card>
    <Link className="prototype-secondary-link" href="/send/1">Quay lại thông tin người gửi</Link>
  </PrototypeFrame>;
}

type LockerResponse = LockersData;

function LockerPicker({ initialData }: { initialData?: LockersData }) {
  const [cityFilter, setCityFilter] = useState<string>('Thành phố Hồ Chí Minh');
  const [sizeFilter, setSizeFilter] = useState<'ALL' | 'S' | 'M' | 'L' | 'COLD'>('ALL');
  const [confirmed, setConfirmed] = useState(false);

  const endpoint =
    cityFilter === 'ALL'
      ? '/api/lockers'
      : `/api/lockers?city=${encodeURIComponent(cityFilter)}`;

  const { data, error, isLoading, mutate } = useSWR<LockerResponse>(
    endpoint,
    swrJsonFetcher,
    {
      fallbackData: cityFilter === 'Thành phố Hồ Chí Minh' ? undefined : initialData,
      refreshInterval: 10000,
      revalidateOnFocus: true,
    }
  );

  const lockers = data?.lockers ?? [];
  const selected = lockers.find((locker) => locker.selected) ?? lockers[0];

  async function selectLocker(lockerId: string) {
    const res = await apiRequest<LockerResponse>('/api/lockers', {
      method: 'POST',
      body: { lockerId, city: cityFilter },
    });
    if (!res.ok) return;
    await mutate(res.data, false);
    setConfirmed(false);
  }

  function changeCity(nextCity: string) {
    setCityFilter(nextCity);
    setConfirmed(false);
  }

  const visibleCells = (selected?.cells ?? []).filter((c) => {
    if (sizeFilter === 'ALL') return true;
    if (sizeFilter === 'COLD') return c.compartmentType === 'COLD';
    return c.compartmentType === 'STANDARD' && c.size === sizeFilter;
  });

  return (
    <PrototypeFrame title="Tủ gần đây" kicker="MÀN HÌNH 12 · BẢN ĐỒ & KHOANG TRỐNG THỜI GIAN THỰC" active="lockers">
      <FeatureTitle
        title="Chọn trạm tủ & xem khoang trống"
        subtitle="Chuyển khu vực để bản đồ tự nhảy tới TP.HCM, Hà Nội hoặc Đà Nẵng và xem khoang trống thực tế."
      />

      <div className="chip-row" style={{ marginBottom: 12 }}>
        {[
          ['Thành phố Hồ Chí Minh', 'TP. Hồ Chí Minh'],
          ['Hà Nội', 'Hà Nội'],
          ['Đà Nẵng', 'Đà Nẵng'],
          ['ALL', 'Tất cả vùng'],
        ].map(([val, label]) => (
          <button
            type="button"
            key={val}
            className={`chip ${cityFilter === val ? 'active' : ''}`}
            onClick={() => changeCity(val)}
          >
            {label}
          </button>
        ))}
      </div>

      <ExpandableMap
        title={`Bản đồ trạm tủ · ${cityFilter === 'ALL' ? 'Toàn quốc' : cityFilter}`}
        points={lockers.map((locker) => ({
          id: locker.id,
          name: locker.name,
          lat: locker.lat,
          lng: locker.lng,
          badge: locker.available,
          address: locker.address,
        }))}
        selectedId={selected?.id}
        onSelect={(lockerId) => void selectLocker(lockerId)}
      />
      <div className="map-source-note">
        Bản đồ OpenStreetMap toạ độ thực · chạm khu vực hoặc ghim tủ để bay tới vị trí tương ứng.
      </div>

      {isLoading && !data && <p className="prototype-muted" role="status">Đang tải danh sách trạm tủ…</p>}
      {error && <p className="prototype-error" role="alert">Không tải được dữ liệu tủ. Vui lòng thử tải lại trang.</p>}

      {selected && (
        <Card className="prototype-stack">
          <div className="selected-locker-summary" style={{ margin: 0 }} aria-live="polite">
            <MapPin size={16} />
            <span>
              <strong>{selected.name}</strong>
              <small>{selected.address}</small>
            </span>
            <b>{selected.availableCounts.totalAvailable}/{selected.availableCounts.totalCells} trống</b>
          </div>

          <div className="chip-row">
            {([
              ['ALL', `Tất cả (${selected.availableCounts.totalAvailable} trống)`],
              ['S', `Cỡ S (${selected.availableCounts.S})`],
              ['M', `Cỡ M (${selected.availableCounts.M})`],
              ['L', `Cỡ L (${selected.availableCounts.L})`],
              ['COLD', `Lạnh 2–8°C (${selected.availableCounts.COLD})`],
            ] as const).map(([key, label]) => (
              <button
                type="button"
                key={key}
                className={`chip ${sizeFilter === key ? 'active' : ''}`}
                onClick={() => setSizeFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="locker-grid">
            {visibleCells.map((cell) => (
              <div
                key={cell.id}
                className="locker-cell"
                data-state={cell.state}
                title={`Khoang ${cell.code} · Cỡ ${cell.size}${cell.compartmentType === 'COLD' ? ' (Lạnh)' : ''} · ${cell.state}`}
              >
                {cell.code}
              </div>
            ))}
          </div>
          <div className="legend">
            <span><i />Trống ({selected.availableCounts.totalAvailable})</span>
            <span><i className="gold" />Có hàng / Đang giữ</span>
            <span><i className="red" />Bảo trì / Lỗi</span>
          </div>
        </Card>
      )}

      <SectionLabel>Danh sách trạm tủ ({lockers.length})</SectionLabel>
      <div className="prototype-stack">
        {lockers.map((locker) => (
          <button
            key={locker.id}
            type="button"
            className={`locker-choice ${selected?.id === locker.id ? 'is-selected' : ''}`}
            onClick={() => void selectLocker(locker.id)}
            aria-pressed={selected?.id === locker.id}
          >
            <span className="locker-choice-head">
              <strong>{locker.name}</strong>
              {locker.recommended && <span className="prototype-badge">Gợi ý</span>}
            </span>
            <span className="locker-address">
              <MapPin size={14} />
              {locker.distance} · {locker.address}
            </span>
            <span className="locker-availability">
              Khoang trống <b>{locker.available}</b>
            </span>
            <span className="occupancy-track" aria-label={`Đang sử dụng ${locker.occupancy}%`}>
              <i style={{ width: `${locker.occupancy}%` }} />
            </span>
          </button>
        ))}
      </div>

      {confirmed && selected && (
        <p className="prototype-success" role="status">
          <Check size={16} />
          Đã chọn {selected.name} ({selected.city}) làm trạm tủ gửi/nhận mặc định.
        </p>
      )}
      {selected && (
        <PrimaryAction onClick={() => setConfirmed(true)}>
          Xác nhận dùng trạm {selected.name}
        </PrimaryAction>
      )}
      <DemoNote>
        Số lượng khoang trống cập nhật tức thì theo từng đơn đặt mới và tín hiệu đóng/mở cửa từ phần cứng tủ.
      </DemoNote>
    </PrototypeFrame>
  );
}

function DuressSettings() {
  const { data, mutate } = useSWR<{ enabled: boolean; hasNormalPin: boolean; hasDuressPin: boolean }>('/api/security/duress', swrJsonFetcher);
  const [normalPin, setNormalPin] = useState('');
  const [duressPin, setDuressPin] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (data) setEnabled(data.enabled);
  }, [data]);

  async function saveSettings() {
    setBusy(true);
    setError('');
    setSaved(false);
    const res = await apiRequest<{ ok: boolean; enabled: boolean; hasNormalPin: boolean; hasDuressPin: boolean }>('/api/security/duress', {
      method: 'PUT',
      body: { normalPin, duressPin, enabled },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNormalPin('');
    setDuressPin('');
    setSaved(true);
    await mutate(res.data, false);
  }

  return <PrototypeFrame title="Cài đặt · Bảo mật" kicker="MÀN HÌNH 13 · CHẾ ĐỘ ÉP BUỘC" active="settings">
    <FeatureTitle title="Mã an toàn" subtitle="Thiết lập hai mã PIN bảo mật (mã hoá lưu trên máy chủ)."/>
    <Card className="prototype-alert-card"><ShieldAlert size={20}/><div><strong>Chế độ Ép buộc (Duress PIN)</strong><p>Nhập mã đặc biệt: tủ vẫn mở bình thường nhưng âm thầm ghi cảnh báo khẩn cấp cho bảo vệ và hotline.</p></div></Card>
    <Card className="prototype-stack">
      <label className="prototype-field">Mã PIN thông thường<input inputMode="numeric" type="password" maxLength={6} placeholder={data?.hasNormalPin ? 'Đã thiết lập (nhập để đổi)' : '6 chữ số'} value={normalPin} onChange={e => setNormalPin(e.target.value.replace(/\D/g, '').slice(0, 6))}/></label>
      <label className="prototype-field">Mã PIN ép buộc<input inputMode="numeric" type="password" maxLength={6} placeholder={data?.hasDuressPin ? 'Đã thiết lập (nhập để đổi)' : 'Mã 6 số khác PIN thường'} value={duressPin} onChange={e => setDuressPin(e.target.value.replace(/\D/g, '').slice(0, 6))}/></label>
      <label className="prototype-toggle"><span><strong>Bật chế độ ép buộc</strong><small>Ghi nhật ký cảnh báo khẩn cấp khi nhập mã ép buộc.</small></span><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} aria-label="Bật chế độ ép buộc"/></label>
      {error && <p className="prototype-error" role="alert">{error}</p>}
      {saved && <p className="prototype-success" role="status"><Check size={16}/>Đã mã hoá và lưu cài đặt bảo mật.</p>}
      <PrimaryAction onClick={() => void saveSettings()} disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu cài đặt'}</PrimaryAction>
    </Card>
    <DemoNote>Mã PIN được băm bảo mật (scrypt) trước khi lưu cơ sở dữ liệu; cảnh báo khẩn cấp hiển thị trong Nhật ký quản trị.</DemoNote>
  </PrototypeFrame>;
}

type ShareItem = {
  id: string;
  code: string;
  recipientName: string;
  durationLabel: string;
  requireOtp: boolean;
  url: string;
  displayLabel: string;
};

function ShareAccess() {
  const { data, mutate } = useSWR<{ shares: ShareItem[] }>('/api/shares', swrJsonFetcher);
  const [relative, setRelative] = useState('Trần Thị Lan');
  const [customRelative, setCustomRelative] = useState('');
  const [duration, setDuration] = useState('30 phút');
  const [requireOtp, setRequireOtp] = useState(true);
  const [latestCreated, setLatestCreated] = useState<ShareItem | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const activeShares = data?.shares ?? [];

  async function createShare() {
    setBusy(true);
    setError('');
    setCopied(false);
    const recipientName = relative === 'Thêm người thân…' ? customRelative.trim() : relative;
    const res = await apiRequest<{ ok: boolean; share: ShareItem }>('/api/shares', {
      method: 'POST',
      body: { recipientName, durationLabel: duration, requireOtp, orderCode: 'TL-2057' },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setLatestCreated(res.data.share);
    await mutate();
  }

  async function revokeShare(id: string) {
    const res = await apiRequest(`/api/shares/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      if (latestCreated?.id === id) setLatestCreated(null);
      await mutate();
    }
  }

  return <PrototypeFrame title="Chia sẻ quyền nhận" kicker="MÀN HÌNH 14 · MÃ DÙNG MỘT LẦN">
    <FeatureTitle title="Chia sẻ mã mở tủ" subtitle="Chỉ người được chọn mới nhận được liên kết dùng một lần có thời hạn."/>
    <Card className="prototype-stack">
      <label className="prototype-field">Người thân<select value={relative} onChange={event => setRelative(event.target.value)}><option>Trần Thị Lan</option><option>Nguyễn Văn Minh</option><option>Thêm người thân…</option></select></label>
      {relative === 'Thêm người thân…' && <label className="prototype-field">Tên người thân<input placeholder="Nhập họ tên người nhận thay" value={customRelative} onChange={e => setCustomRelative(e.target.value)}/></label>}
      <fieldset className="prototype-options"><legend>Thời hạn liên kết</legend>{['30 phút','2 giờ','24 giờ'].map(item => <label key={item} className={`prototype-option ${duration === item ? 'is-selected' : ''}`}><input type="radio" name="share-duration" checked={duration === item} onChange={() => setDuration(item)}/>{item}</label>)}</fieldset>
      <label className="prototype-toggle"><span><strong>Yêu cầu OTP</strong><small>Mã xác nhận gửi về SIM của người nhận.</small></span><input type="checkbox" checked={requireOtp} onChange={event => setRequireOtp(event.target.checked)} aria-label="Yêu cầu mã OTP"/></label>
      {error && <p className="prototype-error" role="alert">{error}</p>}
      {latestCreated && <div className="share-link-result" role="status"><div><strong>Liên kết một lần đã tạo</strong><code>{latestCreated.url.replace('https://', '')}</code><small>Hết hạn sau {latestCreated.durationLabel} · {latestCreated.requireOtp ? 'có OTP' : 'không yêu cầu OTP'}</small></div><button type="button" aria-label="Sao chép liên kết" onClick={async () => { try { await navigator.clipboard.writeText(latestCreated.url); setCopied(true); } catch { setCopied(false); } }}><Copy size={17}/></button></div>}
      {copied && <p className="prototype-success" role="status">Đã sao chép liên kết chia sẻ.</p>}
      <PrimaryAction onClick={() => void createShare()} disabled={busy}>{busy ? 'Đang tạo liên kết…' : 'Tạo liên kết một lần'}</PrimaryAction>
    </Card>
    <SectionLabel>Liên kết đang hoạt động</SectionLabel>
    <Card className="prototype-stack">{activeShares.map((share, index) => <div className="share-row" key={share.id}><div><strong>{share.displayLabel}</strong><small>Dùng một lần · {share.requireOtp ? 'Yêu cầu OTP' : 'Không yêu cầu OTP'}</small></div><button type="button" className="prototype-icon-action" aria-label={`Thu hồi liên kết ${index + 1}`} onClick={() => void revokeShare(share.id)}><X size={16}/></button></div>)}{activeShares.length === 0 && <p className="prototype-muted">Chưa có liên kết đang hoạt động.</p>}</Card>
    <DemoNote>Tất cả liên kết tạo mới và thao tác thu hồi đều được lưu trên máy chủ và ghi nhật ký bảo mật.</DemoNote>
  </PrototypeFrame>;
}

function EvidenceCenter() {
  const { data, mutate } = useSWR<{
    orderCode: string;
    evidenceMatchPct: number;
    disputes: Array<{ id: string; reason: string; status: string; createdAt: string }>;
  }>('/api/disputes?orderId=TL-2057', swrJsonFetcher);
  const [playing, setPlaying] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submitDispute() {
    setBusy(true);
    const res = await apiRequest('/api/disputes', {
      method: 'POST',
      body: {
        orderCode: data?.orderCode ?? 'TL-2057',
        reason: reason.trim() || 'Yêu cầu đối soát tình trạng kiện hàng trước và sau khi mở tủ',
      },
    });
    setBusy(false);
    if (res.ok) {
      setSubmitted(true);
      setReason('');
      await mutate();
    }
  }

  return <PrototypeFrame title="Bằng chứng đơn hàng" kicker="MÀN HÌNH 15 · TRANH CHẤP & BẰNG CHỨNG" active="orders">
    <FeatureTitle title="Bằng chứng bàn giao" subtitle={`Đơn #${data?.orderCode ?? 'TL-2057'} · đối chiếu ảnh chụp ngăn tủ và biên bản khiếu nại.`}/>
    <Card className="evidence-score"><div><span>Độ khớp ảnh trước / sau</span><strong>{data?.evidenceMatchPct ?? 98}%</strong></div><BadgeCheck size={25}/></Card>
    <SectionLabel>Ảnh trước và sau khi mở tủ</SectionLabel>
    <div className="evidence-gallery"><figure><Image src="/parcel-box-demo.png" alt="Kiện hàng trước khi mở tủ" width={600} height={800}/><figcaption>Trước khi giao · 15:12</figcaption></figure><figure><Image src="/parcel-box-opened-demo.png" alt="Kiện hàng sau khi mở tủ" width={600} height={800}/><figcaption>Sau khi nhận · 16:43</figcaption></figure></div>
    <SectionLabel>Video bằng chứng 10 giây</SectionLabel>
    <button type="button" className="evidence-video" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Dừng video bằng chứng' : 'Phát video bằng chứng'}><Image src="/parcel-box-demo.png" alt="Ảnh thu nhỏ video mở tủ" fill sizes="(max-width: 390px) 90vw, 360px"/><span className="video-play"><Play size={22} fill="currentColor"/></span><b>{playing ? 'Đang phát bản xem trước camera tủ' : 'Phát video · 00:10'}</b></button>
    <Card className="prototype-stack">
      <label className="prototype-field">Nội dung khiếu nại (tuỳ chọn)<input placeholder="Ví dụ: Hộp bị móp góc khi nhận hàng" value={reason} onChange={e => setReason(e.target.value)}/></label>
      {submitted || (data?.disputes.length ?? 0) > 0 ? <p className="prototype-success" role="status"><Check size={16}/>Đã ghi nhận {data?.disputes.length ?? 1} yêu cầu khiếu nại trên hệ thống.</p> : null}
      <PrimaryAction onClick={() => void submitDispute()} disabled={busy}>{busy ? 'Đang gửi khiếu nại…' : 'Gửi khiếu nại'}</PrimaryAction>
    </Card>
    <DemoNote>Yêu cầu khiếu nại được lưu vào cơ sở dữ liệu và chuyển thẳng sang hàng đợi xử lý của Quản trị viên.</DemoNote>
  </PrototypeFrame>;
}

function PeerCarry() {
  const { data, mutate } = useSWR<{
    suggestedFeeVnd: number;
    carriers: Array<{ id: string; name: string; rating: string; trips: string; eta: string; feeVnd: number }>;
    latestBooking: { id: string; carrierName: string; status: string; escrowStatus: string } | null;
  }>('/api/carry', swrJsonFetcher);

  const carriers = data?.carriers ?? [
    { id: 'c1', name: 'Lê Quốc Huy', rating: '4,9', trips: '42 chuyến', eta: 'Nhận trong 12 phút', feeVnd: 25000 },
    { id: 'c2', name: 'Phạm Ngọc Mai', rating: '4,8', trips: '27 chuyến', eta: 'Nhận trong 20 phút', feeVnd: 25000 },
    { id: 'c3', name: 'Vũ Minh Khang', rating: '4,7', trips: '19 chuyến', eta: 'Nhận trong 28 phút', feeVnd: 25000 },
  ];
  const [selected, setSelected] = useState('Lê Quốc Huy');
  const [busy, setBusy] = useState(false);
  const [confirmedName, setConfirmedName] = useState('');

  async function bookCarrier() {
    setBusy(true);
    const chosen = carriers.find((c) => c.name === selected);
    const res = await apiRequest<{ ok: boolean; booking: { carrierName: string } }>('/api/carry', {
      method: 'POST',
      body: { carrierId: chosen?.id, carrierName: selected, orderCode: 'TL-2057' },
    });
    setBusy(false);
    if (res.ok) {
      setConfirmedName(res.data.booking.carrierName);
      await mutate();
    }
  }

  return <PrototypeFrame title="Gửi nhờ người mang" kicker="MÀN HÌNH 16 · PEER CARRY">
    <FeatureTitle title="Cùng tuyến, cùng tiện" subtitle="Đặt người mang cùng tuyến với cơ chế giữ phí Escrow an toàn."/>
    <Card className="route-card"><div className="route-stop"><span className="route-dot sender-dot"/><div><small>ĐIỂM LẤY</small><strong>Tủ Sunrise A12</strong><span>12 Nguyễn Huệ, Quận 1</span></div></div><div className="route-connector"/><div className="route-stop"><span className="route-dot receiver-dot"/><div><small>ĐIỂM GIAO</small><strong>Tủ Bến Thành B07</strong><span>38 Lê Lai, Quận 1</span></div></div></Card>
    <Card className="carry-fee"><div><span>Phí đề nghị</span><strong>{(data?.suggestedFeeVnd ?? 25_000).toLocaleString('vi-VN')} đ</strong></div><span className="prototype-badge">Được giữ đến khi nhận hàng</span></Card>
    <SectionLabel>Người mang cùng tuyến</SectionLabel>
    <div className="prototype-stack">{carriers.map(carrier => <button type="button" key={carrier.name} className={`carrier-choice ${selected === carrier.name ? 'is-selected' : ''}`} onClick={() => { setSelected(carrier.name); setConfirmedName(''); }} aria-pressed={selected === carrier.name}><span className="carrier-avatar">{carrier.name.split(' ').slice(-1)[0].slice(0,1)}</span><span className="carrier-copy"><strong>{carrier.name} <span>★ {carrier.rating}</span></strong><small>{carrier.trips} · {carrier.eta}</small></span><span className="radio-indicator"/></button>)}</div>
    {confirmedName ? <p className="prototype-success" role="status"><Check size={16}/>Đã đặt {confirmedName} · phí giữ trong Escrow cho tới khi bàn giao.</p> : <PrimaryAction onClick={() => void bookCarrier()} disabled={busy}>{busy ? 'Đang đặt người mang…' : 'Chọn người mang'}</PrimaryAction>}
    <DemoNote>Đơn đặt người mang được lưu trực tiếp trên hệ thống với trạng thái Escrow bảo vệ.</DemoNote>
  </PrototypeFrame>;
}

function ColdStorage() {
  const [lockerId, setLockerId] = useState('sunrise');
  const [compartment, setCompartment] = useState<'Ngăn mát 2–8°C' | 'Ngăn thường'>('Ngăn mát 2–8°C');
  const [selectMsg, setSelectMsg] = useState('');
  const { data: lockersData } = useSWR<LockersData>('/api/lockers', swrJsonFetcher);
  const { data, mutate } = useSWR<{
    coldAvailable: number;
    standardAvailable: number;
    currentTemperature: number;
    logs: Array<{ time: string; degrees: number }>;
  }>(`/api/cold?lockerId=${encodeURIComponent(lockerId)}`, swrJsonFetcher);

  useEffect(() => {
    const interval = window.setInterval(async () => {
      const res = await apiRequest<{
        coldAvailable: number;
        standardAvailable: number;
        currentTemperature: number;
        logs: Array<{ time: string; degrees: number }>;
      }>(`/api/cold?lockerId=${encodeURIComponent(lockerId)}&sample=1`);
      if (res.ok) await mutate(res.data, false);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [lockerId, mutate]);

  async function chooseCompartment(label: 'Ngăn mát 2–8°C' | 'Ngăn thường') {
    setCompartment(label);
    const type = label === 'Ngăn mát 2–8°C' ? 'COLD' : 'STANDARD';
    const res = await apiRequest<{ ok: boolean; surchargeVnd: number }>('/api/cold', {
      method: 'POST',
      body: { lockerId, compartmentType: type },
    });
    if (res.ok) {
      setSelectMsg(
        type === 'COLD'
          ? 'Đã chọn ngăn mát 2–8°C (phụ phí bảo quản +8.000 đ).'
          : 'Đã chọn ngăn thường tiêu chuẩn.'
      );
    }
  }

  const chartData = data?.logs && data.logs.length > 0 ? data.logs : fallbackTemperature;
  const currentTemperature = data?.currentTemperature ?? 4.4;

  return <PrototypeFrame title="Tủ giữ nhiệt" kicker="MÀN HÌNH 17 · THEO DÕI NHIỆT ĐỘ CẢM BIẾN">
    <FeatureTitle title="Bảo quản đúng nhiệt độ" subtitle="Chọn trạm tủ và khoang phù hợp cho thực phẩm hoặc thuốc cần giữ mát."/>
    {(lockersData?.lockers?.length ?? 0) > 0 && (
      <select
        className="select-like"
        aria-label="Chọn trạm tủ giữ nhiệt"
        value={lockerId}
        onChange={(e) => {
          setLockerId(e.target.value);
          setSelectMsg('');
        }}
      >
        {(lockersData?.lockers ?? []).map((l) => (
          <option key={l.id} value={l.id}>
            {l.name} ({l.city}) — Lạnh trống: {l.availableCounts.COLD}
          </option>
        ))}
      </select>
    )}
    <div className="prototype-stack">
      <button type="button" className={`locker-choice ${compartment === 'Ngăn mát 2–8°C' ? 'is-selected' : ''}`} onClick={() => void chooseCompartment('Ngăn mát 2–8°C')} aria-pressed={compartment === 'Ngăn mát 2–8°C'}>
        <span className="locker-choice-head"><strong><Snowflake size={17}/> Ngăn mát 2–8°C</strong><span className="prototype-badge">Còn {data?.coldAvailable ?? 3} ngăn</span></span>
        <span className="prototype-muted">Thực phẩm, thuốc và đồ cần giữ mát</span>
      </button>
      <button type="button" className={`locker-choice ${compartment === 'Ngăn thường' ? 'is-selected' : ''}`} onClick={() => void chooseCompartment('Ngăn thường')} aria-pressed={compartment === 'Ngăn thường'}>
        <span className="locker-choice-head"><strong><Box size={17}/> Ngăn thường</strong><span className="prototype-muted">Còn {data?.standardAvailable ?? 12} ngăn</span></span>
        <span className="prototype-muted">Bưu kiện thông thường</span>
      </button>
    </div>
    {selectMsg && <p className="prototype-success" role="status"><Check size={16}/>{selectMsg}</p>}
    <Card className="temperature-card"><div className="temperature-reading"><span><Thermometer size={17}/>Nhiệt độ hiện tại</span><strong>{currentTemperature.toFixed(1).replace('.', ',')}°C</strong></div><div className="temperature-status"><i/>Ổn định · đồng bộ lịch sử nhiệt độ tủ</div><ChartContainer config={chartConfig} className="temperature-chart"><LineChart accessibilityLayer data={chartData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}><CartesianGrid stroke="#E6ECEF" vertical={false}/><XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: '#4A5B6B', fontSize: 10 }}/><YAxis domain={[2,8]} tickLine={false} axisLine={false} tick={{ fill: '#4A5B6B', fontSize: 10 }} unit="°"/><Tooltip formatter={(value) => [`${value}°C`, 'Nhiệt độ']}/><Line type="monotone" dataKey="degrees" stroke="var(--color-degrees)" strokeWidth={2.5} dot={{ r: 3, fill: '#0F6E56' }} activeDot={{ r: 5 }}/></LineChart></ChartContainer></Card>
    <SectionLabel>Nhật ký nhiệt độ</SectionLabel>
    <Card className="temperature-log">{chartData.slice().reverse().slice(0,4).map((item, idx) => <div key={`${item.time}-${idx}`}><span>Hôm nay · {item.time}</span><strong>{item.degrees.toFixed(1).replace('.', ',')}°C</strong></div>)}</Card>
    <DemoNote>Dữ liệu cảm biến nhiệt độ mô phỏng được ghi định kỳ vào bảng TemperatureLog để theo dõi liên tục.</DemoNote>
  </PrototypeFrame>;
}

function FamilyMode({ large, setLarge, kids, setKids }: { large: boolean; setLarge: (value: boolean) => void; kids: boolean; setKids: (value: boolean) => void }) {
  const [saved, setSaved] = useState(false);

  async function togglePref(next: { largeType?: boolean; childrenMode?: boolean }) {
    if (typeof next.largeType === 'boolean') setLarge(next.largeType);
    if (typeof next.childrenMode === 'boolean') setKids(next.childrenMode);
    const res = await apiRequest('/api/preferences', { method: 'PUT', body: next });
    if (res.ok) setSaved(true);
  }

  return <PrototypeFrame title="Cài đặt trợ năng" kicker="MÀN HÌNH 18 · CHẾ ĐỘ GIA ĐÌNH" active="settings" largeClass={`${large ? 'large-type' : ''} ${kids ? 'children-mode' : ''}`}>
    <FeatureTitle title="Dễ dùng cho cả nhà" subtitle="Điều chỉnh giao diện cho người lớn tuổi và trẻ em."/>
    <Card className="prototype-stack">
      <label className="prototype-toggle"><span><strong>Chế độ chữ lớn</strong><small>Tăng cỡ chữ và nút bấm 30% trên giao diện.</small></span><input type="checkbox" checked={large} onChange={event => void togglePref({ largeType: event.target.checked })} aria-label="Bật chế độ chữ lớn toàn ứng dụng"/></label>
      <label className="prototype-toggle"><span><strong>Chế độ trẻ em</strong><small>Ẩn thông tin thanh toán, giữ các bước đơn giản.</small></span><input type="checkbox" checked={kids} onChange={event => void togglePref({ childrenMode: event.target.checked })} aria-label="Bật chế độ trẻ em toàn ứng dụng"/></label>
      {saved && <p className="prototype-success" role="status"><Check size={16}/>Đã đồng bộ cài đặt trợ năng vào tài khoản.</p>}
    </Card>
    <SectionLabel>Xem trước · nhận hàng 2 bước</SectionLabel>
    <Card className="family-preview"><span className="family-step">BƯỚC 1 / 2</span><h2>{kids ? 'Tìm mã nhận hàng' : 'Mở đơn của bạn'}</h2><p>{kids ? 'Nhờ người lớn hỗ trợ quét mã.' : 'Quét QR hoặc nhập mã OTP để tiếp tục.'}</p><button type="button" className="prototype-secondary" onClick={() => void togglePref({ largeType: !large })}>{large ? 'Trở về cỡ chữ thường' : 'Bật nút lớn'}</button></Card>
    {kids && <Card className="prototype-alert-card"><Users size={20}/><div><strong>Màn hình đơn giản cho trẻ em</strong><p>Nhờ người lớn hỗ trợ xác minh và nhận hàng. Không hiển thị phí hoặc thông tin thanh toán.</p></div></Card>}
    <DemoNote>Cài đặt chữ lớn và chế độ trẻ em được lưu trên cơ sở dữ liệu và đồng bộ cho toàn bộ phiên làm việc.</DemoNote>
  </PrototypeFrame>;
}

type TrackingSnapshot = {
  orderId: string;
  senderName: string;
  receiverName: string;
  declaredValue: number;
  startLocation: { name: string; lat: number; lng: number };
  endLocation: { name: string; lat: number; lng: number };
  currentLocation: { lat: number; lng: number };
  route: { lat: number; lng: number }[];
  updates: { id: string; title: string; detail: string; time: string; state: 'completed' | 'in_progress' | 'pending' }[];
  estimatedDeliveryTime: string;
  selectedLockerId: string;
  updatedAt: string;
  demo: boolean;
};

function TrackingScreen({ orderCode, initialData }: { orderCode: string; initialData?: TrackingData }) {
  const [advancing, setAdvancing] = useState(false);
  const endpoint = `/api/orders/${encodeURIComponent(orderCode)}/tracking`;
  const { data, error, isLoading, mutate } = useSWR<TrackingSnapshot>(endpoint, swrJsonFetcher, { fallbackData: initialData, refreshInterval: 5000, revalidateOnFocus: true });

  async function advanceEvent() {
    setAdvancing(true);
    try {
      const response = await fetch(`${endpoint}?action=advance`, { method: 'POST' });
      if (response.ok) await mutate(await response.json(), false);
    } finally {
      setAdvancing(false);
    }
  }

  const currentEvent = data?.updates.find((event) => event.state === 'in_progress');
  const updatedTime = data?.updatedAt
    ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(data.updatedAt))
    : '';

  return <PrototypeFrame title={`Theo dõi đơn #${orderCode}`} kicker="MÀN HÌNH 11 · HÀNH TRÌNH TRỰC TIẾP" active="orders">
    <FeatureTitle title="Đơn hàng đang trên đường" subtitle="Vị trí, mốc giao nhận và tủ đích được đồng bộ trực tiếp từ cơ sở dữ liệu."/>
    <div className="tracking-demo-status"><span className="tracking-demo-pulse"/><span>Đồng bộ máy chủ mỗi 5 giây</span>{updatedTime && <time>Vừa cập nhật {updatedTime}</time>}</div>
    {isLoading && !data && <div className="tracking-loading" role="status">Đang tải trạng thái đơn…</div>}
    {error && <p className="prototype-error" role="alert">Không tìm thấy đơn hàng #{orderCode} hoặc không thể tải trạng thái.</p>}
    {data && <>
      <ExpandableMap
        title={`Theo dõi đơn ${data.orderId}`}
        points={[{ id: 'origin', ...data.startLocation }, { id: 'destination', ...data.endLocation }]}
        selectedId="destination"
        currentLocation={data.currentLocation}
        route={data.route}
      />
      <div className="map-legend"><span><i className="legend-locker"/>Tủ gửi / nhận</span><span><i className="legend-vehicle"/>Vị trí kiện hàng</span></div>
      <div className="tracking-delivery-estimate"><span>Trạng thái hiện tại<strong>{currentEvent?.title ?? 'Đã hoàn tất giao hàng'}</strong></span><span>Dự kiến<strong>{data.estimatedDeliveryTime}</strong></span></div>
      <SectionLabel>Mốc giao nhận</SectionLabel>
      <Card className="prototype-timeline">{data.updates.map((item) => {
        const time = item.time ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(item.time)) : item.state === 'in_progress' ? 'Đang diễn ra' : 'Đang chờ';
        return <div key={item.id} className={`prototype-timeline-row is-${item.state}`}><span className="timeline-marker">{item.state === 'completed' ? <Check size={12}/> : item.state === 'in_progress' ? <Truck size={12}/> : <span/>}</span><div><strong>{item.title}</strong><small>{item.detail}</small></div><time>{time}</time></div>;
      })}</Card>
      <SectionLabel>Thông tin đơn</SectionLabel>
      <Card className="prototype-stack"><div className="prototype-info-row"><span>Giá trị khai báo</span><strong>{data.declaredValue.toLocaleString('vi-VN')} đ</strong></div><div className="prototype-info-row"><span>Người nhận</span><strong>{data.receiverName}</strong></div><div className="prototype-info-row"><span>Tủ gửi</span><strong>{data.startLocation.name}</strong></div><div className="prototype-info-row"><span>Tủ đích</span><strong>{data.endLocation.name}</strong></div></Card>
      <button className="prototype-secondary tracking-advance" type="button" onClick={() => void advanceEvent()} disabled={advancing || data.updates.every((item) => item.state === 'completed')}>
        {advancing ? 'Đang cập nhật sự kiện…' : data.updates.every((item) => item.state === 'completed') ? 'Đơn hàng đã giao hoàn tất' : 'Mô phỏng sự kiện tiếp theo'}
      </button>
      <DemoNote>Trạng thái hành trình được lưu bền vững vào SQLite và tự động đồng bộ sang bảng quản trị.</DemoNote>
    </>}
  </PrototypeFrame>;
}

function ReceiveDone() {
  const [playing, setPlaying] = useState(false);
  const cells = ['A1','A2','A3','A4','B1','B2','B3','B4'];
  return <PrototypeFrame title="Người nhận · Hoàn tất" kicker="MÀN HÌNH 10 · XÁC MINH THÀNH CÔNG" role="receiver">
    <div className="prototype-success"><Check size={18}/>Xác minh thành công, ngăn B2 đã mở</div>
    <Card className="receive-locker-card"><div className="receive-locker-number">B2</div><div className="locker-compartments" aria-label="Sơ đồ ngăn tủ minh hoạ">{cells.map(cell => <span key={cell} className={cell === 'B2' ? 'active-compartment' : ''}>{cell === 'B2' && <i aria-hidden="true"/>}{cell}</span>)}</div><p>TỦ SUNRISE A12 · NGĂN CỦA BẠN</p></Card>
    <Card className="prototype-stack"><div className="prototype-info-row"><span>Cách xác minh</span><strong>QR đơn + OTP</strong></div><div className="prototype-info-row"><span>Ảnh và giờ mở</span><strong>Đã ghi nhật ký hệ thống</strong></div><div className="prototype-info-row"><span>Ảnh trước / sau</span><strong>Khớp 98%</strong></div></Card>
    <button type="button" className="evidence-video" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Dừng video bằng chứng' : 'Phát video bằng chứng'}><Image src="/parcel-box-demo.png" alt="Ảnh thu nhỏ video bằng chứng" fill sizes="(max-width: 390px) 90vw, 360px"/><span className="video-play"><Play size={22} fill="currentColor"/></span><b>{playing ? 'Đang phát bản xem trước camera tủ' : 'Video bằng chứng 10 giây'}</b></button>
    <DemoNote>Lấy đồ rồi đóng cửa ngăn tủ. Mã xác nhận đã tự động hết hiệu lực.</DemoNote>
    <Link className="prototype-primary prototype-link-button" href="/">Về màn hình đầu<ArrowRight size={18}/></Link>
  </PrototypeFrame>;
}

function GreenPoints() {
  const [showOrders, setShowOrders] = useState(true);
  const { data } = useSWR<{
    co2SavedKg: number;
    equivalentKm: number;
    badgeName: string;
    currentOrders: number;
    targetOrders: number;
    remainingOrders: number;
    progressPct: number;
    recentOrders: Array<{ id: string; label: string; saved: string }>;
  }>('/api/member/rewards', swrJsonFetcher);

  const co2Display = (data?.co2SavedKg ?? 3.2).toFixed(1).replace('.', ',');
  const recentOrders = data?.recentOrders ?? [
    { id: '#TL-2057', label: 'Gộp chuyến xe', saved: '0,8 kg CO₂' },
    { id: '#TL-2048', label: 'Nhận tại tủ gần nhà', saved: '1,2 kg CO₂' },
    { id: '#TL-2031', label: 'Dùng lại bao bì', saved: '1,2 kg CO₂' },
  ];

  return <PrototypeFrame title="Tích điểm xanh" kicker="MÀN HÌNH 19 · HÀNH TRÌNH BỀN VỮNG" active="orders">
    <FeatureTitle title="Mỗi chuyến đi, thêm xanh" subtitle="Tác động môi trường được tổng hợp từ các đơn hàng thực tế của bạn."/>
    <Card className="carbon-card"><div className="carbon-icon"><Leaf size={23}/></div><div><span>CO₂ tiết kiệm tháng này</span><strong>{co2Display} kg</strong><small>Tương đương {data?.equivalentKm ?? 18} km giao hàng gộp tuyến</small></div></Card>
    <SectionLabel>Phần thưởng tiếp theo</SectionLabel>
    <Card className="reward-progress"><div className="reward-progress-head"><strong>{data?.badgeName ?? 'Huy hiệu Người gửi xanh'}</strong><span>{data?.currentOrders ?? 8} / {data?.targetOrders ?? 12} đơn</span></div><div className="reward-track"><i style={{ width: `${data?.progressPct ?? 67}%` }}/></div><p>{(data?.remainingOrders ?? 4) > 0 ? `Còn ${data?.remainingOrders ?? 4} đơn để nhận voucher giảm 10.000 đ.` : 'Chúc mừng! Bạn đã đạt huy hiệu Người gửi xanh.'}</p></Card>
    <SectionLabel>Đơn hàng gần đây <button type="button" className="inline-action" onClick={() => setShowOrders(!showOrders)}>{showOrders ? 'Thu gọn' : 'Xem tất cả'}</button></SectionLabel>
    {showOrders && <Card className="green-order-list">{recentOrders.map((item) => <div key={item.id}><span><strong>{item.id}</strong><small>{item.label}</small></span><b>{item.saved}</b></div>)}</Card>}
    <DemoNote>Mỗi đơn gửi hoặc nhận qua tủ thông minh sẽ tự động cộng thêm CO₂ tiết kiệm vào hồ sơ của bạn.</DemoNote>
  </PrototypeFrame>;
}

export default function PrototypeScreens({ route, className = '', large = false, setLarge = () => {}, kids = false, setKids = () => {}, initialTracking, initialLockers }: { route: string; className?: string; large?: boolean; setLarge?: (value: boolean) => void; kids?: boolean; setKids?: (value: boolean) => void; initialTracking?: TrackingData; initialLockers?: LockersData }) {
  if (route === '/send/error') return <div className={className}><ErrorForm/></div>;
  if (route === '/lockers') return <div className={className}><LockerPicker initialData={initialLockers}/></div>;
  if (route === '/settings/security') return <div className={className}><DuressSettings/></div>;
  if (route === '/shares') return <div className={className}><ShareAccess/></div>;
  if (route === '/disputes') return <div className={className}><EvidenceCenter/></div>;
  if (route === '/carry') return <div className={className}><PeerCarry/></div>;
  if (route === '/cold') return <div className={className}><ColdStorage/></div>;
  if (route === '/family') return <div className={className}><FamilyMode large={large} setLarge={setLarge} kids={kids} setKids={setKids}/></div>;
  if (route === '/rewards') return <div className={className}><GreenPoints/></div>;
  if (route.startsWith('/orders/')) {
    const orderCode = route.replace('/orders/', '') || 'TL-2057';
    return <div className={className}><TrackingScreen orderCode={orderCode} initialData={initialTracking}/></div>;
  }
  if (route === '/receive/done') return <div className={className}><ReceiveDone/></div>;
  return <MainShell><div className={className}>Không tìm thấy màn hình.</div></MainShell>;
}
