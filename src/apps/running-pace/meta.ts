import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'daily',
  order: 80,
  icon: 'run',
  en: {
    name: 'Running pace',
    title: 'Running pace calculator and race split planner',
    summary: 'Turn a finish goal into kilometer or mile splits.',
    description:
      'Calculate the steady pace needed for a race time. Plan every kilometer or mile, including a partial final split, and download the table.',
    keywords: 'running pace race 5k 10k half marathon miles km time split chart',
    steps: [
      'Pick a race distance or enter a custom distance.',
      'Enter your target time in hours, minutes and seconds.',
      'Choose kilometers or miles, then download the split table or copy it.',
    ],
    example:
      'To finish 10 km in 50 minutes at even pace, run each kilometer in 5 minutes. The 7 km checkpoint falls at 35 minutes.',
    question: 'Why can splits differ by one second?',
    answer:
      'Each checkpoint is rounded from the unrounded pace. This avoids accumulating rounding errors and keeps the final time equal to your goal.',
  },
  vi: {
    name: 'Tính tốc độ chạy',
    title: 'Tính nhịp chạy và thời gian từng chặng',
    summary: 'Chia thời gian mục tiêu theo từng km hoặc dặm.',
    description:
      'Tính nhịp chạy đều để về đích đúng giờ. Xem thời gian cho từng km hoặc dặm, kể cả đoạn lẻ cuối cùng, rồi tải bảng.',
    keywords: 'chạy bộ pace marathon thời gian 5k 10k đích km dặm',
    steps: [
      'Chọn cự ly có sẵn hoặc nhập quãng đường riêng.',
      'Nhập thời gian mục tiêu theo giờ, phút và giây.',
      'Chọn km hoặc dặm, rồi tải hoặc sao chép bảng thời gian.',
    ],
    example:
      'Để chạy 10 km trong 50 phút với tốc độ đều, mỗi km mất 5 phút. Bạn đến mốc 7 km sau 35 phút.',
    question: 'Vì sao đôi lúc các chặng lệch nhau một giây?',
    answer:
      'Mỗi mốc được tính từ tốc độ chưa làm tròn. Nhờ vậy sai số không cộng dồn và thời gian cuối trùng với mục tiêu.',
  },
} satisfies Meta;
