import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/server/prisma'
import { hashSecret } from '@/lib/server/crypto'
import { createOtpChallenge } from '@/lib/server/otp'
import {
  extractFirstName,
  isValidEmail,
  isValidFullName,
  isValidVnPhone,
  normalizePhone,
} from '@/lib/server/validators'
import { recordAuditLog } from '@/lib/server/audit'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) {
    return NextResponse.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 })
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  const accepted = Boolean(body.accepted)

  const fieldErrors: Record<string, string> = {}
  if (!isValidFullName(fullName)) {
    fieldErrors.fullName = 'Vui lòng nhập đầy đủ họ và tên (ít nhất 2 từ).'
  }
  if (!isValidVnPhone(rawPhone)) {
    fieldErrors.phone = 'Số điện thoại chưa đúng định dạng di động Việt Nam.'
  }
  if (!isValidEmail(email)) {
    fieldErrors.email = 'Vui lòng nhập địa chỉ Gmail hợp lệ.'
  }
  if (password.length < 8) {
    fieldErrors.password = 'Mật khẩu cần ít nhất 8 ký tự.'
  }
  if (!accepted) {
    fieldErrors.accepted = 'Vui lòng đồng ý với điều khoản để tiếp tục.'
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      { error: 'Thông tin đăng ký chưa hợp lệ. Vui lòng kiểm tra lại.', fieldErrors },
      { status: 400 }
    )
  }

  const phone = normalizePhone(rawPhone)

  const existingPhone = await prisma.user.findUnique({ where: { phone } })
  if (existingPhone && existingPhone.phoneVerified) {
    return NextResponse.json(
      {
        error: 'Số điện thoại này đã được đăng ký. Bạn có thể đăng nhập trực tiếp.',
        fieldErrors: { phone: 'Số điện thoại đã tồn tại trong hệ thống.' },
      },
      { status: 409 }
    )
  }

  const existingEmail = await prisma.user.findUnique({ where: { email } })
  if (existingEmail && existingEmail.id !== existingPhone?.id) {
    return NextResponse.json(
      {
        error: 'Địa chỉ Gmail này đã được sử dụng cho tài khoản khác.',
        fieldErrors: { email: 'Gmail đã được đăng ký.' },
      },
      { status: 409 }
    )
  }

  const passwordHash = hashSecret(password)
  const user = existingPhone
    ? await prisma.user.update({
        where: { id: existingPhone.id },
        data: {
          fullName,
          firstName: extractFirstName(fullName),
          email,
          passwordHash,
        },
      })
    : await prisma.user.create({
        data: {
          fullName,
          firstName: extractFirstName(fullName),
          phone,
          email,
          passwordHash,
          role: 'MEMBER',
          phoneVerified: false,
          tier: 'SILVER',
          vouchers: {
            create: [
              {
                code: `WELCOME-${phone.slice(-4)}-${Date.now().toString().slice(-3)}`,
                title: 'Voucher thành viên mới (-10% ship)',
                description: 'Ưu đãi chào mừng thành viên SmartLocker',
                discountType: 'PERCENT_SHIP',
                discountValue: 10,
                status: 'ACTIVE',
                expiryLabel: 'Đang dùng',
              },
            ],
          },
        },
      })

  const otp = await createOtpChallenge({
    purpose: 'REGISTER',
    target: phone,
    metadata: { userId: user.id },
  })

  await recordAuditLog({
    category: 'SECURITY',
    actor: fullName,
    targetId: phone,
    message: `Đăng ký tài khoản mới cho SĐT ${otp.maskedPhone}, đã gửi OTP xác thực`,
  })

  return NextResponse.json(
    {
      ok: true,
      userId: user.id,
      phone,
      ...otp,
    },
    { status: 201 }
  )
}
