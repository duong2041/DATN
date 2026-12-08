const labels = {created:'Đã đặt lịch',confirm:'Đã xác nhận',check_in:'Đã đến',accept:'Bác sĩ đã tiếp nhận',start:'Bắt đầu khám',cancel:'Đã hủy',no_show:'Không đến',complete:'Đã khám xong',settle:'Hoàn tất thanh toán'}

export default function AppointmentTimeline({ events = [] }) {
  if (!events.length) return null
  return (
    <details>
      <summary>Tiến trình lịch khám</summary>
      <ol>
        {events.map((step, index) => (
          <li key={index}>{labels[step.event]} · {new Date(step.at).toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh'})}</li>
        ))}
      </ol>
    </details>
  )
}
