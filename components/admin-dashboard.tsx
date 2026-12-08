'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { apiRequest, swrJsonFetcher } from '@/lib/api'
import { vi } from '@/lib/i18n/vi'
import {
  Banner,
  BrandMark,
  Card,
  Eyebrow,
  Field,
  MainShell,
  Pill,
  StateControls,
} from '@/components/ui-kit'

type AdminOverviewData = {
  dateLabel: string
  metrics: Array<{ label: string; value: string; delta: string }>
  hourlyOrders: Array<{ hour: string; value: number }>
  activeLocker?: {
    id: string
    code: string
    name: string
    city: string
    unlockQueueCount: number
  } | null
  lockersList?: Array<{
    id: string
    code: string
    name: string
    city: string
    availableCount: number
    totalCount: number
  }>
  cells: Array<{
    id: string
    code: string
    size: string
    compartmentType?: string
    state: 'Trống' | 'Đang giữ' | 'Có hàng' | 'Đang mở' | 'Lỗi'
    rawState: string
    currentOrderId: string | null
  }>
  riskQueue: Array<{
    code: string
    riskScore: number
    riskLevel: string
    riskLabel: string
    reason: string
    declaredValue: number
    senderName: string
    decision: string
  }>
  orders: Array<{
    code: string
    serviceMode?: string
    fragile?: boolean
    itemName: string
    senderName: string
    receiverName: string
    declaredValue: number
    totalAmount: number
    status: string
    paymentStatus: string
    riskScore: number
    riskDecision: string
    lockerName: string
    cellCode: string
    createdAt: string
  }>
  overdueOrders: Array<{
    code: string
    receiverName: string
    receiverPhone: string
    lockerName: string
    cellCode: string
    pickupDeadlineAt: string | null
  }>
  disputes: Array<{
    id: string
    orderCode: string
    reason: string
    status: string
    createdAt: string
  }>
  auditLogs: Array<{
    id: string
    category: string
    severity: string
    actor: string
    targetId: string | null
    message: string
    time: string
  }>
}

export function AdminDashboard({ typeClass }: { typeClass: string }) {
  const [adminLockerId, setAdminLockerId] = useState('sunrise')
  const { data, mutate } = useSWR<AdminOverviewData>(
    `/api/admin/overview?lockerId=${encodeURIComponent(adminLockerId)}`,
    swrJsonFetcher,
    { refreshInterval: 8_000 }
  )
  const [activeNav, setActiveNav] = useState(0)
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [emergencyCell, setEmergencyCell] = useState('A01')
  const [emergencyReason, setEmergencyReason] = useState('')
  const [selectedCell, setSelectedCell] = useState<AdminOverviewData['cells'][number] | null>(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleRiskDecision(orderCode: string, decision: 'APPROVE' | 'HOLD' | 'REJECT') {
    setBusy(true)
    setError('')
    setFeedback('')
    const res = await apiRequest(`/api/admin/risk/${encodeURIComponent(orderCode)}`, {
      method: 'POST',
      body: { decision },
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setFeedback(`Đã cập nhật quyết định ${decision} cho đơn ${orderCode}.`)
    await mutate()
  }

  async function handleEmergencySubmit() {
    setBusy(true)
    setError('')
    setFeedback('')
    const res = await apiRequest<{ ok: boolean; message: string }>('/api/admin/emergency-open', {
      method: 'POST',
      body: { lockerId: adminLockerId, cellCode: emergencyCell, reason: emergencyReason },
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setEmergencyReason('')
    setEmergencyOpen(false)
    setFeedback(res.data.message)
    await mutate()
  }

  async function handleChangeCellState(cellId: string, nextState: string) {
    setBusy(true)
    const res = await apiRequest(`/api/admin/cells/${encodeURIComponent(cellId)}`, {
      method: 'PATCH',
      body: { state: nextState },
    })
    setBusy(false)
    if (res.ok) {
      setFeedback(`Đã chuyển trạng thái ngăn sang ${nextState}.`)
      setSelectedCell(null)
      await mutate()
    }
  }

  function exportReport() {
    window.location.href = '/api/admin/export'
  }

  const metrics = data?.metrics ?? []
  const hourly = data?.hourlyOrders ?? []
  const cells = data?.cells ?? []
  const riskQueue = data?.riskQueue ?? []

  return (
    <MainShell role="sender" wide>
      <div className={typeClass}>
        <div className="admin-layout">
          <aside className="admin-sidebar">
            <BrandMark />
            <nav className="admin-nav">
              {vi.adminNav.map((item, i) => (
                <a
                  key={item}
                  href={`#admin-tab-${i}`}
                  className={activeNav === i ? 'active' : ''}
                  onClick={(e) => {
                    e.preventDefault()
                    setActiveNav(i)
                  }}
                >
                  {item}
                </a>
              ))}
            </nav>
            <div className="divider" />
            <div className="small muted">QUYỀN TRUY CẬP</div>
            <div className="small" style={{ marginTop: 6 }}>
              Quản lý vận hành · Cấp 3
            </div>
          </aside>

          <div className="admin-main">
            <div className="admin-heading">
              <div className="hero">
                <div className="eyebrow-top">{data?.dateLabel ?? 'TỔNG QUAN VẬN HÀNH'}</div>
                <h1>{vi.adminNav[activeNav] ?? vi.admin}</h1>
                <p>Dữ liệu vận hành trực tiếp từ cơ sở dữ liệu SmartLocker AI.</p>
              </div>
              <button
                type="button"
                className="emergency"
                onClick={() => {
                  setEmergencyOpen(!emergencyOpen)
                  setError('')
                }}
              >
                Mở ngăn khẩn cấp
              </button>
            </div>

            {feedback && (
              <div style={{ marginBottom: 12 }}>
                <Banner tone="success">{feedback}</Banner>
              </div>
            )}
            {error && (
              <div style={{ marginBottom: 12 }}>
                <Banner tone="error">{error}</Banner>
              </div>
            )}

            {emergencyOpen && (
              <div className="modal-demo" role="dialog" aria-label="Mở ngăn khẩn cấp">
                <strong>Mở ngăn khẩn cấp (ghi nhật ký bảo mật)</strong>
                <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 10, marginTop: 8 }}>
                  <Field
                    label="Mã ngăn"
                    value={emergencyCell}
                    onChange={setEmergencyCell}
                    placeholder="A01 / B2"
                  />
                  <Field
                    label="Lý do bắt buộc"
                    value={emergencyReason}
                    onChange={setEmergencyReason}
                    placeholder="Nhập lý do để tiếp tục (vd: Khách quên đồ cần hỗ trợ)"
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button
                    type="button"
                    className="emergency"
                    disabled={busy}
                    onClick={() => void handleEmergencySubmit()}
                  >
                    {busy ? 'Đang gửi lệnh…' : 'Xác nhận thao tác'}
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => setEmergencyOpen(false)}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}

            {/* Tab 0: Tổng quan */}
            {activeNav === 0 && (
              <>
                <div className="wide-grid">
                  {metrics.map((item) => (
                    <Card key={item.label} className="metric">
                      <div className="metric-label">{item.label}</div>
                      <div className="metric-value">{item.value}</div>
                      <div className="metric-delta">{item.delta}</div>
                    </Card>
                  ))}
                </div>

                <div className="admin-sections">
                  <Card>
                    <Eyebrow right={<span className="small muted">Hôm nay</span>}>
                      Đơn theo giờ
                    </Eyebrow>
                    <div className="chart">
                      {hourly.map((bar) => (
                        <div key={bar.hour} className="bar-col">
                          <span className="bar" style={{ height: `${bar.value}%` }} />
                          <span className="bar-label">{bar.hour}</span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card>
                    <Eyebrow
                      right={
                        <select
                          className="select-like"
                          style={{ width: 'auto', height: 32, fontSize: 10 }}
                          value={adminLockerId}
                          onChange={(e) => {
                            setAdminLockerId(e.target.value)
                            setSelectedCell(null)
                          }}
                        >
                          {(data?.lockersList ?? []).map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name} ({l.availableCount}/{l.totalCount} trống)
                            </option>
                          ))}
                        </select>
                      }
                    >
                      Tủ và ngăn
                    </Eyebrow>
                    <div className="locker-grid">
                      {cells.map((cell) => (
                        <button
                          type="button"
                          key={cell.id}
                          className="locker-cell"
                          data-state={cell.state}
                          title={`${cell.code} · ${cell.state} · cỡ ${cell.size}`}
                          onClick={() => setSelectedCell(cell)}
                        >
                          {cell.code}
                        </button>
                      ))}
                    </div>
                    <div className="legend" style={{ marginTop: 11 }}>
                      <span>
                        <i />
                        Trống
                      </span>
                      <span>
                        <i className="gold" />
                        Có hàng
                      </span>
                      <span>
                        <i className="red" />
                        Lỗi
                      </span>
                    </div>
                  </Card>
                </div>

                {selectedCell && (
                  <Card style={{ marginTop: 14 }}>
                    <Eyebrow right={<button type="button" className="chip" onClick={() => setSelectedCell(null)}>Đóng</button>}>
                      Điều khiển ngăn {selectedCell.code} ({selectedCell.state} · cỡ {selectedCell.size})
                    </Eyebrow>
                    <div className="table-action">
                      <button type="button" disabled={busy} onClick={() => void handleChangeCellState(selectedCell.id, 'AVAILABLE')}>Đặt Trống</button>
                      <button type="button" disabled={busy} onClick={() => void handleChangeCellState(selectedCell.id, 'OPENING')}>Mở ngăn</button>
                      <button type="button" disabled={busy} onClick={() => void handleChangeCellState(selectedCell.id, 'FAULT')}>Báo lỗi / Bảo trì</button>
                    </div>
                  </Card>
                )}

                <Card style={{ marginTop: 14 }}>
                  <Eyebrow
                    right={
                      <button type="button" className="chip" onClick={exportReport}>
                        Xuất hồ sơ
                      </button>
                    }
                  >
                    Hàng đợi duyệt rủi ro
                  </Eyebrow>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Mã đơn</th>
                          <th>Điểm rủi ro</th>
                          <th>Lý do</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {riskQueue.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="small muted">
                              Không còn đơn nào chờ duyệt rủi ro.
                            </td>
                          </tr>
                        ) : (
                          riskQueue.map((row) => (
                            <tr key={row.code}>
                              <td>
                                <strong>{row.code}</strong>
                              </td>
                              <td>
                                <Pill tone={row.riskScore >= 70 ? 'red' : row.riskScore >= 40 ? 'gold' : 'blue'}>
                                  {row.riskLabel}
                                </Pill>
                              </td>
                              <td>{row.reason}</td>
                              <td>
                                <div className="table-action">
                                  <button type="button" disabled={busy} onClick={() => void handleRiskDecision(row.code, 'APPROVE')}>Duyệt</button>
                                  <button type="button" disabled={busy} onClick={() => void handleRiskDecision(row.code, 'HOLD')}>Giữ</button>
                                  <button type="button" disabled={busy} onClick={() => void handleRiskDecision(row.code, 'REJECT')}>Từ chối</button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )}

            {/* Tab 1: Tủ và ngăn */}
            {activeNav === 1 && (
              <div className="stack">
                <Card>
                  <Eyebrow right={<span className="small muted">Giao thức mạch khóa IoT</span>}>
                    Kết nối phần cứng trạm {data?.activeLocker?.name ?? 'Sunrise A12'} ({data?.activeLocker?.code ?? 'SUNRISE-A12'})
                  </Eyebrow>
                  <div className="small muted" style={{ marginBottom: 8 }}>
                    Endpoint mạch ESP32/RS485 Poll: <code>/api/hardware?lockerCode={data?.activeLocker?.code ?? 'SUNRISE-A12'}</code> · Đang chờ kích relay mở khoá:{' '}
                    <strong>{data?.activeLocker?.unlockQueueCount ?? 0} khoang</strong>
                  </div>
                  <div className="chip-row">
                    {(data?.lockersList ?? []).map((l) => (
                      <button
                        type="button"
                        key={l.id}
                        className={`chip ${adminLockerId === l.id ? 'active' : ''}`}
                        onClick={() => {
                          setAdminLockerId(l.id)
                          setSelectedCell(null)
                        }}
                      >
                        {l.name} ({l.availableCount}/{l.totalCount} trống)
                      </button>
                    ))}
                  </div>
                </Card>
                <Card>
                  <Eyebrow right={<span className="small muted">Bấm vào ngăn để điều khiển trạng thái</span>}>
                    Sơ đồ khoang {data?.activeLocker?.name ?? 'Sunrise A12'} ({cells.length} khoang)
                  </Eyebrow>
                  <div className="locker-grid">
                    {cells.map((cell) => (
                      <button
                        type="button"
                        key={cell.id}
                        className="locker-cell"
                        data-state={cell.state}
                        onClick={() => setSelectedCell(cell)}
                      >
                        {cell.code}
                      </button>
                    ))}
                  </div>
                  {selectedCell && (
                    <div style={{ marginTop: 14 }}>
                      <p className="small">
                        Đang chọn: <strong>Khoang {selectedCell.code}</strong> · Trạng thái:{' '}
                        <strong>{selectedCell.state}</strong> · Cỡ {selectedCell.size}
                        {selectedCell.compartmentType === 'COLD' ? ' · Khoang lạnh 2–8°C' : ''}
                      </p>
                      <div className="table-action" style={{ marginTop: 8 }}>
                        <button type="button" onClick={() => void handleChangeCellState(selectedCell.id, 'AVAILABLE')}>Đặt Trống</button>
                        <button type="button" onClick={() => void handleChangeCellState(selectedCell.id, 'OPENING')}>Kích mở khoá (Relay)</button>
                        <button type="button" onClick={() => void handleChangeCellState(selectedCell.id, 'OCCUPIED')}>Đánh dấu Có hàng</button>
                        <button type="button" onClick={() => void handleChangeCellState(selectedCell.id, 'FAULT')}>Báo lỗi</button>
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            )}

            {/* Tab 2: Đơn hàng */}
            {activeNav === 2 && (
              <Card>
                <Eyebrow right={<button type="button" className="chip" onClick={exportReport}>Xuất CSV</button>}>
                  Tất cả đơn hàng ({data?.orders.length ?? 0})
                </Eyebrow>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Người gửi → Người nhận</th>
                        <th>Tủ / Ngăn</th>
                        <th>Tổng phí</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.orders ?? []).map((o) => (
                        <tr key={o.code}>
                          <td>
                            <strong>{o.code}</strong>{' '}
                            <Pill tone={o.serviceMode === 'INTERNATIONAL' ? 'gold' : o.serviceMode === 'HOME' ? 'green' : 'gray'}>
                              {o.serviceMode === 'INTERNATIONAL' ? 'Quốc tế' : o.serviceMode === 'HOME' ? 'Tận nhà' : 'Tại tủ'}
                            </Pill>
                          </td>
                          <td>{o.senderName} → {o.receiverName}</td>
                          <td>{o.lockerName} · {o.cellCode}</td>
                          <td>{o.totalAmount.toLocaleString('vi-VN')} đ</td>
                          <td><Pill tone={o.status === 'COMPLETED' ? 'green' : o.status === 'HELD' || o.status === 'REJECTED' ? 'red' : 'blue'}>{o.status}</Pill></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Tab 3: Duyệt rủi ro */}
            {activeNav === 3 && (
              <Card>
                <Eyebrow>Hàng đợi duyệt rủi ro ({riskQueue.length})</Eyebrow>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Giá trị khai báo</th>
                        <th>Điểm rủi ro</th>
                        <th>Lý do</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {riskQueue.length === 0 ? (
                        <tr><td colSpan={5} className="small muted">Tất cả đơn rủi ro đã được xử lý.</td></tr>
                      ) : (
                        riskQueue.map((row) => (
                          <tr key={row.code}>
                            <td><strong>{row.code}</strong></td>
                            <td>{row.declaredValue.toLocaleString('vi-VN')} đ</td>
                            <td><Pill tone={row.riskScore >= 70 ? 'red' : 'gold'}>{row.riskLabel}</Pill></td>
                            <td>{row.reason}</td>
                            <td>
                              <div className="table-action">
                                <button type="button" onClick={() => void handleRiskDecision(row.code, 'APPROVE')}>Duyệt</button>
                                <button type="button" onClick={() => void handleRiskDecision(row.code, 'HOLD')}>Giữ</button>
                                <button type="button" onClick={() => void handleRiskDecision(row.code, 'REJECT')}>Từ chối</button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Tab 4: Đơn quá hạn */}
            {activeNav === 4 && (
              <Card>
                <Eyebrow>Đơn quá hạn lấy hàng ({data?.overdueOrders.length ?? 0})</Eyebrow>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Người nhận</th>
                        <th>Tủ / Ngăn</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.overdueOrders ?? []).length === 0 ? (
                        <tr><td colSpan={4} className="small muted">Không có đơn quá hạn.</td></tr>
                      ) : (
                        (data?.overdueOrders ?? []).map((o) => (
                          <tr key={o.code}>
                            <td><strong>{o.code}</strong></td>
                            <td>{o.receiverName} ({o.receiverPhone})</td>
                            <td>{o.lockerName} · {o.cellCode}</td>
                            <td>
                              <button
                                type="button"
                                className="chip"
                                onClick={() => {
                                  setEmergencyCell(o.cellCode)
                                  setEmergencyReason(`Thu hồi đơn quá hạn ${o.code}`)
                                  setEmergencyOpen(true)
                                }}
                              >
                                Mở thu hồi
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Tab 5: Báo cáo & Khiếu nại */}
            {activeNav === 5 && (
              <div className="stack">
                <Card>
                  <Eyebrow right={<button type="button" className="chip" onClick={exportReport}>Tải file CSV</button>}>
                    Báo cáo vận hành & khiếu nại ({data?.disputes.length ?? 0} khiếu nại)
                  </Eyebrow>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Đơn hàng</th>
                          <th>Nội dung khiếu nại</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(data?.disputes ?? []).length === 0 ? (
                          <tr><td colSpan={3} className="small muted">Chưa có khiếu nại nào được gửi.</td></tr>
                        ) : (
                          (data?.disputes ?? []).map((d) => (
                            <tr key={d.id}>
                              <td><strong>{d.orderCode}</strong></td>
                              <td>{d.reason}</td>
                              <td><Pill tone="gold">{d.status}</Pill></td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {/* Tab 6: Nhật ký */}
            {activeNav === 6 && (
              <Card>
                <Eyebrow right={<span className="small muted">{data?.auditLogs.length ?? 0} bản ghi mới nhất</span>}>
                  Nhật ký sự kiện & bảo mật
                </Eyebrow>
                {(data?.auditLogs ?? []).map((log) => (
                  <div className="event" key={log.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span>
                      <strong>{log.time}</strong> · [{log.category}] {log.message}
                    </span>
                    <Pill tone={log.severity === 'CRITICAL' ? 'red' : log.severity === 'WARNING' ? 'gold' : 'blue'}>
                      {log.actor}
                    </Pill>
                  </div>
                ))}
              </Card>
            )}
          </div>
        </div>
      </div>
      <StateControls />
    </MainShell>
  )
}
