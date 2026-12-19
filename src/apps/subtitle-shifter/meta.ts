import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'files',
  order: 50,
  icon: 'subtitles',
  en: {
    name: 'Subtitle shifter',
    title: 'Shift SRT subtitle timing by milliseconds',
    summary: 'Move every subtitle earlier or later in one pass.',
    description:
      'Fix a constant subtitle delay in an SRT file. Preview the new start and end times, then download the shifted subtitles.',
    keywords: 'srt captions sync offset delay advance subtitles timing movies',
    steps: [
      'Open a UTF-8 SRT file up to 1 MB or paste its contents.',
      'Enter a signed offset in milliseconds. Use a negative value to show subtitles earlier.',
      'Check the first shifted cues, then save the SRT and test it with your video.',
    ],
    example:
      'If a cue starts at 00:00:03,250 but speech starts at 00:00:02,500, enter −750 ms. Every cue moves 0.75 seconds earlier.',
    question: 'What if a subtitle goes below zero?',
    answer:
      'A cue crossing zero starts at zero. Cues ending at or before zero are left out and counted. This tool cannot correct a delay that grows over time.',
  },
  vi: {
    name: 'Chỉnh giờ phụ đề',
    title: 'Đồng bộ thời gian phụ đề SRT theo mili giây',
    summary: 'Dịch toàn bộ phụ đề sớm hoặc muộn hơn.',
    description:
      'Sửa phụ đề SRT bị lệch đều. Xem trước giờ bắt đầu và kết thúc mới rồi tải tệp đã chỉnh.',
    keywords: 'srt đồng bộ độ trễ phim chữ phụ đề dịch thời gian',
    steps: [
      'Mở tệp SRT dạng UTF-8 tối đa 1 MB hoặc dán nội dung.',
      'Nhập độ lệch theo mili giây. Dùng số âm để phụ đề hiện sớm hơn.',
      'Kiểm tra vài dòng đầu, lưu tệp SRT rồi xem thử với video.',
    ],
    example:
      'Nếu phụ đề hiện lúc 00:00:03,250 nhưng lời thoại bắt đầu lúc 00:00:02,500, nhập −750 ms. Các dòng sẽ hiện sớm hơn 0,75 giây.',
    question: 'Nếu thời điểm bắt đầu âm thì sao?',
    answer:
      'Dòng vắt qua mốc 0 sẽ bắt đầu từ 0. Các dòng kết thúc trước hoặc đúng mốc 0 bị bỏ và được đếm lại. Công cụ này không sửa được độ lệch tăng dần.',
  },
} satisfies Meta;
