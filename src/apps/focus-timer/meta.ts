import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'work',
  order: 30,
  icon: 'clock-play',
  en: {
    name: 'Focus timer',
    title: 'Focus timer with custom work and break lengths',
    summary: 'Set a work interval and a short break with a quiet timer.',
    description:
      'Choose a work interval and break length, then start a quiet countdown. The tab title shows time remaining while you work.',
    keywords: 'pomodoro study work rest productivity 25 minute timer',
    steps: [
      'Set the minutes for focus and break time.',
      'Press Start. Pause or reset the current interval whenever you need.',
      'When the timer finishes, choose the next interval and start it.',
    ],
    example:
      'A 25-minute focus interval and a 5-minute break take half an hour if you start the break immediately.',
    question: 'Will it play an alarm?',
    answer:
      'This timer is silent. It uses the clock to catch up when you return to a background tab. Closing or reloading the page clears the session.',
  },
  vi: {
    name: 'Hẹn giờ tập trung',
    title: 'Hẹn giờ tập trung và nghỉ theo ý bạn',
    summary: 'Chọn thời gian làm việc và nghỉ với đồng hồ yên lặng.',
    description:
      'Chọn số phút tập trung và nghỉ rồi bắt đầu đếm ngược. Tiêu đề thẻ hiển thị thời gian còn lại khi bạn làm việc.',
    keywords: 'pomodoro học tập nghỉ ngơi đếm ngược phút',
    steps: [
      'Nhập số phút tập trung và nghỉ.',
      'Nhấn Bắt đầu. Bạn có thể tạm dừng hoặc đặt lại bất cứ lúc nào.',
      'Hết giờ, chọn khoảng tiếp theo rồi nhấn Bắt đầu.',
    ],
    example: 'Tập trung 25 phút rồi nghỉ ngay 5 phút là một chu kỳ nửa giờ.',
    question: 'Đồng hồ có đổ chuông không?',
    answer:
      'Đồng hồ chạy im lặng. Khi bạn quay lại thẻ, thời gian sẽ được cập nhật theo đồng hồ máy. Đóng hoặc tải lại trang sẽ xóa phiên đang chạy.',
  },
} satisfies Meta;
