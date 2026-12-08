const normalizeText = value =>
  String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()

export const SERVICE_CATEGORY_GUIDES = [
  {
    key: 'tong-quat',
    keywords: ['tong quat', 'general', 'kham', 'cao voi', 'tram rang', 'tre em', 'nha khoa'],
    eyebrow: 'CHĂM SÓC ĐỊNH KỲ',
    image: '/images/services/tong-quat.jpg',
    imageAlt: 'Bác sĩ nha khoa tổng quát tư vấn và thăm khám cho khách hàng tại DentCare',
    imageCaption: 'Thăm khám định kỳ giúp phát hiện sớm và bảo tồn tối đa răng thật.',
    lead: 'Nha khoa tổng quát là nền tảng giúp duy trì hàm răng chắc khỏe, phát hiện sớm các bệnh lý như sâu răng, viêm nướu hay mòn men trước khi cần can thiệp phức tạp.',
    sections: [
      {
        heading: 'Khi nào nên khám nha khoa tổng quát?',
        items: [
          { label: 'Khám & cạo vôi định kỳ 6 tháng/lần', detail: 'Loại bỏ mảng bám, cao răng tích tụ và kiểm tra toàn diện mô mềm, khớp cắn.' },
          { label: 'Răng ê buốt hoặc có đốm sâu sớm', detail: 'Trám thẩm mỹ kịp thời giúp ngăn sâu răng lan vào tủy, giữ nguyên cấu trúc răng thật.' },
          { label: 'Chảy máu chân răng, hôi miệng', detail: 'Đánh giá tình trạng nướu và hướng dẫn vệ sinh răng miệng chuẩn y khoa.' },
        ],
      },
      {
        heading: 'Trải nghiệm nhẹ nhàng tại DentCare',
        items: [
          { label: 'Thiết bị siêu âm hiện đại', detail: 'Làm sạch nhẹ nhàng, hạn chế ê buốt và không gây tổn thương men răng.' },
          { label: 'Quy trình vô trùng khép kín', detail: 'Dụng cụ được hấp sấy tiệt trùng riêng biệt cho từng khách hàng.' },
        ],
      },
    ],
  },
  {
    key: 'chinh-nha',
    keywords: ['chinh nha', 'nieng rang', 'orthodontic', 'khop can', 'aligner', 'mac cai'],
    eyebrow: 'KIẾN TẠO NỤ CƯỜI CÂN ĐỐI',
    image: '/images/services/chinh-nha.jpg',
    imageAlt: 'Khay niềng răng trong suốt và mô hình cung hàm chỉnh nha tại DentCare',
    imageCaption: 'Lộ trình chỉnh nha cá nhân hóa giúp răng đều đẹp và chuẩn khớp cắn.',
    lead: 'Chỉnh nha giúp dịch chuyển răng về đúng vị trí trên cung hàm, cải thiện đồng thời thẩm mỹ khuôn mặt và chức năng ăn nhai lâu dài.',
    sections: [
      {
        heading: 'Các trường hợp nên thực hiện chỉnh nha',
        items: [
          { label: 'Răng hô, móm, khấp khểnh hoặc thưa', detail: 'Sắp xếp lại cung răng hài hòa, giúp việc vệ sinh răng miệng dễ dàng hơn.' },
          { label: 'Sai lệch khớp cắn', detail: 'Giảm áp lực không đều lên khớp thái dương hàm và hạn chế mòn răng sớm.' },
          { label: 'Trẻ em trong độ tuổi thay răng', detail: 'Theo dõi và can thiệp sớm giúp định hướng xương hàm phát triển thuận lợi.' },
        ],
      },
      {
        heading: 'Giải pháp đa dạng theo nhu cầu',
        items: [
          { label: 'Mắc cài kim loại & mắc cài sứ', detail: 'Hiệu quả ổn định với chi phí tối ưu cho nhiều mức độ sai lệch.' },
          { label: 'Khay niềng trong suốt', detail: 'Thẩm mỹ cao, dễ tháo lắp khi ăn uống và vệ sinh hằng ngày.' },
        ],
      },
    ],
  },
  {
    key: 'implant',
    keywords: ['implant', 'cay ghep', 'trong rang', 'mat rang'],
    eyebrow: 'PHỤC HỒI RĂNG ĐÃ MẤT',
    image: '/images/services/implant.jpg',
    imageAlt: 'Mô hình trụ Implant Titanium và mão răng sứ phục hình tại DentCare',
    imageCaption: 'Trụ Implant tích hợp sinh học giúp khôi phục lực nhai gần như răng thật.',
    lead: 'Cấy ghép Implant là giải pháp phục hồi răng mất hiện đại nhất hiện nay, thay thế cả chân răng và thân răng giúp ngăn tiêu xương hàm.',
    sections: [
      {
        heading: 'Vì sao nên trồng răng Implant sớm?',
        items: [
          { label: 'Ngăn ngừa tiêu xương hàm', detail: 'Trụ Titanium đóng vai trò như chân răng thật, duy trì mật độ xương và nâng đỡ cơ mặt.' },
          { label: 'Không mài các răng kế cận', detail: 'Bảo tồn tối đa răng khỏe mạnh xung quanh, khác với phương pháp cầu răng truyền thống.' },
          { label: 'Ăn nhai chắc chắn, bền lâu', detail: 'Cảm giác ăn nhai tự nhiên và tuổi thọ sử dụng lâu dài nếu chăm sóc đúng cách.' },
        ],
      },
      {
        heading: 'Cam kết an toàn lâm sàng',
        items: [
          { label: 'Chẩn đoán hình ảnh 3D chính xác', detail: 'Đánh giá mật độ xương, vị trí dây thần kinh trước khi đặt trụ.' },
          { label: 'Vật liệu chính hãng rõ nguồn gốc', detail: 'Có thẻ bảo hành minh bạch và lịch tái khám theo dõi định kỳ.' },
        ],
      },
    ],
  },
  {
    key: 'rang-su',
    keywords: ['rang su', 'su ', 'veneer', 'phuc hinh', 'tham my', 'tay trang', 'crown', 'zirconia'],
    eyebrow: 'THẨM MỸ NỤ CƯỜI TỰ NHIÊN',
    image: '/images/services/rang-su-tham-my.jpg',
    imageAlt: 'Mẫu răng sứ Zirconia CAD/CAM và mặt dán sứ Veneer thẩm mỹ tại DentCare',
    imageCaption: 'Thiết kế răng sứ CAD/CAM tinh xảo, màu sắc tự nhiên và hài hòa khuôn mặt.',
    lead: 'Phục hình và thẩm mỹ nha khoa giúp khắc phục tình trạng răng xỉn màu, sứt mẻ, thưa hoặc răng đã điều trị tủy với độ bền và tính thẩm mỹ cao.',
    sections: [
      {
        heading: 'Khi nào nên lựa chọn phục hình thẩm mỹ?',
        items: [
          { label: 'Răng nhiễm màu, ố vàng nặng', detail: 'Tẩy trắng công nghệ cao hoặc dán sứ Veneer siêu mỏng giúp nụ cười rạng rỡ tự nhiên.' },
          { label: 'Răng mẻ, vỡ lớn hoặc đã lấy tủy', detail: 'Bọc sứ Zirconia CAD/CAM giúp bảo vệ mô răng còn lại và khôi phục lực nhai.' },
          { label: 'Cần điều chỉnh nhẹ hình thể răng', detail: 'Thiết kế dáng răng cân đối theo tỷ lệ khuôn mặt và đường cười riêng.' },
        ],
      },
      {
        heading: 'Tiêu chuẩn chế tác tại DentCare',
        items: [
          { label: 'Công nghệ CAD/CAM độ khít sát cao', detail: 'Hạn chế tối đa tình trạng hở cổ răng hay giắt thức ăn.' },
          { label: 'Bảo hành rõ ràng theo dòng sứ', detail: 'Minh bạch xuất xứ phôi sứ và chính sách chăm sóc sau phục hình.' },
        ],
      },
    ],
  },
  {
    key: 'nho-rang',
    keywords: ['nho rang', 'rang khon', 'tieu phau', 'phau thuat', 'extraction'],
    eyebrow: 'TIỂU PHẪU AN TOÀN & NHẸ NHÀNG',
    image: '/images/services/nho-rang.jpg',
    imageAlt: 'Phòng tiểu phẫu nha khoa vô trùng với trang thiết bị hiện đại tại DentCare',
    imageCaption: 'Quy trình nhổ răng nhẹ nhàng, gây tê hiệu quả và kiểm soát vô trùng nghiêm ngặt.',
    lead: 'Nhổ răng và tiểu phẫu nha khoa được thực hiện khi răng hư tổn nặng không thể bảo tồn hoặc răng khôn mọc lệch gây biến chứng.',
    sections: [
      {
        heading: 'Không nhổ răng khi có chỉ định dễ gặp biến chứng gì?',
        items: [
          { label: 'Nhiễm trùng và viêm nhiễm lan rộng', detail: 'Vi khuẩn từ răng sâu nặng hoặc răng khôn mọc kẹt có thể gây sưng đau, áp xe vùng nướu.' },
          { label: 'Ảnh hưởng đến các răng kế cận', detail: 'Răng khôn mọc nghiêng đẩy vào răng số 7 dễ gây sâu kẽ, tiêu chân răng hoặc xô lệch hàm.' },
          { label: 'Giảm chất lượng ăn nhai và sinh hoạt', detail: 'Cơn đau âm ỉ kéo dài và viêm lợi trùm tái phát ảnh hưởng trực tiếp tới sức khỏe hằng ngày.' },
        ],
      },
      {
        heading: 'Kinh nghiệm nhổ răng nhẹ nhàng tại DentCare',
        items: [
          { label: 'Gây tê hiệu quả & thao tác ít sang chấn', detail: 'Giúp khách hàng thoải mái trong suốt quá trình thực hiện, hạn chế sưng đau sau nhổ.' },
          { label: 'Hướng dẫn chăm sóc hậu phẫu chi tiết', detail: 'Bác sĩ dặn dò chế độ ăn uống, vệ sinh và hẹn tái khám cắt chỉ/kiểm tra vết thương.' },
        ],
      },
    ],
  },
  {
    key: 'noi-nha',
    keywords: ['noi nha', 'tuy', 'nha chu', 'viem nuou', 'viem nha chu', 'endodontic'],
    eyebrow: 'BẢO TỒN RĂNG THẬT TỐI ĐA',
    image: '/images/services/noi-nha.jpg',
    imageAlt: 'Trang thiết bị điều trị nội nha và nha chu chuyên sâu tại DentCare',
    imageCaption: 'Điều trị nội nha và nha chu chuẩn xác giúp giữ lại răng thật bền lâu.',
    lead: 'Điều trị nội nha (chữa tủy) và nha chu tập trung xử lý triệt để ổ viêm bên trong ống tủy hoặc mô nâng đỡ quanh răng, chấm dứt cơn đau và bảo tồn răng thật.',
    sections: [
      {
        heading: 'Dấu hiệu cần điều trị nội nha hoặc nha chu',
        items: [
          { label: 'Đau nhức răng dữ dội, đặc biệt về đêm', detail: 'Dấu hiệu tủy răng đang bị viêm nhiễm cần được làm sạch và trám bít ống tủy kịp thời.' },
          { label: 'Nướu sưng đỏ, tụt lợi hoặc răng lung lay', detail: 'Can thiệp nha chu sớm giúp làm sạch túi lợi, ngăn tiêu xương ổ răng và mất răng.' },
          { label: 'Xuất hiện ổ mủ ở chân răng', detail: 'Cần chụp phim kiểm tra và điều trị triệt để tránh nhiễm trùng lan rộng.' },
        ],
      },
      {
        heading: 'Quy trình chuẩn xác & theo dõi sát sao',
        items: [
          { label: 'Làm sạch và tạo hình ống tủy tỉ mỉ', detail: 'Ngăn tái nhiễm khuẩn và tạo nền tảng vững chắc trước khi bọc sứ bảo vệ răng.' },
          { label: 'Lịch tái khám kiểm tra định kỳ', detail: 'Theo dõi quá trình lành thương của mô quanh chóp và nướu sau điều trị.' },
        ],
      },
    ],
  },
]

export function getCategoryGuide(group) {
  const haystack = normalizeText(`${group?.name || ''} ${group?.description || ''}`)
  const matched = SERVICE_CATEGORY_GUIDES.find(guide =>
    guide.keywords.some(keyword => haystack.includes(keyword))
  )
  if (matched) return matched

  return {
    key: 'default',
    eyebrow: 'CHUYÊN KHOA NHA KHOA',
    image: '/images/services/tong-quat.jpg',
    imageAlt: `Minh họa dịch vụ ${group?.name || 'Nha khoa'} tại DentCare`,
    imageCaption: `Giải pháp điều trị ${group?.name || 'nha khoa'} chuẩn y khoa tại DentCare.`,
    lead:
      group?.description ||
      `Danh mục ${group?.name || 'dịch vụ'} tại DentCare được xây dựng theo quy trình thăm khám bài bản, minh bạch chi phí và phù hợp với từng tình trạng răng miệng.`,
    sections: [
      {
        heading: 'Điểm nổi bật trong quy trình điều trị',
        items: [
          { label: 'Thăm khám & tư vấn 1-1 cùng bác sĩ', detail: 'Đánh giá kỹ tình trạng răng miệng trước khi đề xuất phương án phù hợp.' },
          { label: 'Chi phí minh bạch, rõ ràng', detail: 'Bảng giá niêm yết theo từng dịch vụ, thông báo đầy đủ trước khi thực hiện.' },
        ],
      },
    ],
  }
}
