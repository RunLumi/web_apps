import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'files',
  order: 10,
  icon: 'photo-down',
  en: {
    name: 'Image compressor',
    title: 'Compress images to JPEG or WebP locally',
    summary: 'Resize a photo and shrink its file size before sharing.',
    description:
      'Turn a JPEG, PNG or WebP image into a smaller file. Adjust the longest side and quality, then compare sizes before downloading.',
    keywords: 'jpeg to jpg photo image file size resize reduce png webp convert',
    steps: [
      'Choose a still image up to 20 MB and 24 megapixels.',
      'Set the longest side in pixels and pick JPEG or WebP.',
      'Check the preview and byte count. Download the new file if it suits you.',
    ],
    example:
      'A 4032 × 3024 photo with a 1600 px limit becomes 1600 × 1200. A smaller original keeps its dimensions.',
    question: 'Why did the file get larger?',
    answer:
      'Re-encoding a highly compressed image can increase its size. Try a lower quality or a smaller edge. JPEG fills transparent areas with white. Animated images lose motion.',
  },
  vi: {
    name: 'Nén ảnh',
    title: 'Nén ảnh sang JPEG hoặc WebP trên máy',
    summary: 'Giảm dung lượng và đổi kích thước ảnh trước khi gửi.',
    description:
      'Nén ảnh JPEG, PNG hoặc WebP. Điều chỉnh cạnh dài và chất lượng, rồi so sánh dung lượng trước khi tải ảnh về.',
    keywords: 'jpeg webp png sang jpg hình ảnh dung lượng đổi cỡ thu nhỏ',
    steps: [
      'Chọn một ảnh tĩnh tối đa 20 MB và 24 triệu điểm ảnh.',
      'Đặt giới hạn cho cạnh dài theo pixel rồi chọn JPEG hoặc WebP.',
      'Xem trước và so sánh dung lượng. Tải bản mới nếu ưng ý.',
    ],
    example:
      'Ảnh 4032 × 3024 với giới hạn 1600 px sẽ thành 1600 × 1200. Ảnh nhỏ hơn giới hạn giữ nguyên kích thước.',
    question: 'Vì sao ảnh mới nặng hơn?',
    answer:
      'Ảnh đã nén kỹ có thể tăng dung lượng khi mã hóa lại. Hãy giảm chất lượng hoặc cạnh dài. JPEG thay vùng trong suốt bằng màu trắng. Ảnh động chỉ còn ảnh tĩnh.',
  },
} satisfies Meta;
