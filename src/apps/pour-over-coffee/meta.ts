import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'daily',
  order: 40,
  icon: 'coffee',
  en: {
    name: 'Pour-over coffee',
    title: 'Pour-over coffee ratio calculator and brew timer',
    summary: 'Calculate water by weight and time each pour.',
    description:
      'Set your coffee dose and water ratio to get a four-pour recipe. Follow cumulative scale readings with a three-minute brew timer.',
    keywords: 'timer pour over v60 filter coffee brewing grams bloom ratio recipe',
    steps: [
      'Weigh the dry coffee and enter the dose in grams.',
      'Choose grams of water per gram of coffee. Tare the scale with your brewer in place.',
      'Start the timer as you add water. Pour until the scale reaches each target without taring again.',
    ],
    example:
      'For 20 g of coffee at 1 to 16, use 320 g of water. Stop at 60 g, 160 g, 240 g and 320 g on the scale.',
    question: 'Does this predict the weight in my cup?',
    answer:
      'The targets measure the water you add. Grounds retain some water. These timings are a starting recipe. Actual drawdown depends on grind size, filter and technique.',
  },
  vi: {
    name: 'Pha cà phê lọc',
    title: 'Tính tỉ lệ nước và hẹn giờ pha cà phê lọc',
    summary: 'Tính lượng nước và canh thời gian cho từng lần rót.',
    description:
      'Nhập lượng cà phê và tỉ lệ nước để chia thành bốn lần rót. Theo dõi số cân và đồng hồ pha ba phút.',
    keywords: 'hẹn giờ v60 pour over pha chế ủ cà phê lọc',
    steps: [
      'Cân cà phê khô rồi nhập số gam.',
      'Chọn số gam nước cho mỗi gam cà phê. Đặt dụng cụ lên cân và trừ bì.',
      'Bấm giờ khi bắt đầu rót. Rót đến từng mức hiển thị và không trừ bì giữa các lần rót.',
    ],
    example:
      'Với 20 g cà phê theo tỉ lệ 1 trên 16, cần 320 g nước. Dừng ở các mốc 60 g, 160 g, 240 g rồi 320 g.',
    question: 'Ly cà phê thành phẩm nặng bao nhiêu?',
    answer:
      'Các mốc đo lượng nước đã rót. Bã cà phê giữ lại một phần nước. Đây là công thức gợi ý. Thời gian nước chảy qua còn tùy độ xay, giấy lọc và cách rót.',
  },
} satisfies Meta;
