# Study

App đọc và ôn tài liệu y khoa bằng tiếng Việt: đọc đầy đủ hoặc ôn nhanh, che từ khóa để tự nhớ, thẻ nhớ lặp lại ngắt quãng, tra bảng liều, tìm toàn văn không cần dấu, mở trang PDF gốc bên cạnh.

Repo này chỉ chứa **mã của app** và một chương mẫu với số liệu giả. Nội dung chắt lọc từ sách có bản quyền nên không nằm ở đây; `.gitignore` đã chặn `noi-dung/`, `dist/` và tệp PDF.

## Dựng

Cần Python 3, không cần cài thêm gói nào.

```sh
python3 tools/build.py                                   # dựng chương mẫu vào dist/
python3 tools/build.py --content noi-dung --out dist     # dựng nội dung của bạn
python3 -m http.server -d dist                           # mở http://localhost:8000
```

Thêm `--offline --vendor <thư mục>` để có một tệp HTML duy nhất chạy không cần mạng. Thư mục đó cần `pdf.min.js` và `pdf.worker.min.js` (từ `pdfjs-dist@3.11.174`) cùng `fonts.css` (font nhúng dạng base64).

## Viết một chương

Mỗi chương là một tệp `NN.md`. Xem `noi-dung-mau/01.md` để có ví dụ đủ các khối.

| Cú pháp | Kết quả |
|---|---|
| `@why …` rồi `@key` ở dòng ngay sau | Câu mở đầu và khung "Cốt lõi cần nhớ" |
| `## Tiêu đề [120-122]` | Một mục, kèm nút mở trang PDF |
| `> [!nho]`, `> [!bay]`, `> [!moc]`, `> [!capnhat]` | Mẹo nhớ, cẩn thận, mốc số liệu, đối chiếu |
| `@lieu Tên [trang]` … `@end` | Bảng liều, tự gom vào trang Tra liều |
| `@flow Tên` … `@end` | Lưu đồ; ` :: ` tách nhánh, `→` tách nhãn và việc làm |
| `@cards` với `Q:` và `A:` | Thẻ nhớ |

Trong bảng từ ba cột trở lên, ô đầu để trống nghĩa là cùng nhóm với hàng trên; app tự lặp lại tên để không hàng nào mất tên thuốc.

`viet-tat.txt` có mỗi dòng dạng `viết tắt|nghĩa|tiếng Anh`. Ô tìm kiếm dùng bảng này để tìm cùng lúc cả hai dạng.

Script báo lỗi và dừng khi bảng lệch cột, số trang nằm ngoài chương hoặc câu hỏi thiếu đáp án.

## Mã

- `js/app.js`: các trang, tìm kiếm, thẻ nhớ
- `js/store.js`: tiến độ học (trình duyệt, và đồng bộ theo tài khoản khi chạy trên claude.ai)
- `js/pdf.js`: mở PDF của người đọc ngay trên máy, không tải lên đâu
