import type { Meta } from '../../lib/model';

export default {
  published: true,
  group: 'build',
  order: 20,
  icon: 'braces',
  en: {
    name: 'JSON to CSV',
    title: 'Convert a JSON array to CSV in your browser',
    summary: 'Flatten nested JSON into a spreadsheet-ready table.',
    description:
      'Paste a JSON object or array of records. Preview the columns and export CSV with commas or semicolons, all in this tab.',
    keywords: 'convert converter spreadsheet excel nested objects flatten array table delimiter',
    steps: [
      'Paste JSON up to 2 MB. Use one object or an array of objects.',
      'Choose a delimiter and check the first rows for nested columns.',
      'Copy the CSV or download a UTF-8 file. Keep formula protection on for unfamiliar text.',
    ],
    example:
      'The object {"city":{"name":"Huế"},"days":[1,2]} produces two columns, city.name and days. The list stays in a single cell.',
    question: 'What can change during conversion?',
    answer:
      'Missing values and nulls become blank cells. Literal dots in keys are escaped. Put long IDs in quotes to preserve digits. Formula protection prefixes risky text with an apostrophe. Import sensitive columns as text in your spreadsheet.',
  },
  vi: {
    name: 'JSON sang CSV',
    title: 'Đổi mảng JSON sang CSV trên trình duyệt',
    summary: 'Chuyển JSON lồng nhau thành bảng dữ liệu.',
    description:
      'Dán một đối tượng hoặc mảng JSON, kiểm tra các cột rồi xuất CSV với dấu phẩy hoặc chấm phẩy ngay trong thẻ này.',
    keywords: 'csv json bảng tính excel chuyển đổi dữ liệu danh sách',
    steps: [
      'Dán một đối tượng hoặc mảng đối tượng JSON tối đa 2 MB.',
      'Chọn dấu phân cách và kiểm tra các cột ở những dòng đầu.',
      'Sao chép CSV hoặc tải tệp UTF-8. Giữ tùy chọn chặn công thức với văn bản lạ.',
    ],
    example:
      'Với {"city":{"name":"Huế"},"days":[1,2]}, bảng có hai cột city.name và days. Danh sách nằm gọn trong một ô.',
    question: 'Dữ liệu có thể thay đổi thế nào?',
    answer:
      'Giá trị thiếu và null thành ô trống. Dấu chấm trong tên khóa được thêm dấu gạch chéo ngược. Đặt mã dài trong ngoặc kép để giữ đủ số. Chức năng chặn công thức thêm dấu nháy đơn trước văn bản đáng ngờ. Nên nhập cột nhạy cảm dưới dạng văn bản.',
  },
} satisfies Meta;
