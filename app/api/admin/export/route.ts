import { NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'

function csvEscape(value: string | number | null | undefined) {
  const str = String(value ?? '')
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export async function GET() {
  const orders = await prisma.order.findMany({
    include: { originLocker: true, destLocker: true },
    orderBy: { createdAt: 'desc' },
  })

  const header = [
    'Mã đơn',
    'Kênh',
    'Trạng thái',
    'Giá trị khai báo (VND)',
    'Người gửi',
    'SĐT gửi',
    'Người nhận',
    'SĐT nhận',
    'Tủ đích',
    'Ngăn',
    'Tổng phí (VND)',
    'Thanh toán',
    'Điểm rủi ro',
    'Quyết định rủi ro',
    'Thời gian tạo',
  ]

  const rows = orders.map((o) =>
    [
      o.code,
      o.channel,
      o.status,
      o.declaredValue,
      o.senderName,
      o.senderPhone,
      o.receiverName,
      o.receiverPhone,
      o.destLocker?.name ?? o.originLocker?.name ?? '',
      o.assignedCellCode ?? '',
      o.totalAmount,
      o.paymentStatus,
      o.riskScore,
      o.riskDecision,
      o.createdAt.toISOString(),
    ]
      .map(csvEscape)
      .join(',')
  )

  // UTF-8 BOM để mở Excel không lỗi font tiếng Việt
  const csv = '\uFEFF' + [header.map(csvEscape).join(','), ...rows].join('\r\n')

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="smartlocker-ho-so-van-hanh.csv"',
    },
  })
}
