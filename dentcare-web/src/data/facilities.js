export const facilityAreas = [
  { id: 'overview', name: 'Tổng quan phòng khám', title: 'Không gian DentCare', description: 'Khám phá tổng thể không gian phòng khám DentCare qua những hình ảnh thực tế.', order: 10 },
  { id: 'reception', name: 'Lễ tân & tiếp đón', title: 'Chào đón bạn đến DentCare', description: 'Góc nhìn về quầy lễ tân và không gian tiếp đón khách hàng tại phòng khám.', order: 20 },
  { id: 'treatment', name: 'Phòng khám & điều trị', title: 'Không gian thăm khám và điều trị', description: 'Tìm hiểu khu vực thăm khám và điều trị nha khoa qua bộ ảnh của phòng khám.', order: 30 },
  { id: 'equipment', name: 'Trang thiết bị nha khoa', title: 'Trang thiết bị tại phòng khám', description: 'Hình ảnh các thiết bị nha khoa được sử dụng tại DentCare.', order: 40 },
  { id: 'sterilization', name: 'Khu vực vô trùng', title: 'Khu vực xử lý dụng cụ', description: 'Hình ảnh khu vực dành cho việc xử lý và vô trùng dụng cụ tại phòng khám.', order: 50 },
]

export const facilities = [...facilityAreas].sort((a, b) => a.order - b.order)
