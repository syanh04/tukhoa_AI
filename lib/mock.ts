export type DemoStatus = 'ready' | 'loading' | 'empty' | 'error' | 'offline';
export type LockerCell = { id: string; state: 'Trống' | 'Đang giữ' | 'Có hàng' | 'Đang mở' | 'Lỗi' };
export const demoOrder = { id: 'TL-2058', sender: 'Nguyễn Văn M***', recipient: 'Trần Thị Lan', item: 'Hộp quà chăm sóc', declaredValue: '3.200.000 đ', size: 'M · 1,2 kg', locker: 'Sunrise A12 · ngăn B2', deadline: 'Còn 46 giờ', shipping: '15.000 đ', insurance: '16.000 đ', discount: '-1.500 đ', total: '29.500 đ', senderPhone: '0901 234 118', recipientPhone: '0987 654 214', paymentDeadline: '04:30' } as const;
export const formExamples = [
 { label: 'Họ và tên', value: 'Nguyễn Văn Minh', state: 'valid', hint: 'Hợp lệ · khớp chip CCCD' },
 { label: 'Số điện thoại', value: '0901 234 118', state: 'valid', hint: 'Hợp lệ · Viettel' },
 { label: 'Số CCCD', value: '079098001234', state: 'valid', hint: 'Hợp lệ · CCCD gắn chip' },
 { label: 'Số nhà, đường', value: '12 Lê Lợi', state: 'normal', hint: '' },
] as const;
export const lockerCells: LockerCell[] = Array.from({ length: 40 }, (_, index) => ({ id: `A${String(index + 1).padStart(2, '0')}`, state: index % 13 === 0 ? 'Lỗi' : index % 5 === 0 ? 'Có hàng' : index % 7 === 0 ? 'Đang giữ' : index % 11 === 0 ? 'Đang mở' : 'Trống' }));
export const adminMetrics = [{ label: 'Đơn hôm nay', value: '1.284', delta: '+12,8%' }, { label: 'Tủ hoạt động', value: '98,4%', delta: '126 / 128' }, { label: 'Đơn chờ duyệt', value: '08', delta: 'Cần xử lý' }, { label: 'CO₂ tiết kiệm', value: '2,4 t', delta: 'Tháng này' }];
export const timeline = [{ title: 'Đã gửi vào tủ A12', time: '15:12', done: true }, { title: 'Xe gom đã lấy hàng', time: '16:05', done: true }, { title: 'Đến tủ B07 dự kiến', time: '16:40', done: false }, { title: 'Người nhận mở tủ', time: 'Đang chờ', done: false }];
export const payments = ['Chuyển khoản QR', 'Ví điện tử', 'Thẻ ngân hàng', 'Tiền mặt · trả tại điểm thu hộ'];
export type KioskSendField = { id: string; label: string; value: string; hint: string }

export const newModelDemo = {
  member: { name: 'Trần Thị Lan', firstName: 'Lan', phone: '0901 234 118', email: 'lan.nguyen@gmail.com', tier: 'Thành viên Bạc' },
  orders: [
    { id: 'TL-2058', item: 'Hộp quà chăm sóc', destination: 'Đến tủ Sunrise A12', status: 'Đang vận chuyển' },
    { id: 'TL-2048', item: 'Tài liệu', destination: 'Đã nhận tại tủ', status: 'Hoàn tất' },
  ],
  kiosk: { name: 'Sunrise A12', matchNumber: '47', senderName: 'Nguyễn Văn An', receiverName: 'Trần Thị Lan', senderPhone: '0901 234 118', receiverPhone: '0987 654 214', declaredValue: '3.200.000 đ', fee: '31.000 đ' },
  sendFields: [
    { id: 'parcel-value', label: 'Giá trị hàng', value: '3.200.000 đ', hint: 'Khai báo giá trị để tính bảo hiểm' },
    { id: 'sender-name', label: 'Họ tên người gửi', value: 'Nguyễn Văn An', hint: 'Thông tin hiển thị cho người nhận' },
    { id: 'sender-phone', label: 'SĐT người gửi', value: '0901 234 118', hint: 'Dùng để xác minh và nhận biên nhận' },
    { id: 'receiver-name', label: 'Họ tên người nhận', value: 'Trần Thị Lan', hint: 'Nhập đúng tên người nhận hàng' },
    { id: 'receiver-phone', label: 'SĐT người nhận', value: '0987 654 214', hint: 'Mã nhận hàng sẽ gửi tới số này' },
  ],
} as const;
