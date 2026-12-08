import { PrismaClient } from '@prisma/client'
import crypto from 'crypto'

const prisma = new PrismaClient()

function hashSecret(value: string) {
  const salt = 'smartlocker-seed-salt-v1'
  return `${salt}:${crypto.scryptSync(value, salt, 32).toString('hex')}`
}

async function main() {
  const now = Date.now()

  // 1. Seed Users (Member + Sender + Admin)
  const memberLan = await prisma.user.upsert({
    where: { phone: '0901234118' },
    update: {},
    create: {
      fullName: 'Trần Thị Lan',
      firstName: 'Lan',
      phone: '0901234118',
      email: 'lan.nguyen@gmail.com',
      cccd: '001300012345',
      address: '45 Trần Duy Hưng',
      city: 'Hà Nội',
      ward: 'Phường Trung Hoà',
      passwordHash: hashSecret('SmartLocker@2026'),
      role: 'MEMBER',
      phoneVerified: true,
      tier: 'GOLD',
      completedOrders: 18,
      greenPoints: 8,
      co2SavedGrams: 3200,
    },
  })

  await prisma.user.upsert({
    where: { phone: '0987654214' },
    update: {},
    create: {
      fullName: 'Nguyễn Văn Minh',
      firstName: 'Minh',
      phone: '0987654214',
      email: 'minh.nguyen@gmail.com',
      cccd: '079098001234',
      address: '12 Lê Lợi',
      city: 'Thành phố Hồ Chí Minh',
      ward: 'Phường Bến Nghé',
      passwordHash: hashSecret('SmartLocker@2026'),
      role: 'MEMBER',
      phoneVerified: true,
      tier: 'SILVER',
      completedOrders: 7,
      greenPoints: 5,
      co2SavedGrams: 1900,
    },
  })

  await prisma.user.upsert({
    where: { phone: '0909000999' },
    update: {},
    create: {
      fullName: 'Quản lý vận hành',
      firstName: 'Admin',
      phone: '0909000999',
      email: 'admin@smartlocker.ai',
      passwordHash: hashSecret('Admin@2026'),
      role: 'ADMIN',
      phoneVerified: true,
      tier: 'DIAMOND',
      completedOrders: 50,
      greenPoints: 25,
      co2SavedGrams: 12000,
    },
  })

  // 2. Seed Vouchers for Member
  const vouchers = [
    {
      code: 'GOLD-SHIP20',
      userId: memberLan.id,
      title: 'Giảm 20% phí vận chuyển',
      description: 'Ưu đãi dành riêng cho thành viên SmartLocker',
      discountType: 'PERCENT_SHIP',
      discountValue: 20,
      status: 'ACTIVE',
      expiryLabel: 'Đang dùng',
    },
    {
      code: 'SILVER-SHIP10',
      userId: memberLan.id,
      title: 'Voucher thành viên Bạc (-10% ship)',
      description: 'Giảm 10% phí ship tối đa 5.000 đ cho đơn nhận tại tủ',
      discountType: 'PERCENT_SHIP',
      discountValue: 10,
      status: 'AVAILABLE',
      expiryLabel: 'Sẵn sàng sử dụng',
    },
    {
      code: 'FREE-INS-2M',
      userId: memberLan.id,
      title: 'Miễn phí bảo hiểm đơn dưới 2 triệu',
      description: 'Ưu đãi dành riêng cho thành viên SmartLocker',
      discountType: 'FREE_INSURANCE',
      discountValue: 100,
      maxDeclaredValue: 2_000_000,
      status: 'AVAILABLE',
      expiryLabel: 'HSD 30/11',
    },
    {
      code: 'NEXT-5K',
      userId: memberLan.id,
      title: 'Giảm 5.000 đ đơn tiếp theo',
      description: 'Ưu đãi dành riêng cho thành viên SmartLocker',
      discountType: 'FIXED',
      discountValue: 5000,
      status: 'AVAILABLE',
      expiryLabel: 'Sẵn sàng sử dụng',
    },
  ]

  for (const v of vouchers) {
    await prisma.voucher.upsert({
      where: { code: v.code },
      update: {},
      create: v,
    })
  }

  // 3. Seed Lockers (TP. Hồ Chí Minh · Hà Nội · Đà Nẵng — toạ độ thực tế)
  const lockersData = [
    {
      id: 'sunrise',
      code: 'SUNRISE-A12',
      name: 'Sunrise A12 · Nguyễn Huệ',
      city: 'Thành phố Hồ Chí Minh',
      address: '12 Nguyễn Huệ, Quận 1, TP.HCM',
      distanceLabel: '350 m',
      lat: 10.7744,
      lng: 106.7035,
      recommended: true,
      isSelected: true,
      online: true,
      totalCells: 40,
    },
    {
      id: 'vincom',
      code: 'VINCOM-D01',
      name: 'Vincom Đồng Khởi',
      city: 'Thành phố Hồ Chí Minh',
      address: '72 Lê Thánh Tôn, Quận 1, TP.HCM',
      distanceLabel: '700 m',
      lat: 10.7781,
      lng: 106.7018,
      recommended: false,
      isSelected: false,
      online: true,
      totalCells: 24,
    },
    {
      id: 'ben-thanh',
      code: 'BENTHANH-B07',
      name: 'Bến Thành B07',
      city: 'Thành phố Hồ Chí Minh',
      address: '38 Lê Lai, Quận 1, TP.HCM',
      distanceLabel: '1,1 km',
      lat: 10.7721,
      lng: 106.6983,
      recommended: false,
      isSelected: false,
      online: true,
      totalCells: 30,
    },
    {
      id: 'utt-hn',
      code: 'UTT-H01',
      name: 'ĐH Công nghệ GTVT · H01',
      city: 'Hà Nội',
      address: '54 Triều Khúc, Thanh Xuân, Hà Nội',
      distanceLabel: '250 m',
      lat: 20.9846,
      lng: 105.7988,
      recommended: true,
      isSelected: false,
      online: true,
      totalCells: 32,
    },
    {
      id: 'cau-giay',
      code: 'CAUGIAY-H02',
      name: 'Indochina Cầu Giấy · H02',
      city: 'Hà Nội',
      address: '241 Xuân Thủy, Cầu Giấy, Hà Nội',
      distanceLabel: '850 m',
      lat: 21.0362,
      lng: 105.7829,
      recommended: false,
      isSelected: false,
      online: true,
      totalCells: 28,
    },
    {
      id: 'hoan-kiem',
      code: 'HOANKIEM-H03',
      name: 'Tràng Tiền Hoàn Kiếm · H03',
      city: 'Hà Nội',
      address: '24 Hai Bà Trưng, Hoàn Kiếm, Hà Nội',
      distanceLabel: '1,4 km',
      lat: 21.0245,
      lng: 105.8531,
      recommended: false,
      isSelected: false,
      online: true,
      totalCells: 24,
    },
    {
      id: 'da-nang-hc',
      code: 'DANANG-D01',
      name: 'Cầu Rồng Hải Châu · D01',
      city: 'Đà Nẵng',
      address: '2 Bạch Đằng, Hải Châu, Đà Nẵng',
      distanceLabel: '400 m',
      lat: 16.0611,
      lng: 108.2244,
      recommended: true,
      isSelected: false,
      online: true,
      totalCells: 24,
    },
    {
      id: 'da-nang-st',
      code: 'SONTRA-D02',
      name: 'Sơn Trà Mỹ Khê · D02',
      city: 'Đà Nẵng',
      address: '168 Võ Nguyên Giáp, Sơn Trà, Đà Nẵng',
      distanceLabel: '1,2 km',
      lat: 16.0598,
      lng: 108.2458,
      recommended: false,
      isSelected: false,
      online: true,
      totalCells: 20,
    },
  ]

  for (const locker of lockersData) {
    await prisma.locker.upsert({
      where: { id: locker.id },
      update: {
        name: locker.name,
        city: locker.city,
        address: locker.address,
        distanceLabel: locker.distanceLabel,
        lat: locker.lat,
        lng: locker.lng,
        recommended: locker.recommended,
        totalCells: locker.totalCells,
      },
      create: locker,
    })
  }

  // 4. Seed Locker Cells for Sunrise A12 (40 standard cells A01..A40 + B2 + 3 cold cells C01..C03)
  const existingSunriseCells = await prisma.lockerCell.count({ where: { lockerId: 'sunrise' } })
  if (existingSunriseCells === 0) {
    const sunriseCells: Array<{
      lockerId: string
      code: string
      size: string
      compartmentType: string
      state: string
      temperatureC?: number
      currentOrderId?: string
    }> = []

    for (let i = 0; i < 40; i++) {
      const code = `A${String(i + 1).padStart(2, '0')}`
      const state =
        i % 13 === 0
          ? 'FAULT'
          : i % 5 === 0
            ? 'OCCUPIED'
            : i % 7 === 0
              ? 'RESERVED'
              : i % 11 === 0
                ? 'OPENING'
                : 'AVAILABLE'
      const size = i < 20 ? 'S' : i < 34 ? 'M' : 'L'
      sunriseCells.push({
        lockerId: 'sunrise',
        code,
        size,
        compartmentType: 'STANDARD',
        state,
      })
    }

    // Named cell B2 holding TL-2058 (matches UI copy)
    sunriseCells.push({
      lockerId: 'sunrise',
      code: 'B2',
      size: 'M',
      compartmentType: 'STANDARD',
      state: 'OCCUPIED',
      currentOrderId: 'TL-2058',
    })

    // Named cell B4 holding TL-6205
    sunriseCells.push({
      lockerId: 'sunrise',
      code: 'B4',
      size: 'M',
      compartmentType: 'STANDARD',
      state: 'OCCUPIED',
      currentOrderId: 'TL-6205',
    })

    // 3 Cold cells C01..C03
    for (let c = 1; c <= 3; c++) {
      sunriseCells.push({
        lockerId: 'sunrise',
        code: `C0${c}`,
        size: 'M',
        compartmentType: 'COLD',
        state: 'AVAILABLE',
        temperatureC: 4.4,
      })
    }

    await prisma.lockerCell.createMany({ data: sunriseCells })
  }

  // Cells for remaining lockers across TP.HCM, Hà Nội & Đà Nẵng
  const otherLockersSpec = [
    { id: 'vincom', prefix: 'V', count: 24, occupiedCount: 10, coldCount: 2 },
    { id: 'ben-thanh', prefix: 'B', count: 30, occupiedCount: 8, coldCount: 2 },
    { id: 'utt-hn', prefix: 'H', count: 32, occupiedCount: 9, coldCount: 3 },
    { id: 'cau-giay', prefix: 'G', count: 28, occupiedCount: 11, coldCount: 2 },
    { id: 'hoan-kiem', prefix: 'K', count: 24, occupiedCount: 7, coldCount: 2 },
    { id: 'da-nang-hc', prefix: 'D', count: 24, occupiedCount: 6, coldCount: 2 },
    { id: 'da-nang-st', prefix: 'M', count: 20, occupiedCount: 5, coldCount: 2 },
  ]

  for (const spec of otherLockersSpec) {
    const existingCount = await prisma.lockerCell.count({ where: { lockerId: spec.id } })
    if (existingCount === 0) {
      const cells = Array.from({ length: spec.count }, (_, i) => ({
        lockerId: spec.id,
        code: `${spec.prefix}${String(i + 1).padStart(2, '0')}`,
        size: i < Math.floor(spec.count * 0.5) ? 'S' : i < Math.floor(spec.count * 0.82) ? 'M' : 'L',
        compartmentType: 'STANDARD',
        state: i === spec.count - 1 ? 'FAULT' : i < spec.occupiedCount ? 'OCCUPIED' : 'AVAILABLE',
      }))

      const coldCells = Array.from({ length: spec.coldCount }, (_, c) => ({
        lockerId: spec.id,
        code: `C0${c + 1}`,
        size: 'M',
        compartmentType: 'COLD',
        state: 'AVAILABLE',
        temperatureC: 4.3,
      }))

      await prisma.lockerCell.createMany({ data: [...cells, ...coldCells] })
    } else {
      // Đảm bảo vincom & ben-thanh cũ cũng có ngăn lạnh C01..C02
      const existingCold = await prisma.lockerCell.count({
        where: { lockerId: spec.id, compartmentType: 'COLD' },
      })
      if (existingCold === 0) {
        await prisma.lockerCell.createMany({
          data: Array.from({ length: spec.coldCount }, (_, c) => ({
            lockerId: spec.id,
            code: `C0${c + 1}`,
            size: 'M',
            compartmentType: 'COLD',
            state: 'AVAILABLE',
            temperatureC: 4.3,
          })),
        })
      }
    }
  }

  // 5. Seed Orders matching EVERY screen in the UI
  const seedOrders = [
    {
      code: 'TL-2058',
      userId: memberLan.id,
      channel: 'APP',
      status: 'READY_FOR_PICKUP',
      declaredValue: 3_200_000,
      securityLevel: 2,
      itemName: 'Hộp quà chăm sóc',
      itemCategory: 'Khác',
      parcelSize: 'M',
      estimatedWeightKg: 1.2,
      estimatedDimensions: '30×20×15 cm',
      senderName: 'Nguyễn Văn Minh',
      senderPhone: '0901234118',
      senderCccd: '079098001234',
      senderAddress: '12 Lê Lợi',
      senderCity: 'Thành phố Hồ Chí Minh',
      senderWard: 'Phường Bến Nghé',
      receiverName: 'Trần Thị Lan',
      receiverPhone: '0987654214',
      receiverCccd: '001300012345',
      receiverAddress: '45 Trần Duy Hưng',
      receiverCity: 'Hà Nội',
      receiverWard: 'Phường Trung Hoà',
      originLockerId: 'sunrise',
      destLockerId: 'sunrise',
      assignedCellCode: 'B2',
      payer: 'receiver',
      paymentMethod: 'Ví điện tử',
      paymentStatus: 'UNPAID',
      shippingFee: 15_000,
      overweightFee: 0,
      insuranceFee: 16_000,
      discountAmount: 1_500,
      voucherCode: 'SILVER-SHIP10',
      totalAmount: 29_500,
      escrowEnabled: false,
      escrowStatus: 'NONE',
      dropQrToken: 'SL-DROP-TL2058-DEMO',
      dropQrExpiresAt: new Date(now + 46 * 3600_000),
      pickupDeadlineAt: new Date(now + 46 * 3600_000),
      trackingStep: 3,
      estimatedDeliveryLabel: 'Đã đến tủ đích',
      riskScore: 14,
      riskLevel: 'low',
      riskDecision: 'AUTO_APPROVED',
      co2SavedGrams: 800,
      co2Label: 'Nhận tại tủ gần nhà',
    },
    {
      code: 'TL-6205',
      userId: memberLan.id,
      channel: 'APP',
      status: 'READY_FOR_PICKUP',
      declaredValue: 6_200_000,
      securityLevel: 3,
      itemName: 'Tai nghe chống ồn cao cấp',
      itemCategory: 'Điện tử',
      parcelSize: 'M',
      estimatedWeightKg: 0.9,
      estimatedDimensions: '24×18×12 cm',
      senderName: 'Nguyễn Văn Minh',
      senderPhone: '0901234118',
      senderCccd: '079098001234',
      receiverName: 'Trần Thị Lan',
      receiverPhone: '0987654214',
      receiverCccd: '001300012345',
      originLockerId: 'sunrise',
      destLockerId: 'sunrise',
      assignedCellCode: 'B4',
      payer: 'receiver',
      paymentMethod: 'Ví điện tử',
      paymentStatus: 'UNPAID',
      shippingFee: 15_000,
      overweightFee: 0,
      insuranceFee: 31_000,
      discountAmount: 1_500,
      voucherCode: 'SILVER-SHIP10',
      totalAmount: 44_500,
      escrowEnabled: true,
      escrowStatus: 'HELD',
      dropQrToken: 'SL-DROP-TL6205-DEMO',
      dropQrExpiresAt: new Date(now + 40 * 3600_000),
      pickupDeadlineAt: new Date(now + 40 * 3600_000),
      trackingStep: 3,
      estimatedDeliveryLabel: 'Đã đến tủ đích',
      riskScore: 28,
      riskLevel: 'low',
      riskDecision: 'AUTO_APPROVED',
      co2SavedGrams: 700,
      co2Label: 'Gộp chuyến xe',
    },
    {
      code: 'TL-2057',
      userId: memberLan.id,
      channel: 'APP',
      status: 'IN_TRANSIT',
      declaredValue: 3_200_000,
      securityLevel: 2,
      itemName: 'Hộp quà chăm sóc',
      itemCategory: 'Quần áo',
      parcelSize: 'M',
      estimatedWeightKg: 1.2,
      estimatedDimensions: '30×20×15 cm',
      senderName: 'Nguyễn Văn A',
      senderPhone: '0901234118',
      receiverName: 'Trần Thị Lan',
      receiverPhone: '0987654214',
      originLockerId: 'sunrise',
      destLockerId: 'ben-thanh',
      assignedCellCode: 'B07',
      payer: 'sender',
      paymentMethod: 'Chuyển khoản QR',
      paymentStatus: 'PAID',
      shippingFee: 15_000,
      overweightFee: 0,
      insuranceFee: 16_000,
      discountAmount: 0,
      totalAmount: 31_000,
      escrowEnabled: false,
      escrowStatus: 'NONE',
      dropQrToken: 'SL-DROP-TL2057-DEMO',
      dropQrExpiresAt: new Date(now + 24 * 3600_000),
      pickupDeadlineAt: new Date(now + 48 * 3600_000),
      trackingStep: 2,
      estimatedDeliveryLabel: '16:40 hôm nay',
      riskScore: 12,
      riskLevel: 'low',
      riskDecision: 'AUTO_APPROVED',
      co2SavedGrams: 800,
      co2Label: 'Gộp chuyến xe',
    },
    {
      code: 'TL-2048',
      userId: memberLan.id,
      channel: 'APP',
      status: 'COMPLETED',
      declaredValue: 850_000,
      securityLevel: 1,
      itemName: 'Tài liệu',
      itemCategory: 'Giấy tờ',
      parcelSize: 'S',
      estimatedWeightKg: 0.4,
      estimatedDimensions: '25×18×5 cm',
      senderName: 'Trần Thị Lan',
      senderPhone: '0901234118',
      receiverName: 'Lê Hoàng Nam',
      receiverPhone: '0912345678',
      originLockerId: 'sunrise',
      destLockerId: 'vincom',
      assignedCellCode: 'A05',
      payer: 'sender',
      paymentMethod: 'Ví điện tử',
      paymentStatus: 'PAID',
      shippingFee: 12_000,
      overweightFee: 0,
      insuranceFee: 4_000,
      discountAmount: 0,
      totalAmount: 16_000,
      trackingStep: 4,
      estimatedDeliveryLabel: 'Đã giao hàng',
      riskScore: 8,
      riskLevel: 'low',
      riskDecision: 'AUTO_APPROVED',
      co2SavedGrams: 1200,
      co2Label: 'Nhận tại tủ gần nhà',
    },
    {
      code: 'TL-2031',
      userId: memberLan.id,
      channel: 'APP',
      status: 'COMPLETED',
      declaredValue: 1_500_000,
      securityLevel: 2,
      itemName: 'Áo khoác gió',
      itemCategory: 'Quần áo',
      parcelSize: 'M',
      estimatedWeightKg: 0.8,
      estimatedDimensions: '28×20×10 cm',
      senderName: 'Trần Thị Lan',
      senderPhone: '0901234118',
      receiverName: 'Phạm Minh Tuấn',
      receiverPhone: '0938123456',
      originLockerId: 'vincom',
      destLockerId: 'sunrise',
      assignedCellCode: 'A12',
      payer: 'sender',
      paymentMethod: 'Chuyển khoản QR',
      paymentStatus: 'PAID',
      shippingFee: 15_000,
      overweightFee: 0,
      insuranceFee: 8_000,
      discountAmount: 3_000,
      totalAmount: 20_000,
      trackingStep: 4,
      estimatedDeliveryLabel: 'Đã giao hàng',
      riskScore: 10,
      riskLevel: 'low',
      riskDecision: 'AUTO_APPROVED',
      co2SavedGrams: 1200,
      co2Label: 'Dùng lại bao bì',
    },
    // Risk queue orders (for /admin)
    {
      code: 'TL-2064',
      channel: 'APP',
      status: 'HELD',
      declaredValue: 9_400_000,
      securityLevel: 3,
      itemName: 'Linh kiện điện tử',
      itemCategory: 'Điện tử',
      parcelSize: 'M',
      estimatedWeightKg: 1.8,
      senderName: 'Đặng Quốc Bảo',
      senderPhone: '0908111222',
      receiverName: 'Hoàng Gia Huy',
      receiverPhone: '0908333444',
      originLockerId: 'sunrise',
      destLockerId: 'vincom',
      assignedCellCode: 'A07',
      payer: 'sender',
      paymentMethod: 'Chuyển khoản QR',
      paymentStatus: 'PAID',
      shippingFee: 15_000,
      insuranceFee: 47_000,
      totalAmount: 62_000,
      trackingStep: 0,
      riskScore: 82,
      riskLevel: 'high',
      riskReason: 'Thông tin cần đối chiếu',
      riskDecision: 'PENDING',
    },
    {
      code: 'TL-2061',
      channel: 'KIOSK',
      status: 'CREATED',
      declaredValue: 7_800_000,
      securityLevel: 3,
      itemName: 'Đồng hồ đeo tay',
      itemCategory: 'Khác',
      parcelSize: 'S',
      estimatedWeightKg: 0.3,
      senderName: 'Bùi Thanh Tùng',
      senderPhone: '0977555666',
      receiverName: 'Ngô Thu Thảo',
      receiverPhone: '0977888999',
      originLockerId: 'sunrise',
      destLockerId: 'ben-thanh',
      assignedCellCode: 'A14',
      payer: 'sender',
      paymentMethod: 'Ví điện tử',
      paymentStatus: 'PAID',
      shippingFee: 12_000,
      insuranceFee: 39_000,
      totalAmount: 51_000,
      trackingStep: 1,
      riskScore: 54,
      riskLevel: 'medium',
      riskReason: 'Giá trị khai báo bất thường',
      riskDecision: 'PENDING',
    },
    {
      code: 'TL-2059',
      channel: 'APP',
      status: 'READY_FOR_PICKUP',
      declaredValue: 2_400_000,
      securityLevel: 2,
      itemName: 'Hồ sơ công chứng',
      itemCategory: 'Giấy tờ',
      parcelSize: 'S',
      estimatedWeightKg: 0.5,
      senderName: 'Võ Thị Hạnh',
      senderPhone: '0918222333',
      receiverName: 'Lý Quang Vinh',
      receiverPhone: '0918444555',
      originLockerId: 'vincom',
      destLockerId: 'sunrise',
      assignedCellCode: 'A21',
      payer: 'receiver',
      paymentMethod: 'Ví điện tử',
      paymentStatus: 'UNPAID',
      shippingFee: 12_000,
      insuranceFee: 12_000,
      totalAmount: 24_000,
      pickupDeadlineAt: new Date(now - 2 * 3600_000), // overdue sample for Admin Overdue tab
      trackingStep: 3,
      riskScore: 21,
      riskLevel: 'low',
      riskReason: 'Xác minh bổ sung',
      riskDecision: 'PENDING',
    },
  ]

  const eventTemplates = [
    { title: 'Đã gửi vào tủ A12', detail: 'Sunrise A12 · kiện hàng đã được niêm phong' },
    { title: 'Xe gom đã lấy hàng', detail: 'Tài xế Nguyễn Minh · xe BN-001' },
    { title: 'Đang giao đến tủ đích', detail: 'Đang di chuyển theo tuyến đường đã xác nhận' },
    { title: 'Đã đến tủ B07', detail: 'Tủ Bến Thành · đang chờ người nhận' },
    { title: 'Người nhận đã mở tủ', detail: 'Giao hàng hoàn tất' },
  ]

  for (const data of seedOrders) {
    const order = await prisma.order.upsert({
      where: { code: data.code },
      update: {},
      create: data,
    })

    // Không tạo sẵn VerificationSession cố định giờ hết hạn để phiên OTP luôn tươi mới khi người nhận mở xác minh

    // Seed TrackingEvents
    const existingEvents = await prisma.trackingEvent.count({ where: { orderId: order.id } })
    if (existingEvents === 0) {
      const step = order.trackingStep
      await prisma.trackingEvent.createMany({
        data: eventTemplates.map((tpl, idx) => {
          const isCompleted = idx < step || (step === eventTemplates.length - 1 && idx === step)
          const isInProgress = !isCompleted && idx === step
          return {
            orderId: order.id,
            stepIndex: idx,
            title: tpl.title,
            detail: tpl.detail,
            state: isCompleted ? 'completed' : isInProgress ? 'in_progress' : 'pending',
            occurredAt: isCompleted ? new Date(now - (step - idx + 1) * 14 * 60_000) : null,
          }
        }),
      })
    }
  }

  // 6. Seed ShareLink (Screen 14)
  const order2057 = await prisma.order.findUnique({ where: { code: 'TL-2057' } })
  await prisma.shareLink.upsert({
    where: { code: 'SL-DEMO-2057' },
    update: {},
    create: {
      code: 'SL-DEMO-2057',
      orderId: order2057?.id,
      userId: memberLan.id,
      recipientName: 'Trần Thị Lan',
      durationLabel: '30 phút',
      requireOtp: true,
      status: 'ACTIVE',
      expiresAt: new Date(now + 18 * 60_000),
    },
  })

  // 7. Seed Peer Carriers (Screen 16)
  const carriers = [
    {
      name: 'Lê Quốc Huy',
      rating: 4.9,
      trips: 42,
      etaLabel: 'Nhận trong 12 phút',
      routeFrom: 'Tủ Sunrise A12 · 12 Nguyễn Huệ, Quận 1',
      routeTo: 'Tủ Bến Thành B07 · 38 Lê Lai, Quận 1',
      feeVnd: 25_000,
    },
    {
      name: 'Phạm Ngọc Mai',
      rating: 4.8,
      trips: 27,
      etaLabel: 'Nhận trong 20 phút',
      routeFrom: 'Tủ Sunrise A12 · 12 Nguyễn Huệ, Quận 1',
      routeTo: 'Tủ Bến Thành B07 · 38 Lê Lai, Quận 1',
      feeVnd: 25_000,
    },
    {
      name: 'Vũ Minh Khang',
      rating: 4.7,
      trips: 19,
      etaLabel: 'Nhận trong 28 phút',
      routeFrom: 'Tủ Sunrise A12 · 12 Nguyễn Huệ, Quận 1',
      routeTo: 'Tủ Bến Thành B07 · 38 Lê Lai, Quận 1',
      feeVnd: 25_000,
    },
  ]

  for (const c of carriers) {
    await prisma.peerCarrier.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    })
  }

  // 8. Seed Temperature Logs (Screen 17)
  const existingTempLogs = await prisma.temperatureLog.count({ where: { lockerId: 'sunrise' } })
  if (existingTempLogs === 0) {
    const temps = [
      { timeLabel: '08:00', degrees: 4.2, offsetMin: 300 },
      { timeLabel: '09:00', degrees: 4.1, offsetMin: 240 },
      { timeLabel: '10:00', degrees: 4.4, offsetMin: 180 },
      { timeLabel: '11:00', degrees: 4.3, offsetMin: 120 },
      { timeLabel: '12:00', degrees: 4.6, offsetMin: 60 },
      { timeLabel: '13:00', degrees: 4.4, offsetMin: 10 },
    ]
    await prisma.temperatureLog.createMany({
      data: temps.map((t) => ({
        lockerId: 'sunrise',
        degrees: t.degrees,
        timeLabel: t.timeLabel,
        recordedAt: new Date(now - t.offsetMin * 60_000),
      })),
    })
  }

  // 9. Seed Device Pairing Session (Demo & Kiosk member)
  await prisma.devicePairingSession.upsert({
    where: { sessionCode: '7K2F' },
    update: {},
    create: {
      sessionCode: '7K2F',
      matchNumber: '47',
      lockerId: 'sunrise',
      lockerName: 'Sunrise A12',
      status: 'PENDING',
      expiresAt: new Date(now + 15 * 60_000),
    },
  })

  // 10. Seed Audit Logs
  const existingLogs = await prisma.auditLog.count()
  if (existingLogs === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          category: 'LOCKER',
          severity: 'INFO',
          actor: 'Hệ thống',
          targetId: 'SUNRISE-A12',
          message: 'Thiết bị tủ A12 đã đồng bộ',
          createdAt: new Date(now - 2 * 60_000),
        },
        {
          category: 'ORDER',
          severity: 'INFO',
          actor: 'Hệ thống',
          targetId: 'TL-2058',
          message: 'Đơn TL-2058 chờ người nhận tại ngăn B2',
          createdAt: new Date(now - 4 * 60_000),
        },
        {
          category: 'LOCKER',
          severity: 'INFO',
          actor: 'Hệ thống',
          targetId: 'B2',
          message: 'Ngăn B2 đã được đóng và niêm phong',
          createdAt: new Date(now - 8 * 60_000),
        },
        {
          category: 'ORDER',
          severity: 'INFO',
          actor: 'Nhân viên gom hàng',
          targetId: 'TL-2057',
          message: 'Nhân viên gom hàng đã xác nhận lấy kiện hàng',
          createdAt: new Date(now - 15 * 60_000),
        },
      ],
    })
  }

  console.log('Seed dữ liệu SmartLocker AI hoàn tất!')
}

main()
  .catch((error) => {
    console.error('Lỗi seed:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
