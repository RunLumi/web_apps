import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'build',
  order: 60,
  icon: 'shadow',
  en: {
    name: 'CSS box shadow',
    title: 'CSS box-shadow generator with live preview',
    summary: 'Adjust a shadow, copy the CSS or share your settings.',
    description:
      'Design a CSS box-shadow with a live preview. Adjust offsets, blur, spread, color and opacity, then copy the rule or a settings link.',
    keywords: 'stylesheet design ui blur inset color css generator',
    steps: [
      'Set the horizontal and vertical offset in pixels.',
      'Tune blur, spread, color and opacity. Select Inset for an inner shadow.',
      'Copy the CSS declaration or send the settings link to a collaborator.',
    ],
    example:
      'A horizontal offset of 0 px, vertical offset of 12 px and blur of 28 px center a soft shadow below the element.',
    question: 'What is in a settings link?',
    answer:
      'The part after # stores the six slider and color values plus the inset switch. Anyone who opens the link can inspect or change those values.',
  },
  vi: {
    name: 'Bóng đổ CSS',
    title: 'Tạo và xem trước thuộc tính box-shadow CSS',
    summary: 'Chỉnh bóng đổ, chép CSS hoặc chia sẻ thông số.',
    description:
      'Xem trước bóng đổ CSS. Chỉnh độ lệch, độ mờ, độ lan, màu và độ đậm rồi sao chép mã hoặc liên kết cấu hình.',
    keywords: 'giao diện màu sắc box shadow thiết kế css',
    steps: [
      'Chọn độ lệch ngang và dọc theo pixel.',
      'Chỉnh độ mờ, độ lan, màu và độ đậm. Bật Bóng trong nếu cần.',
      'Sao chép thuộc tính CSS hoặc gửi liên kết thông số cho đồng nghiệp.',
    ],
    example: 'Độ lệch ngang 0 px, độ lệch dọc 12 px và độ mờ 28 px tạo bóng mềm ngay bên dưới phần tử.',
    question: 'Liên kết chứa gì?',
    answer:
      'Phần sau dấu # chứa sáu giá trị về kích thước, màu và độ đậm cùng trạng thái Bóng trong. Ai mở liên kết đều có thể xem và chỉnh các giá trị này.',
  },
} satisfies Meta;
