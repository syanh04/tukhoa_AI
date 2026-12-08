'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowRight, ChevronRight, Globe, Home, Menu, Package, Snowflake, Truck, Wifi } from 'lucide-react';
import { apiRequest, swrJsonFetcher } from '@/lib/api';
import type { LockersData, TrackingData } from '@/lib/server/lockers';
import type { VerificationSnapshot } from '@/lib/server/verification';
import { vi } from '@/lib/i18n/vi';
import PrototypeScreens, { PrototypeBottomTabs } from '@/components/prototype-screens';
import ReceiverVerification from '@/components/receiver-verification';
import { Banner, BrandMark, Card, Eyebrow, Field, Header, Icons, MainShell, Pill, PrimaryButton, QR, StateControls, StatusDot, Stepper, palette } from '@/components/ui-kit';
import { AccountExperience } from '@/components/account-experience';
import { KioskExperience } from '@/components/kiosk-experience';
import { SendFlowScreens } from '@/components/send-flow';
import { AdminDashboard } from '@/components/admin-dashboard';
import CompactPreview from '@/components/compact-preview';
import type { DemoState } from '@/components/new-model-ui';

const groups = [
  { title: 'Thư viện 19 màn hình', routes: [['/','Chọn vai trò'],['/send/1','Bảo mật & thông tin'],['/send/error','Trạng thái lỗi biểu mẫu'],['/send/2','Hàng hoá'],['/send/3','Phí & thanh toán'],['/send/done','Hoàn tất gửi'],['/receive','Cách nhận'],['/receive/verify','QR + OTP'],['/receive/verify?method=id','Chạm chip CCCD'],['/receive/done','Hoàn tất nhận'],['/orders/TL-2057','Theo dõi đơn · AI'],['/lockers','AI chọn tủ gần nhất'],['/settings/security','Chế độ Ép buộc'],['/shares','Chia sẻ mã mở tủ'],['/disputes','Tranh chấp & bằng chứng'],['/carry','Gửi nhờ người mang'],['/cold','Tủ giữ nhiệt'],['/family','Chế độ gia đình'],['/rewards','Tích điểm xanh']] },
  { title: 'Màn hình bổ sung', routes: [['/send/3?payer=receiver','Người nhận trả phí'],['/send/done?expired=1','Mã gửi đã hết hạn'],['/receive?value=high','Đơn trên 5 triệu'],['/receive/order','Chi tiết đơn và phí'],['/receive/verify?state=wrong','OTP sai'],['/receive/verify?state=locked','OTP bị khoá'],['/receive/pay','Thanh toán khi lấy'],['/account/membership','Thành viên · Voucher'],['/admin','Tổng quan quản trị'],['/demo','Chờ ghép đôi'],['/demo?paired=1','Đã kết nối']] },
  { title: 'Mô hình mới · Thành viên & tủ', routes: [['/login','Chào mừng và đăng nhập'],['/register','Đăng ký nhanh'],['/verify-phone','Xác thực SĐT'],['/member','Trang chủ thành viên'],['/device/confirm','Xác nhận đăng nhập tủ'],['/track','Theo dõi không cần tài khoản'],['/kiosk','Trang chủ tủ'],['/kiosk/send','Gửi hàng không cần đăng nhập'],['/kiosk/verify','OTP tại tủ'],['/kiosk/items','Hàng hoá và thanh toán'],['/kiosk/success','Gửi hàng thành công'],['/kiosk/member','Thành viên đăng nhập nhanh'],['/kiosk/receive','Nhận hàng']]},
];

function Topbar({ index = true }: { title?: string; index?: boolean }) {
  return (
    <div className="topbar">
      <BrandMark />
      <div className="topbar-right">
        <span className="status-dot is-online">
          <Wifi size={13} />
          Đã đồng bộ
        </span>
        {index && (
          <Link className="icon-button" href="/screens" aria-label="Mở danh sách màn hình">
            <Menu size={18} />
          </Link>
        )}
      </div>
    </div>
  );
}

function Frame({ children, role = 'sender', wide = false, className = '' }: { children: React.ReactNode; role?: 'sender'|'receiver'|'kiosk'|'vip'; wide?: boolean; className?: string }) {
  return (
    <MainShell role={role} wide={wide}>
      <div className={className}>{children}</div>
      <StateControls />
    </MainShell>
  );
}

function RouteHeader({ title, role = 'sender', step, backHref = '/' }: { title: string; role?: 'sender'|'receiver'|'kiosk'|'vip'; step?: number; backHref?: string }) {
  return (
    <>
      <Header title={title} role={role} step={step} backHref={backHref} />
      {step && <Stepper step={step} color={palette[role]} />}
    </>
  );
}

export function ScreenIndex() {
  return (
    <Frame>
      <Topbar />
      <div className="hero">
        <div className="eyebrow-top">THƯ VIỆN GIAO DIỆN</div>
        <h1>Tất cả màn hình</h1>
        <p>Khám phá 19 màn hình chính cùng các luồng nghiệp vụ đầy đủ của SmartLocker AI.</p>
      </div>
      <div className="screen-index">
        {groups.map((group) => (
          <section className="index-group" key={group.title}>
            <h2>{group.title}</h2>
            <div className="index-links">
              {group.routes.map(([href, label], i) => (
                <Link key={href} href={href} className="index-link">
                  <span className="index-num">{String(i + 1).padStart(2, '0')}</span>
                  <span>{label}</span>
                  <ChevronRight size={15} className="muted" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="notice" style={{ marginTop: 20 }}>
        Toàn bộ màn hình đã được kết nối tới backend Next.js + SQLite (Prisma) với dữ liệu và trạng thái lưu bền vững.
      </div>
      <PrototypeBottomTabs active="home" />
    </Frame>
  );
}

function MembershipScreen({ typeClass }: { typeClass: string }) {
  const { data, mutate } = useSWR<{
    member: { tierLabel: string; tier: string; completedOrders: number };
    nextTierName: string;
    nextTierTarget: number;
    remainingOrders: number;
    progressPct: number;
    vouchers: Array<{ id: string; code: string; title: string; description: string; status: string; expiryLabel: string }>;
  }>('/api/member/membership', swrJsonFetcher);
  const [notice, setNotice] = useState('');

  async function activateVoucher(voucherCode: string) {
    const res = await apiRequest('/api/member/membership', {
      method: 'POST',
      body: { voucherCode },
    });
    if (res.ok) {
      setNotice(`Đã kích hoạt voucher ${voucherCode} cho đơn hàng tiếp theo.`);
      await mutate();
    }
  }

  const tierDisplay = data?.member.tier === 'DIAMOND' ? 'Kim cương' : data?.member.tier === 'GOLD' ? 'Vàng' : 'Bạc';
  const completed = data?.member.completedOrders ?? 18;
  const target = data?.nextTierTarget ?? 30;
  const remaining = data?.remainingOrders ?? 12;

  return (
    <Frame role="vip" className={typeClass}>
      <RouteHeader title={vi.membership} role="vip" />
      <div className="main-screen">
        <div className="hero">
          <div className="eyebrow-top">QUYỀN LỢI THÀNH VIÊN</div>
          <h1>Thành viên thân thiết</h1>
          <p>Đơn càng nhiều, ưu đãi càng tốt.</p>
        </div>
        <Card className="stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="eyebrow-top">HẠNG THÀNH VIÊN</div>
              <div className="value" style={{ fontSize: 27 }}>{tierDisplay}</div>
            </div>
            <Pill tone="gold">{completed}/{target} đơn</Pill>
          </div>
          <div className="progress">
            <span style={{ width: `${data?.progressPct ?? 60}%` }} />
          </div>
          <strong style={{ fontSize: 12 }}>
            {completed}/{target} đơn để lên {data?.nextTierName ?? 'Kim cương'}
          </strong>
          <div className="small muted">
            Tích luỹ thêm {remaining} đơn để mở khoá ưu đãi vận chuyển cao cấp.
          </div>
        </Card>
        {notice && (
          <div style={{ marginTop: 10 }}>
            <Banner tone="success">{notice}</Banner>
          </div>
        )}
        <Eyebrow>{vi.sections.coupons}</Eyebrow>
        <div className="stack">
          {(data?.vouchers ?? []).map((voucher) => (
            <button
              type="button"
              className="voucher"
              key={voucher.id}
              style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
              onClick={() => void activateVoucher(voucher.code)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <strong>{voucher.title}</strong>
                <Pill tone={voucher.status === 'ACTIVE' ? 'green' : 'gold'}>
                  {voucher.expiryLabel}
                </Pill>
              </div>
              <small>{voucher.description} · Mã: {voucher.code}</small>
            </button>
          ))}
        </div>
        <div style={{ marginTop: 14 }}>
          <Banner tone="warning">Không áp cho đơn tự gửi hoặc đơn bị huỷ. Chạm vào voucher để chọn áp dụng.</Banner>
        </div>
      </div>
    </Frame>
  );
}

function DemoPairingScreen({ typeClass, forcePaired }: { typeClass: string; forcePaired: boolean }) {
  const { data, mutate } = useSWR<{
    session: {
      sessionCode: string;
      matchNumber: string;
      lockerName: string;
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
      pairedMemberName: string | null;
    };
    cells: Array<{ id: string; state: string }>;
    events: Array<{ id: string; time: string; message: string }>;
  }>('/api/pairing', swrJsonFetcher, { refreshInterval: 3000 });

  const [creating, setCreating] = useState(false);

  async function createNewSession() {
    setCreating(true);
    await apiRequest('/api/pairing', { method: 'POST', body: { lockerId: 'sunrise' } });
    setCreating(false);
    await mutate();
  }

  async function approveDemoNow() {
    await apiRequest('/api/pairing/respond', {
      method: 'POST',
      body: { sessionCode: data?.session.sessionCode, decision: 'approve' },
    });
    await mutate();
  }

  const paired = forcePaired || data?.session.status === 'APPROVED';
  const sessionCode = data?.session.sessionCode ?? '7K2F';
  const matchNumber = data?.session.matchNumber ?? '47';

  return (
    <Frame wide className={typeClass}>
      <div className="topbar">
        <BrandMark />
        <div className="sync">
          <Wifi size={14} />
          {paired ? `Đã kết nối 1 điện thoại (${data?.session.pairedMemberName ?? 'Thành viên'})` : 'Đã đồng bộ'}
        </div>
      </div>
      <div className="hero">
        <div className="eyebrow-top">TRÌNH CHIẾU VẬN HÀNH</div>
        <h1>Ghép đôi máy tính và điện thoại</h1>
        <p>Đồng bộ một phiên gửi nhận trên nhiều thiết bị.</p>
      </div>
      <div className="demo-layout">
        <div className="stack">
          <div className="admin-sections" style={{ marginTop: 0 }}>
            <Card className="hero-center">
              <Eyebrow>{paired ? 'ĐÃ KẾT NỐI' : 'CHỜ GHÉP ĐÔI'}</Eyebrow>
              <QR
                size="large"
                value={`smartlocker://pair?session=${sessionCode}&match=${matchNumber}`}
                label={`Mã QR ghép đôi phiên ${sessionCode}`}
              />
              <div style={{ marginTop: 12 }}>
                <Pill tone={paired ? 'green' : 'blue'}>
                  {paired
                    ? `Đã kết nối · Số khớp ${matchNumber}`
                    : `Mã phiên ${sessionCode} · Số khớp ${matchNumber}`}
                </Pill>
              </div>
              <p className="small muted">Quét mã bằng ứng dụng SmartLocker trên điện thoại</p>
              <div className="table-action" style={{ justifyContent: 'center', marginTop: 10 }}>
                <Link href={`/device/confirm?code=${encodeURIComponent(sessionCode)}`} className="chip">
                  Mở màn hình xác nhận ĐT
                </Link>
                {!paired ? (
                  <button type="button" className="chip" onClick={() => void approveDemoNow()}>
                    Xác nhận ngay
                  </button>
                ) : (
                  <button type="button" className="chip" disabled={creating} onClick={() => void createNewSession()}>
                    Tạo phiên mới
                  </button>
                )}
              </div>
            </Card>
            <Card>
              <Eyebrow>TỦ {data?.session.lockerName?.toUpperCase() ?? 'SUNRISE A12'}</Eyebrow>
              <div className="locker-grid">
                {(data?.cells ?? []).map((cell) => (
                  <div key={cell.id} className="locker-cell" data-state={cell.state}>
                    {cell.id}
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 12 }}>
                <StatusDot />
              </div>
            </Card>
          </div>
          <Card>
            <Eyebrow right={<span className="small muted">{data?.events.length ?? 0} sự kiện gần nhất</span>}>
              Nhật ký sự kiện
            </Eyebrow>
            {(data?.events ?? []).map((event) => (
              <div className="event" key={event.id}>
                {event.time} · {event.message}
              </div>
            ))}
          </Card>
        </div>
        <div className="phone-frame">
          <div className="phone-screen">
            <div className="phone-notch" />
            <div className="app-header" style={{ background: palette.sender }}>
              <span className="header-mark">
                <Package size={18} />
              </span>
              <div>
                <div className="header-kicker">SMARTLOCKER AI</div>
                <div className="header-title">Người gửi · Bảo mật</div>
              </div>
            </div>
            <div className="main-screen">
              <div className="eyebrow-top">BƯỚC 1/3</div>
              <h2 style={{ fontSize: 18, margin: '7px 0' }}>Thông tin người gửi</h2>
              <div className="stack">
                <Field label="Họ và tên" value="Nguyễn Văn Minh" />
                <Field label="Số điện thoại" value="0901 234 118" />
                <Card>
                  <div className="eyebrow-top">GIÁ TRỊ ĐƠN</div>
                  <strong>3.200.000 đ</strong>
                </Card>
                <Link href="/send/1" className="primary-button" style={{ background: palette.sender, color: '#fff' }}>
                  Tiếp tục <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="mobile-tabs" style={{ marginTop: 18 }}>
        <Link href="/demo">Chờ ghép đôi</Link>
        <Link href="/demo?paired=1">Đã ghép đôi</Link>
      </div>
    </Frame>
  );
}

export default function SmartLockerApp({
  route,
  query = '',
  initialTracking,
  initialLockers,
  initialVerification,
}: {
  route: string;
  query?: string;
  initialTracking?: TrackingData;
  initialLockers?: LockersData;
  initialVerification?: VerificationSnapshot;
}) {
  const [large, setLarge] = useState(false);
  const [kids, setKids] = useState(false);

  useEffect(() => {
    apiRequest<{ largeType: boolean; childrenMode: boolean }>('/api/preferences').then((res) => {
      if (res.ok) {
        setLarge(res.data.largeType);
        setKids(res.data.childrenMode);
      }
    });
  }, []);

  function updateLarge(next: boolean) {
    setLarge(next);
    void apiRequest('/api/preferences', { method: 'PUT', body: { largeType: next } });
  }

  function updateKids(next: boolean) {
    setKids(next);
    void apiRequest('/api/preferences', { method: 'PUT', body: { childrenMode: next } });
  }

  const params = new URLSearchParams(query);
  const stateParam = params.get('state') ?? '';
  const modelState = (
    ['valid', 'loading', 'error', 'empty', 'offline', 'locked'].includes(stateParam)
      ? stateParam
      : 'ready'
  ) as DemoState;

  if (route === '/compact') {
    const tabParam = params.get('tab');
    const initialTab =
      tabParam === 'send' || tabParam === 'receive' || tabParam === 'lockers' ? tabParam : 'home';
    return <CompactPreview initialTab={initialTab} />;
  }

  if (['/login', '/register', '/verify-phone', '/member', '/device/confirm', '/track'].includes(route)) {
    return <AccountExperience route={route} query={query} state={modelState} />;
  }
  if (['/kiosk', '/kiosk/send', '/kiosk/verify', '/kiosk/items', '/kiosk/success', '/kiosk/member', '/kiosk/receive'].includes(route)) {
    return <KioskExperience route={route} query={query} state={modelState} />;
  }

  const paired = params.get('paired') === '1';
  const typeClass = `${large ? 'large-type' : ''} ${kids ? 'children-mode' : ''}`;
  const settings = (
    <div className="switches">
      <label className="switch-label">
        <input aria-label={vi.large} type="checkbox" checked={large} onChange={(e) => updateLarge(e.target.checked)} />
        {vi.large}
      </label>
      <label className="switch-label">
        <input aria-label={vi.children} type="checkbox" checked={kids} onChange={(e) => updateKids(e.target.checked)} />
        {vi.children}
      </label>
    </div>
  );
  const kidsNote = kids ? <div className="children-note">{vi.adultNote}</div> : null;

  if (route === '/') {
    return (
      <Frame className={typeClass}>
        <Topbar index={false} />
        <div className="hero hero-center home-hero">
          <div className="eyebrow-top">GỬI NHẬN DỄ DÀNG · AN TÂM MỖI NGÀY</div>
          <h1>{vi.home}</h1>
          <p>Chọn một bước, phần còn lại cứ để SmartLocker hỗ trợ bạn.</p>
        </div>
        <div className="role-list" style={{ marginBottom: 20 }}>
          <Link href="/send/1" className="role-card sender">
            <span className="role-icon"><Icons.Upload size={26} /></span>
            <span className="role-copy">
              <strong>Tôi muốn gửi đồ</strong>
              <small>Tại tủ 24/7 · Lấy tận nhà · Quốc tế</small>
            </span>
            <ArrowRight className="role-arrow" />
          </Link>
          <Link href="/receive" className="role-card receiver">
            <span className="role-icon"><Icons.Download size={26} /></span>
            <span className="role-copy">
              <strong>Tôi muốn nhận hàng</strong>
              <small>Mở tủ QR/CCCD · Giao tận nhà</small>
            </span>
            <ArrowRight className="role-arrow" />
          </Link>
        </div>
        <div className="home-service-head">
          <span>DỊCH VỤ NỔI BẬT</span>
          <span>Chạm chọn nhanh</span>
        </div>
        <div className="index-links" style={{ marginBottom: 18 }}>
          <Link href="/send/1?mode=home" className="index-link">
            <span className="index-num"><Truck size={14} /></span>
            <span><strong>Shipper lấy tận nhà</strong></span>
            <span className="service-tag">Từ 22k</span>
          </Link>
          <Link href="/receive?mode=home" className="index-link">
            <span className="index-num"><Home size={14} /></span>
            <span><strong>Nhận hàng tận nhà</strong></span>
            <span className="service-tag green">Tới cửa</span>
          </Link>
          <Link href="/send/1?mode=international" className="index-link">
            <span className="index-num"><Globe size={14} /></span>
            <span><strong>Gửi hàng Quốc tế</strong></span>
            <span className="service-tag hot">6 nước</span>
          </Link>
          <Link href="/cold" className="index-link">
            <span className="index-num"><Snowflake size={14} /></span>
            <span><strong>Tủ giữ nhiệt 2–8°C</strong></span>
            <span className="service-tag">Lạnh</span>
          </Link>
        </div>
        {kidsNote}
        <nav className="new-model-entry-links" aria-label="Trải nghiệm tài khoản và tủ">
          <Link href="/login">Đăng nhập thành viên</Link>
          <Link href="/kiosk">Trải nghiệm màn hình tủ</Link>
          <Link href="/track">Theo dõi không cần tài khoản</Link>
        </nav>
        <div className="support">
          {vi.helper}
          {settings}
        </div>
        <PrototypeBottomTabs active="home" />
      </Frame>
    );
  }

  if (route === '/screens') return <ScreenIndex />;

  if (initialVerification && ['/receive', '/receive/order', '/receive/verify', '/receive/pay', '/receive/done'].includes(route)) {
    return <ReceiverVerification key={`${route}:${query}`} route={route} query={query} initialVerification={initialVerification} />;
  }

  if (['/send/1', '/send/2', '/send/3', '/send/done'].includes(route)) {
    return <SendFlowScreens route={route} query={query} typeClass={typeClass} kids={kids} />;
  }

  if (
    route.startsWith('/orders/') ||
    ['/send/error', '/lockers', '/settings/security', '/shares', '/disputes', '/carry', '/cold', '/family', '/rewards', '/receive/done'].includes(route)
  ) {
    return (
      <PrototypeScreens
        route={route}
        className={typeClass}
        large={large}
        setLarge={updateLarge}
        kids={kids}
        setKids={updateKids}
        initialTracking={initialTracking}
        initialLockers={initialLockers}
      />
    );
  }

  if (route === '/account/membership') return <MembershipScreen typeClass={typeClass} />;
  if (route === '/admin') return <AdminDashboard typeClass={typeClass} />;
  if (route === '/demo') return <DemoPairingScreen typeClass={typeClass} forcePaired={paired} />;

  return (
    <Frame>
      <Topbar />
      <div className="hero">
        <h1>Không tìm thấy màn hình</h1>
        <p>Chọn một màn hình trong thư viện để tiếp tục.</p>
      </div>
      <PrimaryButton href="/screens">Mở danh sách màn hình</PrimaryButton>
    </Frame>
  );
}
