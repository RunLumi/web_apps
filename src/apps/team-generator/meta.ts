import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'work',
  order: 70,
  icon: 'users-group',
  en: {
    name: 'Random teams',
    title: 'Random team generator for classes and groups',
    summary: 'Shuffle a list of names into evenly sized groups.',
    description:
      'Paste a roster and choose how many teams you need. Shuffle locally, check group sizes and copy the result without storing names.',
    keywords: 'random team generator people groups shuffle split class students sports',
    steps: [
      'Enter one person per line. Use distinct labels for people with the same name.',
      'Choose from 2 to 50 teams, up to the number of participants.',
      'Generate teams and copy the result before closing this tab.',
    ],
    example:
      'With 11 people and 3 teams, two teams get four members and one gets three. Every person appears once.',
    question: 'Are teams matched by skill?',
    answer:
      'The shuffle balances headcount only. It ignores ability, role and prior pairings. Repeated names count as separate entries.',
  },
  vi: {
    name: 'Chia đội ngẫu nhiên',
    title: 'Chia đội ngẫu nhiên cho lớp học và nhóm',
    summary: 'Trộn danh sách và chia thành các đội đều người.',
    description:
      'Dán danh sách, chọn số đội và chia ngẫu nhiên trên máy. Kiểm tra sĩ số rồi sao chép kết quả. Tên không được lưu.',
    keywords: 'tạo nhóm chia tổ lớp học trộn danh sách học sinh thể thao',
    steps: [
      'Nhập mỗi người một dòng. Thêm ký hiệu riêng nếu trùng tên.',
      'Chọn từ 2 đến 50 đội, tối đa bằng số người.',
      'Chia đội rồi sao chép kết quả trước khi đóng thẻ.',
    ],
    example:
      'Với 11 người và 3 đội, hai đội có 4 thành viên và một đội có 3. Mỗi người xuất hiện đúng một lần.',
    question: 'Các đội có cân bằng trình độ không?',
    answer:
      'Chỉ số lượng thành viên được cân bằng. Công cụ không xét kỹ năng, vai trò hay những lần chia trước. Mỗi dòng trùng tên vẫn được tính riêng.',
  },
} satisfies Meta;
