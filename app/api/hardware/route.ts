import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { recordAuditLog } from '@/lib/server/audit'

/**
 * Giao thức REST chuẩn cho mạch điều khiển phần cứng tủ khóa (ESP32 / STM32 / RS485 Lock Controller / Mini PC):
 * - GET /api/hardware?lockerId=sunrise (hoặc ?lockerCode=SUNRISE-A12):
 *   Mạch phần cứng poll danh sách khoang cần kích hoạt relay mở khoá (OPENING) và cấu hình nhiệt độ khoang lạnh.
 * - POST /api/hardware:
 *   Mạch phần cứng gửi sự kiện cảm biến thực tế:
 *   + DROP_OFF_CLOSED: Cảm biến cửa từ báo khách gửi đã bỏ kiện hàng vào ngăn & đóng cửa (RESERVED -> OCCUPIED)
 *   + PICKUP_DOOR_CLOSED: Cảm biến cửa từ báo khách nhận đã lấy hàng & đóng cửa (OPENING -> AVAILABLE, giải phóng khoang!)
 *   + QR_SCANNED: Đầu đọc QR tại tủ quét mã gửi (SL-DROP-...) để mở khoang bỏ hàng
 *   + TEMPERATURE_TELEMETRY: Cảm biến nhiệt độ báo nhiệt độ thực của khoang lạnh
 *   + CELL_FAULT: Cảnh báo kẹt khoá / cạy cửa bất thường
 */
export async function GET(request: NextRequest) {
  const lockerId = request.nextUrl.searchParams.get('lockerId')
  const lockerCode = request.nextUrl.searchParams.get('lockerCode')?.trim().toUpperCase()

  const locker = lockerCode
    ? await prisma.locker.findUnique({
        where: { code: lockerCode },
        include: { cells: { orderBy: { code: 'asc' } } },
      })
    : await prisma.locker.findUnique({
        where: { id: lockerId || 'sunrise' },
        include: { cells: { orderBy: { code: 'asc' } } },
      })

  if (!locker) {
    return NextResponse.json({ error: 'Không tìm thấy trạm tủ phần cứng.' }, { status: 404 })
  }

  const unlockQueue = locker.cells
    .filter((c) => c.state === 'OPENING')
    .map((c) => ({
      cellId: c.id,
      cellCode: c.code,
      relayPulseMs: 800,
      orderCode: c.currentOrderId,
    }))

  const coldTargets = locker.cells
    .filter((c) => c.compartmentType === 'COLD')
    .map((c) => ({
      cellCode: c.code,
      targetMinC: 2.0,
      targetMaxC: 8.0,
      currentTempC: c.temperatureC ?? 4.4,
    }))

  return NextResponse.json({
    ok: true,
    locker: {
      id: locker.id,
      code: locker.code,
      name: locker.name,
      city: locker.city,
      online: locker.online,
      totalCells: locker.cells.length,
    },
    unlockQueue,
    coldTargets,
    cellsSummary: {
      available: locker.cells.filter((c) => c.state === 'AVAILABLE').length,
      reserved: locker.cells.filter((c) => c.state === 'RESERVED').length,
      occupied: locker.cells.filter((c) => c.state === 'OCCUPIED').length,
      opening: unlockQueue.length,
      fault: locker.cells.filter((c) => c.state === 'FAULT').length,
    },
    serverTime: new Date().toISOString(),
  })
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    event?:
      | 'DROP_OFF_CLOSED'
      | 'PICKUP_DOOR_CLOSED'
      | 'QR_SCANNED'
      | 'TEMPERATURE_TELEMETRY'
      | 'CELL_FAULT'
    lockerId?: string
    lockerCode?: string
    cellCode?: string
    orderCode?: string
    qrPayload?: string
    measuredWeightKg?: number
    degrees?: number
    reason?: string
  } | null

  if (!body?.event) {
    return NextResponse.json({ error: 'Thiếu loại sự kiện phần cứng (event).' }, { status: 400 })
  }

  const locker = body.lockerCode
    ? await prisma.locker.findUnique({ where: { code: body.lockerCode.trim().toUpperCase() } })
    : await prisma.locker.findUnique({ where: { id: body.lockerId || 'sunrise' } })

  if (!locker) {
    return NextResponse.json({ error: 'Không tìm thấy trạm tủ.' }, { status: 404 })
  }

  // 1. Đầu đọc QR tại tủ quét mã gửi hàng của người gửi
  if (body.event === 'QR_SCANNED') {
    const payload = (body.qrPayload ?? '').trim()
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ dropQrToken: payload }, { code: payload.toUpperCase() }],
      },
    })

    if (!order) {
      return NextResponse.json({ error: 'Mã QR không hợp lệ hoặc không tồn tại.' }, { status: 404 })
    }

    const cellCode = order.assignedCellCode ?? 'A01'
    await prisma.lockerCell.updateMany({
      where: { lockerId: locker.id, code: cellCode },
      data: { state: 'OPENING', currentOrderId: order.code },
    })

    await recordAuditLog({
      category: 'LOCKER',
      actor: `Đầu đọc QR · ${locker.code}`,
      targetId: cellCode,
      message: `Quét mã gửi đơn ${order.code} hợp lệ → Kích relay mở khoang ${cellCode}`,
    })

    return NextResponse.json({
      ok: true,
      action: 'UNLOCK_FOR_DROP_OFF',
      lockerId: locker.id,
      cellCode,
      orderCode: order.code,
    })
  }

  // 2. Cảm biến cửa từ xác nhận người gửi đã bỏ hàng vào khoang & đóng cửa (RESERVED/OPENING -> OCCUPIED)
  if (body.event === 'DROP_OFF_CLOSED') {
    const cellCode = (body.cellCode ?? '').trim().toUpperCase()
    const cell = await prisma.lockerCell.findFirst({
      where: { lockerId: locker.id, code: cellCode },
    })
    if (!cell) {
      return NextResponse.json({ error: `Không tìm thấy khoang ${cellCode}.` }, { status: 404 })
    }

    const targetOrderCode = body.orderCode?.trim().toUpperCase() || cell.currentOrderId
    await prisma.lockerCell.update({
      where: { id: cell.id },
      data: { state: 'OCCUPIED', currentOrderId: targetOrderCode ?? null },
    })

    if (targetOrderCode) {
      const order = await prisma.order.findUnique({ where: { code: targetOrderCode } })
      if (order) {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            status: order.originLockerId === order.destLockerId ? 'READY_FOR_PICKUP' : 'DROPPED_OFF',
            ...(typeof body.measuredWeightKg === 'number'
              ? { estimatedWeightKg: body.measuredWeightKg }
              : {}),
          },
        })
      }
    }

    await recordAuditLog({
      category: 'LOCKER',
      actor: `Cảm biến cửa · ${locker.code}`,
      targetId: cell.code,
      message: `Khoang ${cell.code} đã đóng sau khi nhận kiện hàng ${targetOrderCode ?? ''} (cân thực tế: ${body.measuredWeightKg ?? 'chuẩn'} kg) → chuyển trạng thái CÓ HÀNG`,
    })

    return NextResponse.json({ ok: true, cellCode: cell.code, newState: 'OCCUPIED' })
  }

  // 3. Cảm biến cửa từ xác nhận người nhận đã lấy hàng & đóng cửa (OPENING -> AVAILABLE)
  if (body.event === 'PICKUP_DOOR_CLOSED') {
    const cellCode = (body.cellCode ?? '').trim().toUpperCase()
    let cell = cellCode
      ? await prisma.lockerCell.findFirst({ where: { lockerId: locker.id, code: cellCode } })
      : null

    if (!cell && body.orderCode) {
      const order = await prisma.order.findUnique({
        where: { code: body.orderCode.trim().toUpperCase() },
      })
      if (order?.assignedCellCode) {
        const targetLockerId = order.destLockerId ?? order.originLockerId ?? locker.id
        cell = await prisma.lockerCell.findFirst({
          where: { lockerId: targetLockerId, code: order.assignedCellCode },
        })
      }
    }

    if (!cell) {
      return NextResponse.json({ error: 'Không tìm thấy khoang cần xác nhận đóng cửa.' }, { status: 404 })
    }

    await prisma.lockerCell.update({
      where: { id: cell.id },
      data: { state: 'AVAILABLE', currentOrderId: null },
    })

    await recordAuditLog({
      category: 'LOCKER',
      actor: `Cảm biến cửa · ${locker.code}`,
      targetId: cell.code,
      message: `Cửa khoang ${cell.code} đã đóng an toàn sau khi nhận hàng → Giải phóng khoang về TRỐNG (AVAILABLE)`,
    })

    return NextResponse.json({
      ok: true,
      lockerId: cell.lockerId,
      cellCode: cell.code,
      newState: 'AVAILABLE',
    })
  }

  // 4. Cảm biến nhiệt độ gửi telemetry thực
  if (body.event === 'TEMPERATURE_TELEMETRY') {
    const degrees = typeof body.degrees === 'number' ? Number(body.degrees.toFixed(1)) : 4.4
    const timeLabel = new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date())

    await prisma.$transaction([
      prisma.temperatureLog.create({
        data: { lockerId: locker.id, degrees, timeLabel },
      }),
      prisma.lockerCell.updateMany({
        where: { lockerId: locker.id, compartmentType: 'COLD' },
        data: { temperatureC: degrees },
      }),
    ])

    if (degrees > 8.0 || degrees < 1.0) {
      await recordAuditLog({
        category: 'LOCKER',
        severity: 'WARNING',
        actor: `Cảm biến nhiệt · ${locker.code}`,
        targetId: locker.code,
        message: `Cảnh báo nhiệt độ khoang lạnh tại ${locker.name}: ${degrees}°C vượt ngưỡng 2–8°C`,
      })
    }

    return NextResponse.json({ ok: true, lockerId: locker.id, degrees, stable: degrees >= 2 && degrees <= 8 })
  }

  // 5. Báo lỗi khoá điện tử / cạy cửa
  if (body.event === 'CELL_FAULT') {
    const cellCode = (body.cellCode ?? 'A01').trim().toUpperCase()
    const cell = await prisma.lockerCell.findFirst({
      where: { lockerId: locker.id, code: cellCode },
    })
    if (!cell) {
      return NextResponse.json({ error: `Không tìm thấy khoang ${cellCode}.` }, { status: 404 })
    }

    await prisma.lockerCell.update({
      where: { id: cell.id },
      data: { state: 'FAULT' },
    })

    await recordAuditLog({
      category: 'SECURITY',
      severity: 'CRITICAL',
      actor: `Mạch bảo vệ · ${locker.code}`,
      targetId: cell.code,
      message: `CẢNH BÁO PHẦN CỨNG khoang ${cell.code}: ${body.reason || 'Phát hiện lỗi khoá / cạy cửa'}`,
    })

    return NextResponse.json({ ok: true, cellCode: cell.code, newState: 'FAULT' })
  }

  return NextResponse.json({ error: 'Sự kiện phần cứng không được hỗ trợ.' }, { status: 400 })
}
