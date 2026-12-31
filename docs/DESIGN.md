# Design system

Lập ngày 16/11/2026. Đây là phần **làm đầu tiên**, trước mọi logic. Không màn hình nào được dựng khi token và component của nó chưa có trên trang mẫu (specimen) và chưa được duyệt.

## 1. Định hướng

**Theo quy ước của chess.com và Lichess, nhưng là sản phẩm của riêng mình.**

Người chơi cờ đã quen bố cục của hai trang này: bàn cờ chiếm phần lớn màn hình, tên và đồng hồ hai bên nằm sát mép trên/dưới bàn, danh sách nước đi hai cột ở bảng bên phải, ký hiệu `!!` `?` `??` cho chất lượng nước đi. Đi theo những quy ước đó giúp app dễ dùng ngay. Nhưng **không sao chép** nhận diện thương hiệu của họ.

| Lấy theo (quy ước chung của cờ) | Không lấy (thuộc về thương hiệu của họ) |
|---|---|
| Bàn cờ là trung tâm, bảng bên phải, thanh đánh giá bên trái bàn | Logo, tên, linh vật, giọng văn |
| Thanh người chơi + đồng hồ sát mép bàn | Bảng màu thương hiệu (xanh lá chess.com, nâu-cam Lichess) làm màu chủ đạo |
| Danh sách nước đi dạng bảng 2 cột, ký hiệu quân bằng hình | Bộ quân cờ độc quyền của chess.com |
| Ký hiệu chú giải cờ chuẩn: `!!` `!` `!?` `?!` `?` `??` | Biểu tượng xếp loại nước đi riêng của chess.com |
| Phím tắt: ← → để lùi/tiến, `f` lật bàn | |
| Giao diện tối là mặc định, có giao diện sáng | |

## 2. Thế nào là "trông như sản phẩm AI" và quy tắc tránh

Danh sách **cấm**, dùng để duyệt mọi màn hình:

- Gradient tím/xanh, nền "mesh", hiệu ứng kính mờ (backdrop blur).
- Emoji làm icon, biểu tượng lấp lánh ✨ cho tính năng AI, huy hiệu "AI-powered".
- Thẻ bo góc lớn (16px trở lên) với bóng đổ mềm và to; mọi thứ nằm trong card.
- Hero căn giữa kiểu trang marketing, khẩu hiệu to ở trang chủ.
- Font Inter mặc định, bộ icon Lucide dùng nguyên không chọn lọc.
- Chữ xám nhạt trên nền xám (tương phản kém), khoảng trắng thừa thãi khiến thông tin loãng.
- Văn phong: "Hãy cùng khám phá!", dấu chấm than dày đặc, gọi AI là "trợ lý thông minh".
- Nội dung giả: "Lorem ipsum", "Người chơi 1", bàn cờ ở thế khai cuộc trong ảnh minh họa.

Thêm sau đợt rà soát 18/11/2026 (`src/ui/refine.css`, nạp sau cùng), cũng **cấm**:

- Tiêu đề mục VIẾT HOA giãn chữ kèm đường kẻ ngang ("HÔM NAY ———"). Dùng chữ thường đầu
  câu, đậm vừa, cỡ `--fs-md`.
- Dòng danh sách kiểu menu cài đặt: ô icon vuông bên trái + chữ xám phụ + mũi tên ▷ bên phải.
  Dòng phẳng ngăn bằng nét kẻ; rê chuột chỉ đổi màu chữ tiêu đề.
- Icon lặp lại ở mọi dòng (quyển sách trước mỗi bài học). Icon chỉ khi nó mang nghĩa (dấu tích bài đã xong).
- Icon trang trí trong nút có chữ. Nút chỉ có icon (`.btn-icon`) thì giữ.
- Khung có vạch màu nhấn bên trái (kiểu "callout"). Thông điệp quan trọng đặt lên đầu, viết rõ.
- Ô số có nền hộp. Ô số chỉ là số + nhãn, không nền.
- Số in font mã (monospace). Số dùng font chữ thường với `tabular-nums`; font mã chỉ cho
  phím (`kbd`), PGN, mã mời.
- Thẻ "bạn" / "máy" cạnh tên người chơi (chess.com, Lichess không có). Riêng thẻ "AI" giữ,
  vì đã cam kết luôn báo rõ khi đối thủ là AI.
- Danh sách trong màn một cột bọc trong hộp. Dùng nét kẻ trên/dưới.

Đợt 2 cùng ngày, rà bằng hai bộ skill **impeccable** (`impeccable detect` + craft-floor) và
**ui-ux-pro-max** (checklist trước khi giao). Cũng **cấm**:

- Mẫu "số to + nhãn nhỏ" xếp thành hàng ô (hero-metric) ở Hồ sơ, Huấn luyện viên, Sảnh. Dùng
  bảng số `.facts`: nhãn trái, số phải, ngăn bằng nét kẻ, như trang hồ sơ Lichess. Riêng trang
  Thống kê (chỉ chủ trang xem, là bảng điều khiển thật) được giữ ô số.
- Hộp trong hộp: thẻ đối thủ có nền trong cột phải đã có nền, thẻ "Khoảnh khắc" trong bảng xem lại.
- Vạch màu bên trái ở MỌI chỗ, kể cả mục đang chọn của thanh điều hướng dọc (chỉ đổi nền).
- Ô chọn to kèm icon lớn cho lựa chọn nhỏ (chọn bên quân): một hàng nút cao 44px, icon 20px.
- Một dãy ô bằng nhau cho dữ liệu chỉ để đọc (Bậc thang AI): viết thành một dòng chữ.
- Thanh tỉ lệ kéo hết bề ngang (lỗi lặp lại, giai đoạn): tối đa 520px, hoặc bỏ nếu số đã nói đủ.
- Icon quyển sách ở từng nước khai cuộc trong sổ nước đi (tên khai cuộc đã ở ngay trên).
- Dòng trạng thái chỉ để báo "đang bật" (Trợ lý đang bật, Thế cờ ban đầu): nút trên thanh đã sáng.
- Chữ trắng trên nền nhấn dưới 4,5:1; chữ chức năng dưới 11px; easing nảy (bounce).
- Để trình duyệt tự vẽ phần của nó: màu bôi đen chữ, con trỏ nhập, thanh cuộn, ô tích phải theo
  màu app (`::selection`, `caret-color`, `scrollbar-color`, `accent-color`).

Đợt 3 (19/11/2026), rà lại bằng ảnh chụp mọi màn (agent độc lập soi theo bảng chấm của impeccable). Cũng **cấm**:

- Một màu nhấn gánh nhiều việc. Xanh ngọc (`--accent`) CHỈ cho nút chính và công tắc bật. `--accent-text` và
  `--accent-dim` giờ là màu trung tính; link là chữ thường gạch chân.
- Nhiều kiểu "đang chọn". Chỉ một kiểu: nền `--bg-3`, chữ `--text-1`, vạch 2px `--text-1` ở đáy. Nhóm lựa chọn
  (độ khó 1–8, bên cầm quân) là một khối liền có viền chung, không phải các ô rời.
- Icon nét mảnh kiểu bộ dựng sẵn ở thanh điều hướng. Điều hướng dùng icon đặc, hình của cờ (`nav-*` trong
  `src/ui/icons.ts`: Tốt, biên bản có dấu kiểm, mảnh ghép, mũ tốt nghiệp, bóng thoại); icon nét chỉ còn ở nút nhỏ trên thanh công cụ.
- Thẻ người chơi giống dữ liệu giả: hai ô xám y hệt, không Elo. Có Elo cạnh tên, quân đã ăn cùng hàng; máy là
  con Mã trên nền ô tối, mình là chữ cái đầu (khi không có ảnh).
- Dải ô màu "nhịp ván" tự chế. Màn xem lại dùng biểu đồ đánh giá như mọi trang cờ.
- Cột phải trống một khoảng to, nút nằm trên. Trong ván: sổ nước giãn hết chỗ, nút tua và nút việc dồn đáy.
- Dòng danh sách "tiêu đề đậm + một câu giải thích xám". Một hàng: tên trái, trạng thái ngắn phải (số, đã/chưa).
- Chữ đậm khắp nơi. 700 chỉ cho tiêu đề màn, nút chính, số to; nhãn nhóm và tên dòng 500.
- Biểu đồ/thanh tiến độ chỉ để trang trí (thẻ theo hộp H1–H5, thanh % theo giai đoạn): viết thành dòng số.
- Chân trang chen giữa màn có bàn cờ trên điện thoại/máy tính bảng.

Giữ có chủ ý dù công cụ dò của impeccable báo: gờ dưới 3px của nút (kiểu phím bấm chess.com,
mục 4.2) và chữ toạ độ trên ô cờ (tương phản ~3,4:1, đúng quy ước bàn cờ chess.com/Lichess).

Thay vào đó:

- **Ít hộp, nhiều nhịp.** Đây là luật quan trọng nhất. Thứ làm giao diện trông như máy sinh ra
  là nhét mỗi mẩu thông tin vào một thẻ bo góc riêng. Mỗi cột chỉ có **một** mặt nền (`.sheet`),
  bên trong chia bằng nét kẻ 1px. Tiêu đề phần là chữ nhỏ kèm nét kẻ (`rule()`), không phải
  tiêu đề to.
- **Số liệu viết thành dòng** (`stats()`), không phải ô to kiểu bảng điều khiển. Không có
  "nhãn xám nhỏ + số mono to" xếp thành lưới.
- **Mật độ thông tin cao, bề mặt phẳng.** Tách lớp bằng độ sáng của nền (4 bậc), không dùng bóng đổ.
  Chỉ hộp thoại được nổi lên và có bóng, vì nó chặn thao tác.
- **Bo góc nhỏ**: 4px cho nút/ô nhập, 6px cho mặt nền.
- **Chữ là chữ của người chơi cờ**: chiếu, chiếu hết, nhập thành, phong cấp, bắt tốt qua đường, khai cuộc, trung cuộc, tàn cuộc. AI tư vấn gọi là **"Huấn luyện viên"**, nói ngắn, như một người thầy ngồi cạnh, không có hình robot.
- **Icon tự vẽ** 26 cái trên lưới 24px, nét 1,5px, đầu nét vuông, cùng một bộ.
- **Dùng từ vựng hình của cờ**: nước đi viết bằng hình quân (`Nf3` → hình Mã + `f3`), bên cầm
  quân hiện bằng một con Vua nhỏ chứ không phải ảnh đại diện chung chung hay ô vuông tô màu
  (dễ bị nhầm thành ô tích chọn). Giao diện tối thì Vua (ở danh sách ván và dòng "Đen đi" của
  bài tập) nằm trên một ô sáng màu bàn cờ để Vua đen không thành hình rỗng; nhóm chọn Trắng/Đen
  thì để Vua trơn.
- **Việc phụ gom thành nhóm nút dính liền** (`toolbar()`), không phải một hàng nút rời rạc
  cùng cỡ.
- **Dữ liệu thật** ở mọi chỗ, kể cả trang mẫu: thế cờ thật, ván thật, tên khai cuộc thật.

## 3. Bố cục

### Điều hướng chung

**Từ 1101px: cột điều hướng dọc bên trái** (rộng 190px, cao hết màn hình), như
chess.com. Header ngang cũ ăn mất 56px chiều cao — đúng phần bàn cờ cần nhất.

```
┌──────────┬───────────────────────────────────────────────────┐
│ ♞ Lật Cờ │                                                   │
│          │      ♚ Máy cấp 3            ┌──────────────────┐  │
│ ▷ Chơi   │      ┌────────────────┐     │ tiêu đề + nút    │  │
│ ☑ Chấm   │      │                │     ├──────────────────┤  │
│ ▤ Ôn tập │      │    BÀN CỜ      │     │ một tấm thẻ liền │  │
│ ▥ Học    │      │                │     │ (nước đi, gợi ý, │  │
│ ⚇ Đấu    │      └────────────────┘     │  cấu hình ván)   │  │
│          │      ♔ Bạn                  └──────────────────┘  │
│ 👤 Nelson│                                                   │
└──────────┴───────────────────────────────────────────────────┘
```

- Tên app to nhất trong cột (22px, đậm) kèm con Mã, bấm vào về sảnh.
- Mục đang mở: nền `--bg-2` và **vạch nhấn 4px bên trái** (thay cho vạch 2px sát
  đáy header ngang trước đây).
- Tài khoản dồn xuống đáy cột.
- Bảng bên phải là **một tấm thẻ liền** (`--bg-1`, bo 6px) từ tiêu đề tới hết,
  không phải nhiều khung rời — nhiều khung rời là thứ làm giao diện cũ trông lổn nhổn.
- 768–1100px: vẫn header ngang, nhãn ẩn chỉ còn icon. Dưới 768px: điều hướng
  xuống thanh đáy cho vừa tầm ngón tay.
- Màn "Thiết kế" (trang mẫu) bỏ khỏi điều hướng, vẫn mở được bằng `#/thiet-ke`.

### Desktop (từ 1024px)

```
┌──────────────────────────────────────────────────────────────┐
│ ♘ Lật Cờ   Chơi  Xem lại  Ôn tập  Bạn bè           Nelson    │
├──────────────────────────────────────────────────────────────┤
│ Xem lại ván                    Phòng thủ hai Mã · C55  [nút] │
│                                                               │
│ ♚ Máy cấp 4  1550              96.1%   │ Huấn luyện viên      │
│ ┌─┬─────────────────────────────────┐  │ (lời bình)           │
│ │E│                                 │  ├──────────────────────┤
│ │v│            BÀN CỜ               │  │ Diễn biến (biểu đồ)  │
│ │a│   (vuông, cao tối đa = chiều    │  ├──────────────────────┤
│ │l│    cao cửa sổ trừ header và     │  │ 1. e4     e5         │
│ │ │    hai thanh người chơi)        │  │ 2. ♘f3    ♘c6        │
│ └─┴─────────────────────────────────┘  │ ...                  │
│ ♔ Nelson  1180                 90.6%   │ |◀ ◀ ▶ ▶|            │
└──────────────────────────────────────────────────────────────┘
```

- Thanh đánh giá rộng 22px, **dính sát** cạnh trái bàn cờ (cùng trong một khung viền).
- Bảng bên phải rộng 380px, cố định; bàn cờ co giãn theo phần còn lại.

### Điện thoại (dưới 768px)

```
┌───────────────────────┐
│ ♘ Lật Cờ      📖  👤 │  header rút gọn
├───────────────────────┤
│ Máy cấp 4       08:41 │
│ ┌───────────────────┐ │
│ │      BÀN CỜ       │ │  rộng hết màn hình
│ └───────────────────┘ │
│ Bạn             09:12 │
│ ▬▬▬▬ thanh đánh giá ▬ │  nằm ngang dưới bàn
│ 1.e4 e5 2.♘f3 ♘c6 ... │  danh sách nước cuộn ngang
│ ┌───────────────────┐ │
│ │ Huấn luyện viên   │ │
│ └───────────────────┘ │
├───────────────────────┤
│ Chơi Chấm Ôn Học HLV  │  nav dưới (tài khoản ở header)
└───────────────────────┘
```

Máy tính bảng (768–1100px): như desktop nhưng các mục trên header chỉ còn icon, bảng bên phải 320px.

### Ba tab: Chơi · Ôn tập · Học

- **Chơi** gộp cả đánh với máy lẫn đấu với người. Đầu cột phải là hai nút chế độ
  **Với máy / Với người**; bàn cờ giữ nguyên, chỉ cột phải đổi. Với người: chọn
  thời gian (3+2 Chớp, 5+0 Nhanh, 10+0 Vừa, 15+10 Thong thả), Tìm trận, mã mời;
  chưa đăng nhập thì nút Google nằm ngay đó. Ghép được là bàn cờ thành ván online.
  Đang dở ván online thì tab Chơi luôn hiện ván đó.
- **Chấm ván** (`#/xem-lai`) là tab thứ hai, cạnh Chơi (người dùng yêu cầu 31/12/2026; trước đó nó
  nằm khuất trong Hồ sơ). Trên cùng là ô gõ tên chess.com, Lichess và các ván gần đây của tên đó; rồi tới ô
  dán ván; cuối là ván đã chơi trên Lật Cờ. Ván vừa đánh xong vẫn chấm ngay tại bàn cờ, không bắt sang tab này.
- Điện thoại: thanh dưới đúng năm mục, tài khoản nằm trên header (biểu tượng kèm chữ).
- **Đấu** không còn là tab; link cũ `#/ban` tự chuyển về Chơi, chế độ Với người.

### Đấu với AI khi chưa có người (server/live/bots.ts)

Tìm trận 5 giây không ghép được người thì server ghép với một bot có Elo gần
nhất. **Bot luôn được báo rõ là AI**: khung "Bạn đang đấu với AI" ở đầu cột
phải suốt ván, nhãn **AI** cạnh tên, tiêu đề ghi "(AI)", ván lưu với tên
"Rookie (AI)", "Master (AI)"…. Không bao giờ giả làm người.

| Bot | Elo | Tính cách |
|---|---|---|
| Rookie | 600 | Mới tập, hay quên giữ quân |
| Steady | 900 | Chậm rãi, chắc tay |
| Blitz | 1200 | Ưa tấn công, thấy chiếu là chiếu |
| Solid | 1500 | Chơi thế trận, kiên nhẫn |
| Sharp | 1900 | Tính sâu, đòn chiến thuật |
| Master | 2300 | Cao thủ trầm tính |

- Engine Stockfish chạy trên server (tiến trình Node con, xếp hàng các yêu cầu).
  Bot dưới 1320 nghĩ nông rồi bốc nước theo trọng số; bot từ 1500 dùng giới hạn
  Elo của Stockfish.
- Nghĩ giống người: khai cuộc nhanh, giữa ván lâu hơn, gần hết giờ thì vội; tiêu
  đúng đồng hồ của bot.
- Lời thoại viết sẵn (không dùng mô hình ngôn ngữ): chào, bắt lỗi, tự nhận hớ,
  đang thắng/thua, xin thua, trả lời đề nghị hòa, chào cuối ván. Tối đa một câu
  mỗi 4 nước.
- Ván với bot tính Elo cho người chơi; Elo bot cố định, không lưu gì cho bot.
- Bot chịu thua khi hết cửa hai lượt liền sau nước thứ 30 (trừ Rookie và Steady —
  người mới thích được chiếu hết). Nhận hòa khi thế cân và ván đã dài.

### Bảng bên khi chơi với máy

Trước khi vào ván (như "Play Bots" của chess.com):

1. Một thẻ to cho đối thủ: con Mã đen, "Máy cấp 3", một câu mô tả.
2. **Độ khó**: một hàng tám ô số 1–8. Bản cũ là tám thẻ hai dòng chữ, nhìn như tờ khai.
3. **Bạn cầm quân**: ba ô Trắng / Ngẫu nhiên / Đen.
4. Một nút xanh **Chơi**. "Hai người một máy" là nút chữ nhỏ bên dưới.

Trong ván, từ trên xuống: tên khai cuộc → sổ nước (bấm vào nước nào là xem
thế cờ lúc đó) → bốn nút tua chia đều bề ngang → **ba nút việc có chữ**:
Gợi ý, Đi lại, Đầu hàng. Không còn hàng icon trơn bắt người chơi đoán. Đầu hàng
phải bấm hai lần (lần đầu nút đỏ lên "Chắc chưa?", tự huỷ sau 3 giây).

Hết ván: thẻ kết quả "Bạn thắng" / "Bạn thua" to, lý do nhỏ, rồi Xem lại ván ·
Chơi lại · Ván mới · Sao chép PGN.

Phần "Hôm nay" của Sảnh chỉ hiện lúc **chưa** vào ván.

### Cài đặt

Nút "Cài đặt" ở cột điều hướng (và trên thanh công cụ màn chơi). Đổi là thấy
ngay, không có nút Lưu. Lưu trong trình duyệt (`src/app/prefs.ts`):

- Màu bàn cờ: **Xanh lá (mặc định, như chess.com)**, Gỗ, Xanh dương, Đá
- Tối / Sáng, âm thanh, toạ độ, chấm nước đi được, tự phong Hậu

Phím tắt: ← → lùi/tiến, Home/End về đầu/cuối, F lật bàn.

### Bàn cờ nét

Bàn cờ co giãn theo cửa sổ nên bề ngang hay ra số lẻ (658px → 82,25px một ô;
màn Windows phóng 125% còn thành 102,8 điểm ảnh thật). Mép ô rơi giữa hai điểm
ảnh là nhoè. `src/board/snap.ts` đo chỗ trống, đổi ra **điểm ảnh thật** của
màn hình, làm tròn xuống bội số của 8 rồi đặt `--board-px`. Ô cờ vẽ với
`shape-rendering="crispEdges"`.

## 4. Token

Tất cả màu, cỡ chữ, khoảng cách là biến CSS trong `src/ui/tokens.css`. Không component nào được viết màu cứng. Giá trị dưới đây là điểm xuất phát, sẽ chỉnh trên trang mẫu.

### 4.1 Màu nền và chữ

| Token | Tối (mặc định) | Sáng | Dùng cho |
|---|---|---|---|
| `--bg-0` | `#302E2B` | `#F3F1EC` | Nền trang |
| `--bg-1` | `#262421` | `#FFFFFF` | Bảng bên, cột điều hướng |
| `--bg-2` | `#3C3A37` | `#ECE9E2` | Ô nhập, mục đang chọn, nút thường |
| `--bg-3` | `#4B4845` | `#E2DED5` | Hover |
| `--line` | `#3F3D39` | `#D9D4C9` | Viền 1px |
| `--text-1` | `#FFFFFF` | `#1D1B18` | Chữ chính |
| `--text-2` | `#C9C8C6` | `#57524A` | Chữ phụ |
| `--text-3` | `#A7A5A3` | `#7D776D` | Nhãn, chú thích nhỏ |

Bảng tối lấy theo họ màu của chess.com (xám nâu ấm, nền trang SÁNG hơn bảng bên).
Bản trước (`#1A1917`, gần đen) làm bàn cờ trông như dán lên một cái hố.

Nền ngả ấm (xám nâu) chứ không phải xám xanh lạnh kiểu dashboard.

### 4.2 Màu nhấn và trạng thái

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--accent` | `#1B8072` tối (4,8:1 với chữ trắng) / `#1A7A6C` sáng (xanh ngọc — cố ý khác xanh lá của chess.com) | Nút hành động chính ("Bắt đầu ván"), trạng thái đang chọn. Chữ trên nền nhấn màu trắng, đậm |
| `--accent-edge` | `#156358` | Gờ dưới 3px của nút chính — nút "dày" như chess.com chứ không phẳng lì |
| `--accent-text` | `#56CDBB` | Chữ màu nhấn trên nền tối (chip đang bật…) |
| `--danger` | `#F07A6D` tối / `#B5352B` sáng | Đầu hàng, xóa, hết giờ. Bản tối sáng lên vì nền mới xám hơn: đỏ cũ chỉ đạt 4,15:1 |
| `--ok` | `#6FA35A` | Kết nối tốt, giải đúng |
| `--clock-active` | `--text-1` trên `--bg-3` | Đồng hồ bên đang đi |
| `--clock-low` | `#D2493E` | Dưới 20 giây |

Chỉ có **một** màu nhấn. Màu xếp loại nước đi (dưới đây) là ngôn ngữ riêng, không dùng làm màu trang trí.

### 4.3 Xếp loại nước đi

Dùng ký hiệu chú giải cờ chuẩn, hiển thị thành huy hiệu tròn 16px cạnh nước đi và trên ô đích của bàn cờ khi review.

| Loại | Ký hiệu | Màu | Điều kiện (xem IMPLEMENTATION.md) |
|---|---|---|---|
| Sách (nước khai cuộc lý thuyết) | icon sách (tự vẽ) | `#A38B6D` | Có trong dữ liệu khai cuộc |
| Tốt nhất | `★` | `#5FA36A` | Trùng nước tốt nhất của engine |
| Tốt | `✓` | `#8FB07A` | Mất dưới 5% cơ hội thắng |
| Thiếu chính xác | `?!` | `#E3B53B` | từ 5% |
| Sai | `?` | `#E2873A` | từ 10% |
| Sai nghiêm trọng | `??` | `#D2493E` | từ 20% |
| Bỏ lỡ | `✕` | `#C2675E` | Có chiếu hết hoặc thắng quân mà không đi |

Thang màu xanh → vàng → cam → đỏ là quy ước chung; giá trị màu là của riêng app.

### 4.4 Chữ

- **IBM Plex Sans** cho giao diện; **IBM Plex Mono** cho đồng hồ, điểm đánh giá, FEN/PGN;
  **IBM Plex Serif** cho lời bình của Huấn luyện viên và chữ đọc thành câu. Ba kiểu chữ cùng
  một họ nên đi với nhau được, mà chữ có chân ở phần lời bình tạo cảm giác chú thích trong
  sách cờ thay vì khung chat của trợ lý. Cả ba có đủ dấu tiếng Việt (đã kiểm tra).
- Tự host file woff2 (bộ ký tự Latin + Việt) trong `public/fonts/`, không gọi Google Fonts lúc chạy.

| Token | Cỡ / dòng | Độ đậm | Dùng cho |
|---|---|---|---|
| `--fs-xs` | 12 / 16 | 500 | Nhãn, tọa độ bàn cờ |
| `--fs-sm` | 13 / 18 | 400 | Danh sách nước, chú thích |
| `--fs-md` | 14 / 20 | 400 | Chữ cơ bản trên desktop |
| `--fs-lg` | 16 / 24 | 500 | Chữ cơ bản trên điện thoại, lời bình HLV |
| `--fs-xl` | 20 / 28 | 600 | Tiêu đề màn hình |
| `--fs-2xl` | 28 / 34 | 600 | Kết quả ván ("Trắng thắng · hết giờ") |
| `--fs-clock` | 24 / 28 Mono | 500 | Đồng hồ |

Không có cỡ chữ nào lớn hơn 28px. Không chữ in hoa toàn bộ trừ nhãn rất nhỏ.

### 4.5 Khoảng cách, bo góc, viền

- Khoảng cách theo bậc 4px: `4, 8, 12, 16, 24, 32, 48`.
- Bo góc: `--r-sm 4px` (nút, ô nhập, huy hiệu vuông), `--r-md 6px` (bảng). Huy hiệu xếp loại tròn.
- Không bóng đổ, trừ menu nổi và hộp thoại: một bóng duy nhất `0 8px 24px rgb(0 0 0 / .35)`.

### 4.6 Chuyển động

- **Quân cờ phải trượt tới ô đích, không được nhảy cóc.** 240ms, đường cong
  `cubic-bezier(.25,.8,.3,1)` (`--t-piece`, `--ease-piece`). Lần đầu đặt 150ms vẫn bị chê
  "nhoay nhoáy"; Lichess để 250ms ở mức thường. Số này phải bằng `PIECE_SLIDE_MS` trong
  `src/board/timing.ts` — có test canh.
  Quân nhảy tức thì làm ván cờ có cảm giác chóng mặt và khó theo dõi — mắt không kịp
  thấy quân nào vừa đi.
  Cách làm: bàn cờ vẽ lại với quân đã ở ô đích, rồi đẩy ngược quân về ô xuất phát và cho
  nó trượt về chỗ. Nhờ vậy không phải giữ lại bàn cờ cũ. Lớp `.pc` bên trong mỗi quân
  tồn tại chỉ để nhận CSS transform mà không phá vị trí ô.
  **Hệ quả cần nhớ:** mỗi lần vẽ lại màn hình là dựng lại cả bàn cờ, nên bất kỳ lần vẽ
  nào trong lúc quân đang trượt sẽ cắt ngang animation. Những việc không gấp (hiện
  "đang nghĩ", cập nhật thanh đánh giá, đi nước đi trước) phải hoãn `PIECE_SLIDE_MS`.
  Đồng hồ ván online vì thế cập nhật **tại chỗ** mỗi giây, không dựng lại cả trang.
- **Quân thả bằng tay thì không trượt nữa** — nó đã nằm sẵn ở ô đích dưới con trỏ.
- **Máy không được đáp ngay lập tức.** Mỗi cấp có `minThinkMs` (1,3–1,9 giây) nhân hệ số
  ngẫu nhiên 0,7–1,5; máy nghĩ và "ngẫm" cùng lúc nên cấp cao không bị chậm thêm. Bản đầu
  0,7–1,1 giây vẫn bị chê nhanh quá.
- Bảng, tab: chuyển ngay, không trượt, không nảy.
- Tôn trọng `prefers-reduced-motion`: tắt mọi chuyển động trừ quân cờ (giảm còn 80ms).

### 4.6a Màn có bàn cờ: bàn cờ là thứ to nhất

Bàn cờ là chỗ người chơi nhìn vào suốt ván, nên nó phải chiếm gần hết chiều cao
cửa sổ. Hai quy tắc:

- **Chỉ một header.** Trên màn hình rộng, dòng tiêu đề riêng của màn (tên màn,
  trạng thái, các nút) chuyển lên đầu cột bên phải, không nằm thành một tầng
  ngang nữa — chess.com và Lichess đều vậy. Hai tầng header ăn mất ~70px chiều
  cao, mà chiều cao chính là thứ quyết định bàn cờ to được bao nhiêu. Tên màn
  vẫn còn trong mã cho trình đọc màn hình, chỉ là không vẽ ra.
- **Bàn cờ dính khi cuộn** và không giãn theo cột bên. Màn Xem lại có cột phải
  cao hơn bàn cờ nhiều; nếu để lưới chia đều, phần cao dư sẽ đẩy bàn cờ xuống.
- **Vừa đúng một màn hình, không cuộn trang.** Từ 1101px trở lên: không chân trang,
  trang không cuộn, cột phải tự cuộn bên trong. Trang cuộn được thì bàn cờ trôi lên
  trôi xuống trong lúc đánh.
- Cột phải là flex với `flex: none` cho từng khối, không phải lưới: cột cao cố định
  nên lưới ép các khối co lại, mà `.sheet` có `overflow: hidden` nên nó **cắt cụt**
  nội dung thay vì cho cuộn.
- Chiều cao dành cho bàn cờ = `100vh - header - 132px`. 132 là đo thật (hai thanh
  người chơi 42, hai khe 4, viền 2, lề 32 = 126) cộng chút dư, vì trang không cuộn
  được nên tràn là mất hẳn.
- Kết quả: 1524×800 cho bàn cờ 610px (ban đầu 470px); 1920×1080 cho 890px.
  Màn hẹp hơn 1101px thì quay về một cột, bàn cờ trên, cột bên dưới, trang cuộn lại.
- **Bộ quân dùng nguyên bản cburnett, nét gốc 1.5.** Đã thử làm dày lên 2.1 cho "nét
  căng": phóng to 2× thì đậm và rõ thật, nhưng ở cỡ thật (ô ~74px) các chi tiết dính
  vào nhau, Xe mất khe, Mã bết. Chọn độ dày nét phải nhìn ở đúng cỡ sẽ dùng.
- **Người mới thấy quân hình** (từ 30/12/2026): Merida trên bàn Xanh lá. Bàn Trắng đen với bộ
  Chữ cái là lựa chọn trong Cài đặt; ai đã lưu cài đặt thì giữ nguyên.
- **Bài của lớp mượn quân hình.** Trẻ 6–14 tuổi học trên quân thật. Màn làm bài của lớp (và bài thầy cô mở để chữa) hiện Merida trên bàn Xanh lá nếu
  máy đang để bộ Chữ cái; cài đặt không bị ghi đè (`setClassLook` trong `src/app/prefs.ts`).
- **Bàn cờ liền mép, không khung.** chess.com để ô cờ chạy thẳng ra rìa; thêm viền
  quanh bàn chỉ làm nó trông nhỏ lại.
- **Thanh người chơi xếp như chess.com**: ảnh đại diện bên trái (không có ảnh thì vẽ
  quân Vua của bên đó), tên và điểm ở giữa, **quân đã ăn nằm ngay dưới tên**, đồng hồ
  là một ô to bên phải. Bên đang đến lượt thì đồng hồ sáng hẳn (nền sáng, chữ tối),
  bên kia chìm xuống — nhìn một cái là biết ai đang bị trừ giờ.
- **Bên đang đến lượt nổi lên, bên kia chìm xuống** (mờ 55%). Nhìn bàn cờ là biết tới
  phiên ai, không phải đọc chữ. Vì vậy dòng tiêu đề không nhắc "lượt Trắng" nữa.
- **Sổ nước đi có vạch chia giữa cột Trắng và cột Đen.** Không có nó thì hai bên dính
  vào nhau, mắt phải tự dò nước nào của ai.
- **Hết ván thì hiện một thẻ kết quả**, không phải một dòng chữ lẫn trong sổ nước đi:
  ai thắng, vì sao, và hai nút đi tiếp (Xem lại ván, Ván mới).
- **Tên khai cuộc hiện ngay trong lúc đánh** ("C50 Italian Game"), không bắt đợi tới
  màn Xem lại. Đây là app học cờ, biết mình đang đi vào khai cuộc nào là một phần của
  việc học.
- Thanh người chơi **cao cố định 54px**. Trang không cuộn được nên nó phình ra là bàn
  cờ bị cắt; để tự do thì thêm hàng quân đã ăn là tràn mất thanh dưới.
- **Vào mục Chơi là thấy bàn cờ ngay**, phần chọn đối thủ nằm ở cột phải và biến mất
  khi bấm Bắt đầu. Trước đây đó là một trang riêng toàn nút, không có bàn cờ nào.
- **Sảnh dùng chung đúng bàn cờ đó.** Mở latbai.vn là đánh được luôn, không phải bấm
  thêm nhịp nào. Phần riêng của Sảnh — việc hôm nay, trình độ, sổ ván đã chơi — gắn
  xuống dưới cột phải, cuộn cùng cột. Sảnh không có bàn cờ riêng, không có bài tập xem
  trước: hai bàn cờ trên một trang chỉ làm người ta phân vân bấm cái nào.

### 4.6b Thao tác trên bàn cờ

Theo đúng thói quen của người đã chơi chess.com/Lichess, không bắt học cách mới:

- **Kéo thả** hoặc **bấm quân rồi bấm ô** đều được. Quân đang kéo bám theo con trỏ, ô gốc
  để lại bóng mờ (30%), ô dưới con trỏ có viền. Thả ra ngoài thì quân về chỗ, vẫn giữ chọn.
- **Chuột phải kéo** vẽ mũi tên, **chuột phải bấm** tô kín cả ô (nằm dưới quân), như
  chess.com. Màu theo chess.com: mũi tên mặc định **cam** `#FFAA00`, tô ô mặc định **đỏ**
  `#EB6150`; giữ **Shift** xanh lá `#9FCF3F`, **Ctrl** đỏ, **Alt** xanh dương `#52B0DC`.
  Vẽ lại đúng nét đó thì xoá. Chuột trái hoặc đi một nước thì xoá hết.
- **Mũi tên chỉ đi được những đường quân ở ô xuất phát đi được** (`arrowDests()` trong
  `shared/premove.ts`): Tốt lên một/hai ô hoặc chéo một ô, Mã chữ L, Tượng chéo...
  Ô xuất phát trống thì cho mọi đường của Hậu và Mã. Kéo từ Tốt h2 tới f7 là không vẽ gì.
  Con trỏ lệch khỏi đường thì mũi tên bắt vào ô hợp lệ gần nhất (trong vòng một ô).
- Nước của Mã là hình chữ L nên mũi tên cũng gấp khúc: đi hai ô theo trục dài trước rồi
  mới rẽ. `arrowPath()` trong `src/board/Board.ts`.
- Mũi tên người chơi: thân 0,17 ô, đầu nhọn dài 0,32 ô rộng 0,44 ô, độ mờ 0,8 (cả thân lẫn
  đầu chung một lớp mờ). Đầu nhọn có kích thước **cố định theo ô**, không dùng `<marker>` của
  SVG: marker phình theo độ dày nét, mũi tên một ô thành một mẩu thân dưới cái đầu to như
  cái đèn bàn. `arrowShape()` trong `src/board/Board.ts`.
- **Đi trước (premove)** khi chưa tới lượt: chọn được mọi ô quân đó *về hình học* tới được
  trên bàn trống (kể cả ô quân mình đang đứng, để ăn lại). Tới lượt mới kiểm tra luật thật,
  không hợp lệ thì bỏ. Ô đi trước tô xanh xám. Chuột phải, bấm ra ngoài, hoặc Esc là huỷ.
- Bàn phím: mũi tên di chuyển, Enter chọn/đi, Esc huỷ.

### 4.6c Màu trạng thái trên bàn cờ

| Trạng thái | Cách vẽ |
|---|---|
| Nước vừa đi, ô đang chọn | Vàng chanh của chess.com, 42% / 55% |
| Ô đi được / ăn được | Chấm tròn / vòng tròn đen 20% (tắt được trong Cài đặt) |
| Đang bị chiếu | Quầng đỏ toả ra từ ô Vua |
| Đi trước | Hai ô tô xanh xám |
| Ô người chơi tô | Tô kín cả ô, đỏ/xanh lá/xanh dương, 80% |
| **Chiếu hết** | Ô Vua thua đỏ hẳn lên (nháy một nhịp), góc ô có huy hiệu đỏ dấu **#**; Vua thắng có huy hiệu xanh hình **vương miện** |
| Đầu hàng / hết giờ | Vua thua mang huy hiệu đỏ hình lá cờ / đồng hồ; Vua thắng mang vương miện |
| Hòa | Cả hai Vua mang huy hiệu xám dấu **=** |

Huy hiệu hết ván "nảy" ra một lần (CSS `.end-badge`); vẽ lại bàn cờ thì đứng yên.
Lùi về xem nước cũ thì huy hiệu ẩn đi, quay lại nước cuối thì hiện.

### 4.6d Xem lại ván: ngay trên bàn cờ vừa chơi (USP: miễn phí)

chess.com bắt trả tiền cho "Game Review". Ở đây hết ván là có bảng xem lại, ngay
trong cột phải của tab Chơi (và ván online), **không sang màn khác**. Việc chấm là
của Stockfish chạy trong trình duyệt — không phải AI, không tốn server.

**Chấm ngầm trong lúc chơi** (`src/analysis/precompute.ts`): mỗi thế cờ vừa có là
một engine riêng (không đụng engine đang đánh) chấm ngay, 300ms/thế cờ, 3 dòng.
Hết ván chỉ việc lấy kết quả: đo được 0,4 giây cho ván 12 nước. Ván online cũng
chấm ngầm nhưng chỉ hiện khi ván xong.

Bảng xem lại (`src/ui/report.ts`), từ trên xuống — ít chữ, một chỗ để mắt nhìn. Lời giải thích đứng
trước con số: máy tính 1366x768 phải thấy trọn thẻ, điện thoại thẻ nằm ngay dưới bàn cờ.

- **Khoảnh khắc** (tối đa 5 nước hỏng nặng nhất) dạng thẻ nhỏ, nút chữ "Tiếp" nhảy
  tới cái sau (không dùng cặp ‹ ›: trùng dáng với thanh ◁ ▷ của sổ nước ngay dưới).
- **Thẻ nước đang xem** (nước nào cũng có, cả nước hay): xếp loại; vì sao; đối thủ có thể đáp gì; thế
  cờ đổi ra sao **bằng lời** (thắng rõ → ngang ngửa), không in điểm engine (−19.0 khi cầm Đen là
  điểm theo Trắng, người mới đọc ngược). Không nhắc lại cái nhãn: không nhận ra kiểu lỗi nào thì
  nước đáp của đối thủ chính là lý do. Trên máy tính thẻ giữ chỗ tối thiểu để phần dưới không nhảy.
- **Chữ đáng chú ý được tô** (`highlight` trong `src/analysis/explain.ts`): quân + ô và tên đòn, nền
  màu xếp loại của nước, chỉ trong câu "vì sao". Ô được nhắc tới thì trên bàn có vòng tròn cùng màu.
- **Nên đi** (nước hỏng) / **Nước tốt khác** (nước hay): tối đa 3 dòng, mỗi dòng nước | làm được gì |
  ghi chú. Bấm dòng nào mũi tên trên bàn chỉ nước đó; nước hỏng thì mũi tên tự chỉ nước mạnh nhất.
  Không liệt kê nước đã đi, nước kém hẳn nước đầu (mất từ 10% cơ hội thắng), nước bị chiếu hết.
- Lý do của từng nước tính từ luật cờ (`moveReason`), không phải AI; không chắc thì để trống.
- **Độ chính xác**: số của mình to, của đối thủ nhỏ bên phải. Không thanh, không %. Dưới nó là đồ thị
  thế cờ: bấm điểm nào thì bàn cờ nhảy tới nước đó.
- **Thang điểm theo chess.com** (`shared/winrate.ts`): Thiếu chính xác / Sai / Sai nghiêm trọng là mất
  5 / 10 / 20% cơ hội thắng. Độ chính xác hiện ra luôn đi qua `gameAccuracy` (số lưu trong máy chủ
  là số thô): đo trên 47 ván có điểm của chess.com, lệch trung bình 4 điểm thay vì 14.
- Không bảng đếm 7 loại, không nút "Nước hỏng trước/sau" to.

Ván đã lưu (tab Chấm ván hoặc Hồ sơ, `#/xem-lai?game=N`) và ván được chia sẻ mở đúng
bố cục này: bàn cờ trái, bảng xem lại + sổ nước + nút tua phải.

**Xem lỗi của: Trắng | Đen | Cả hai** nằm đầu mọi bảng chấm. Đổi bên là đổi khoảnh khắc, độ chính
xác và (ở tab Chấm ván) xoay bàn cờ về bên đó. Mặc định: bên của người chơi; ván dán vào thì cả hai,
lần sau tự mở đúng bên của tên đã chọn (nhớ trong localStorage, không gửi đi đâu).

**Dán ván** (`src/analysis/pgnImport.ts`): dán là chấm luôn, không hỏi gì thêm. Máy tự nhặt nước đi
từ bất cứ thứ gì được dán (PGN, danh sách nước kèm giờ, lẫn lời nhắn, chép theo cột, sai thứ tự). Hỏng
giữa chừng thì chấm phần đọc được và nói hỏng ở nước nào; mất hình quân thì đoán và **nói rõ là đoán**.
Không bao giờ bắt người dùng tự sửa cho đúng kiểu khi máy đọc được.

**Lấy ván theo tên** (`src/app/outside.ts`, `src/ui/screens/outside.ts`): trình duyệt hỏi thẳng chess.com, Lichess, không
qua máy chủ. Mỗi dòng một ván: quân mình cầm, đối thủ, **thắng thua của mình**, thể loại, bao lâu trước; chấm rồi thì có thêm
điểm. Bấm là chấm. Hiện 6 ván, còn lại sau nút "Xem thêm". Biết tên rồi thì ô gõ tên thu lại còn một dòng, nhường chỗ
cho danh sách; "Đổi người chơi" mở lại ô đó, kèm nút "Quên tên …". Tên chỉ nhớ trong trình duyệt.
Script kiểm tra luôn dùng dữ liệu giả (`scripts/mock-outside.mjs`), không hỏi hai trang thật.

**Luyện nước sai** (`#/luyen`, `src/ui/screens/drill.ts`): nút chính của bảng chấm khi bên đang xem có nước sai. Đi lại đúng
thế cờ đó, tối đa 8 nước nặng nhất, theo thứ tự ván. Đi hỏng thì bàn cờ đứng ở thế sau nước đó, mũi tên đỏ chỉ
đối thủ phạt thế nào, và **không lộ đáp án**. Nước khác đáp án mà không mất gì vẫn là đúng (chấm bằng chính engine). Điện
thoại: nước đã đi trong ván nằm trên bàn cờ, lời nhận xét sát dưới bàn, hàng nút thay chỗ thanh mục ở đáy. Máy tính:
cột phải có danh sách các nước sai, nước nào xong thì ghi xong bằng cách nào (không ghi đáp án).

"Bỏ lỡ" chỉ khi bỏ chiếu hết mà **không còn thắng chắc** (cơ hội thắng < 0,9).
Bỏ chiếu hết mà vẫn hơn cả Hậu chỉ là thắng chậm hơn, không phạt.

Trên bàn cờ, nước đang xem mang **nhãn xếp loại**: khung màu quanh ô đến và một
nhãn vuông dán ở góc trên phải ô (★ ✓ ?! ? ?? ✕). Nước hỏng có thêm mũi tên mảnh
chỉ nước nên đi.

Đã đăng nhập thì kết quả chấm được lưu cùng ván, nước sai thành thẻ ôn tập.

### 4.6e Giữ chân người chơi

- **Bài tập của ngày** (dòng đầu ở Sảnh): cả trang giải chung một bài mỗi ngày, chọn cố
  định theo ngày (giờ Việt Nam). Chỉ tính lần giải đầu; chuỗi ngày liên tiếp (hôm nay
  chưa làm thì chưa mất chuỗi). Chưa giải thì dòng có vạch nhấn trái.
- **Thử thách AI** (Chơi → Với người): bấm thẳng một trong 6 AI để đấu ngay, tính Elo.
  AI đã thắng có dấu tích; Hồ sơ có "Bậc thang AI · đã hạ x/6".
- **Biểu đồ Elo** trong Hồ sơ: Elo online và Elo bài tập theo từng ván/bài (trục ngang là
  thứ tự, không phải ngày — người chơi thất thường thì trục ngày toàn khoảng trống).

### 4.6f Huấn luyện viên: tab riêng, AI đọc lịch sử ván

AI không bình từng nước, từng ván. Nó là **tư vấn viên** nhìn cả lịch sử ván:

**Dữ liệu (máy nhà).** Mọi ván đã lưu đều được chấm: trình duyệt chấm ngay khi hết
ván; ván nào trình duyệt chưa chấm (ván cũ, đóng trang sớm, ván online không mở lại)
thì `server/analyst.ts` chấm nền bằng Stockfish trên máy chủ (engine riêng, mới nhất
trước, nhường trình duyệt 3 phút đầu). Mỗi ván đã chấm có một dòng **game_insights**:
độ chính xác, số nước hỏng, độ chính xác theo giai đoạn, kiểu lỗi từng nước hỏng
(`shared/coach.ts gameInsight`) — AI chỉ đọc bảng này, không đọc ván thô.

**Tab Huấn luyện viên** (`#/huan-luyen`, có trên thanh điều hướng): nhận xét (AI viết),
ba ô số, độ chính xác theo giai đoạn, lỗi hay lặp lại (mỗi kiểu một thanh + "Xem lần
gần nhất" mở đúng nước đó trong ván), lộ trình 3 bài. Chưa đủ 3 ván / máy chủ đang
chấm ván cũ thì nói rõ.

**Gắn vào luồng:** Sảnh ("Hôm nay": Huấn luyện viên gợi ý bài X vì bạn hay …; mục
"Lỗi bạn hay lặp lại"), tab Học (khung gợi ý ở đầu + nhãn "Huấn luyện viên gợi ý" trên
bài), bảng xem lại sau ván (dòng dẫn sang tab), Hồ sơ (thẻ một dòng).

**AI viết, code kiểm** (`validateAdvice`): mọi con số phải có trong nhận định, không ô
cờ, không hứa kết quả, đúng số câu; sai là dùng lời viết sẵn. Nhận định không đổi thì
dùng lại lời đã viết.

**Toàn trang (chỉ chủ trang, #/thong-ke):** gộp game_insights của mọi người chơi 30
ngày, không tên, không ván cụ thể; AI nhận xét người chơi đang vướng gì và gợi ý nên
làm gì với từng bài học cần nhất.

### 4.6i Trợ lý trong ván (chỉ chơi với máy)

Bật/tắt ở bảng chọn đối thủ (mặc định bật) và nút Trợ lý trên thanh công cụ trong ván;
đồng bộ theo tài khoản. Không có ở ván online (là gian lận) và ở bàn cờ nổi (không đủ chỗ).

- Trợ lý chỉ **chấm**, không bao giờ chặn ván: máy luôn đáp bình thường. (Trước 11/2026 nước
  hỏng làm máy dừng lại bắt chọn Xem hướng dẫn / Tự đi lại / Bỏ qua — người chơi chê là
  "không cho đi tiếp".)
- Mỗi nước của người chơi được chấm trong lúc máy nghĩ (`src/analysis/assist.ts`), bằng engine
  chấm ngầm riêng, không tranh với engine của máy.
- Sổ nước đi mang nhãn xếp loại (??, ?, ?!, !…) cạnh từng nước của người chơi, giống bảng xem lại.
  Lùi về nước nào thì nhãn hiện trên quân của nước đó trên bàn cờ.
- Nước đang xem (hoặc nước của mình ngay trước nó) bị chấm Thiếu chính xác / Sai / Sai nghiêm
  trọng / Bỏ lỡ: một dòng **thế chỗ tên khai cuộc** (không thêm dòng, sổ nước đi không nhảy),
  ghi nước bằng hình quân như sổ nước đi: "?? ♙g4 sai nghiêm trọng · hay hơn: ♘f3". Nước ổn
  thì không nói gì, không có dòng "đang xem…". Muốn đi lại thì dùng nút Đi lại như thường.
- Hết ván thì bảng xem lại thay cho nhãn của Trợ lý.

### 4.7 Âm thanh

Bốn âm ngắn: đi quân, ăn quân, chiếu, kết thúc ván; thêm tiếng tích khi đồng hồ dưới 10 giây. Mặc định bật, có nút tắt. Nguồn âm thanh phải có giấy phép rõ ràng (CC0 hoặc tự thu).

### 4.6g Bàn cờ nổi (chơi kín đáo trên máy tính)

Nút "Bàn cờ nổi" trên thanh màn Chơi (chỉ máy có chuột; cả Với máy lẫn Với người) mở một
cửa sổ 320×392 chỉ có bàn cờ. Chrome/Edge: Document Picture-in-Picture, cửa sổ luôn nổi
trên cùng; trình duyệt khác: popup nhỏ. Bên trong là app ở `?mini=1` (src/app/mini.ts).

- Kín đáo: không logo, chữ 12px màu --text-3, nút trơn không màu nhấn, không âm thanh.
- Esc hoặc nút mắt: che bàn cờ bằng tấm trơn cùng màu nền; bấm vào là mở lại.
- Ván đang dở đi theo cửa sổ (localStorage `mini-van`), đóng cửa sổ là ván về trang chính.
  Trang chính trong lúc đó chỉ hiện thẻ "Bàn cờ đang ở cửa sổ nổi" + nút Đưa về.
- Với người (`?che=online`): sảnh gọn (chọn thời gian ‹ ›, Tìm trận), đang chờ, đang đánh
  (thanh trên: đối thủ + đồng hồ; thanh dưới: đồng hồ mình, mời hòa, đầu hàng có hỏi lại),
  hết ván (tua ‹ ›, Tìm trận mới). Ván nằm trên server: cửa sổ nổi tự mở luồng kết nối
  riêng (server cho một người nhiều luồng), trang chính vẫn giữ luồng của nó, không phải
  chuyển ván qua lại.

### 4.6h Bàn cờ luôn vừa cửa sổ

`src/board/snap.ts` đo chỗ trống theo CẢ chiều cao: cửa sổ trừ phần nằm trên bàn cờ,
thanh người chơi phía dưới và thanh điều hướng dính đáy (điện thoại). Bàn cờ lấy cạnh nhỏ
hơn giữa bề ngang và chiều cao đó (không nhỏ hơn 220px), nghe cả sự kiện đổi cỡ cửa sổ.
Bàn cờ phải nhỏ lại thì cả cột (hai thanh người chơi, và cột dưới ở bố cục một cột) thu
theo bằng `--board-fit` để thẳng mép. CSS ở bố cục một cột chỉ còn giới hạn bề ngang.
**Ngoại lệ: điện thoại cầm dọc** (rộng < 768px, cao > rộng): bàn cờ KHÔNG co theo chiều cao mà luôn
tràn hết bề ngang, liền mép màn hình như chess.com; phần dưới thì cuộn. Co theo chiều cao làm bàn cờ lọt
thỏm giữa hai khoảng trống trên iPhone (Safari ăn bớt chiều cao cho thanh địa chỉ) và kéo cả cột tuỳ chọn
hẹp theo. Đổi lại header 46px, thanh người chơi 44px, nút Chơi mang luôn dòng tóm tắt, để ở cỡ iPhone có
thanh Safari (390x705) vẫn thấy nút Chơi và hàng lối tắt ngay màn đầu. Cột dưới bàn cờ phẳng, không đóng khung.

### 4.6j Thanh điều khiển ván và hộp thoại hết ván (theo mẫu chess.com)

- **Thanh điều khiển ván (điện thoại, chỉ lúc đang đánh):** thay chỗ thanh điều hướng dưới
  đáy (`nav.nav.game-bar`, nên `snap.ts` tự trừ chiều cao của nó). Hàng trên: việc có chữ + icon
  (với máy: Gợi ý · Đi lại · Trợ lý · Đầu hàng; hai người một máy: Lật bàn · Đi lại · Đầu hàng;
  online: Đề nghị hòa · Đầu hàng, đối thủ mời hòa thì Đồng ý hòa · Từ chối). Hàng dưới: bốn
  nút tua nước to (không có ở online). Gợi ý vừa mở / lời mời hòa hiện một dòng ngay trên hàng
  nút. Hết ván thì trả lại thanh điều hướng. Màn thấp hơn 500px (điện thoại xoay ngang): ẩn
  thanh, nút về cột bên. Máy tính bảng, máy tính: không có thanh, nút ở cột bên.
- **Hộp thoại hết ván (mọi chế độ):** nổi trên bàn cờ sau khi nước cuối đi xong (~350ms).
  Kết quả to, lý do · đối thủ, Elo (online), một dòng số (độ chính xác · nước tốt nhất · nước
  hỏng) và một câu chỉ nước đáng xem nhất — đang chấm thì chỉ báo phần trăm. Nút chính
  **Xem lại ván** (nhảy tới nước đáng xem nhất); hai nút phụ Chơi lại · Ván mới (online: Tìm
  trận mới · Đấu lại với AI / Về sảnh). Đóng bằng X, Esc, bấm ra ngoài; kết quả vẫn nằm ở cột
  bên. Không bật lại cho ván đã đóng/đã rời (nhớ qua lần tải lại trang).
- **Hàng chơi nhanh (điện thoại, máy tính bảng; chưa vào ván):** ngay dưới bàn cờ, trong màn đầu, không
  phải cuộn: nút **Chơi** to (online: Tìm trận / Hủy tìm), một dòng tóm tắt đang chọn gì (Máy cấp 3 · cầm
  Trắng · có Trợ lý), rồi bốn lối tắt Tuỳ chọn (cuộn xuống bảng đầy đủ) · Với người/Với máy · Bài tập ·
  Ván đã chơi. Luật: nút việc chính và lối tắt quan trọng luôn nằm trước mọi bảng tuỳ chọn.

## 5. Bàn cờ

| Phần | Quy định |
|---|---|
| Màu ô | 15 chủ đề (`src/app/prefs.ts` BOARD_THEMES, màu ở `tokens.css`). **5 bàn có vân** (18/11/2026): Gỗ thật (phong + óc chó), Hồng mộc (hoàng dương + hồng mộc), Cẩm thạch (trắng + xanh rêu), Đá xám, Sách cờ (giấy ngà, ô tối gạch chéo như sơ đồ in). Vân tự sinh bằng thuật toán (`scripts/build-boards.mjs`, ảnh WebP 3–90KB ở `public/board/`), một tấm cho cả bàn nên vân chạy liền qua các ô; `prefs.ts` chỉ nạp ảnh của chủ đề đang dùng. **10 bàn màu đặc**: Xanh lá (mặc định), Gỗ sáng, Óc chó, Xanh dương, Đá, Ô liu, Cát, Ngọc, Tím, San hô (Ô liu/Ngọc/Tím/San hô chỉnh lại cho bớt gắt). Ô tối đủ sáng cho quân đen, ô sáng đủ tối cho quân trắng. Thêm chủ đề: sửa cả danh sách `BOARDS` ở `server/profile.ts` |
| Quân | 8 bộ do hoạ sĩ vẽ, giấy phép mở, lấy từ kho Lichess, dựng thành sprite `<symbol>` bằng `scripts/build-pieces.mjs` (`public/pieces/sets/`): **Merida** (mặc định, kiểu sách cờ cổ điển), Celtic, Papercut, Fantasy, Spatial, Chessnut, MPChess, Cburnett. Không dùng bộ kiểu hoạt hình. Nguồn và giấy phép: `public/pieces/sets/LICENSES.txt`; chân trang ghi tên tác giả bộ đang dùng. Logo (con Mã) giữ cố định `#brand-n` dù đổi bộ. Hình quân nhỏ trong chữ có quầng mảnh (`--piece-halo`) |
| Tọa độ | Chữ nằm trong góc ô biên: số hàng ở góc trái trên, chữ cột ở góc trái dưới (góc phải dưới bị lưng Mã, chân Tượng che), màu là màu ô đối diện (`--coord-light`/`--coord-dark`; bàn có vân dùng màu đặc gần với vân) |
| Nước vừa đi | Phủ `rgb(232 196 80 / .42)` lên ô đi và ô đến |
| Ô đang chọn | Phủ `rgb(232 196 80 / .55)` |
| Nước hợp lệ | Chấm tròn đường kính 28% ô, `rgb(0 0 0 / .2)`; ô có quân đối phương: vòng tròn viền dày |
| Vua bị chiếu | Gradient tròn đỏ từ tâm ô (gradient duy nhất được phép, vì có chức năng) |
| Mũi tên HLV | Màu "Tốt nhất" `#5FA36A`, độ mờ 0,8 |
| Mũi tên người chơi | Chuột phải kéo để vẽ, màu cam `#E2873A` |
| Huy hiệu xếp loại | Góc trên phải ô đích, 30% kích thước ô |

## 6. Component

Mỗi component có đủ trạng thái (thường, hover, nhấn, focus, vô hiệu, đang tải) ở cả hai giao diện trên trang mẫu.

| Component | Ghi chú chính |
|---|---|
| `Button` | 4 kiểu: chính (nền nhấn), phụ, chữ, nguy hiểm. Cao 34px desktop, 44px điện thoại |
| `toolbar` | Gom nút phụ thành nhóm dính liền, ngăn bằng nét kẻ |
| `sheet` / `rule` / `stats` | Mặt nền chung, tiêu đề nhỏ kèm nét kẻ, số liệu viết thành dòng |
| `figurine` | Nước đi viết bằng hình quân, kèm tên quân cho trình đọc màn hình |
| `PlayerStrip` | Con Vua chỉ bên cầm quân, tên, rating, trạng thái, quân đã ăn xếp chồng + chênh lệch vật chất, đồng hồ hoặc độ chính xác |
| `Clock` | Mono, bên đang đi có nền sáng hơn; dưới 20 giây chuyển đỏ và hiện phần mười giây |
| `MoveList` | Sổ ghi ván: số nước treo ra lề, hai cột Trắng/Đen, ký hiệu hình, huy hiệu xếp loại, cột điểm khi xem lại, dòng đang xem có vạch nhấn |
| `EvalBar` | Dọc (desktop) hoặc ngang (điện thoại), hiển thị `+1.4` / `M3`, chuyển 300ms |
| `EvalGraph` | Biểu đồ vùng theo nước, chấm màu ở nước Sai/Sai nghiêm trọng, bấm để nhảy tới |
| `CoachPanel` | Lời bình như chú thích bên lề sách cờ: vạch dọc bên trái, đầu đề là nước đi + xếp loại, phần giải thích dùng chữ có chân. Chữ hiện dần khi đang sinh. Luôn có dòng nhỏ cho biết nguồn ("Engine chấm nước · máy viết lời bình") |
| `HintButton` | 3 nấc, mỗi lần bấm mở thêm một nấc; hiện số nấc đã dùng |
| `GameResult` | Hộp thoại cuối ván: kết quả, lý do, độ chính xác hai bên, nút "Xem lại ván" là nút chính |
| `InviteCard` | Link mời, nút sao chép, trạng thái "Đang chờ đối thủ…" |
| `ReviewQueueItem` | Thẻ ôn tập: thế cờ thu nhỏ, chủ đề, lần ôn kế tiếp |
| `siteHeader` | Header chung: tên app, điều hướng, tài khoản. Mục đang chọn có vạch nhấn 2px sát đáy header |
| `Nav` | Thanh đáy, chỉ trên điện thoại; mục đang chọn có vạch nhấn 3px |
| `sideGlyph` | Con Vua nhỏ cho biết bên cầm quân |
| `notice` | Dòng trạng thái nằm trong luồng nội dung, không nổi lên trên |
| `Dialog` | Chỉ cho quyết định (đầu hàng, đề nghị hòa, phong cấp) |

## 7. Trợ năng

- Tương phản chữ tối thiểu 4.5:1; huy hiệu xếp loại luôn có ký hiệu, không chỉ dựa vào màu.
- Đi quân bằng bàn phím: Tab vào bàn cờ, phím mũi tên chọn ô, Enter chọn/đặt quân.
- Vùng bấm tối thiểu 44px trên điện thoại.
- `aria-live` cho nước đi mới của đối thủ và lời bình HLV.

## 8. Quy trình làm design (GĐ0)

1. **Token + font + bộ quân + icon** → `src/ui/tokens.css`, `public/fonts/`, `public/pieces/`, `src/ui/icons.ts`.
2. **Trang mẫu `/#/thiet-ke`**: mọi component ở mọi trạng thái, hai giao diện sáng/tối, bàn cờ ba chủ đề.
3. **Bản dựng tĩnh 5 màn hình chính** với dữ liệu thật, chưa có logic: Sảnh, Chơi với máy (đang có gợi ý), Review (đang xem một nước Sai nghiêm trọng), Ôn tập, Ván online (đồng hồ đang chạy). Mỗi màn có bản desktop và điện thoại.
4. **Duyệt**: chụp ảnh từng màn, đối chiếu danh sách cấm ở mục 2, gửi bạn xem. Chỉ sau khi bạn duyệt mới sang giai đoạn logic.
5. Từ đó về sau, màn hình mới nào cũng phải dựng từ component có sẵn; cần component mới thì thêm vào trang mẫu trước.

### Đã làm được bằng máy

`npm run check:design` tự rà và **chặn** những thứ sau, chạy lại được bất cứ lúc nào:

- Emoji trong giao diện, hiệu ứng kính mờ, font Inter, bộ icon tải sẵn, chữ giả.
- Gradient ngoài ô Vua bị chiếu; bo góc từ 10px trở lên; bóng đổ ngoài `--shadow-float`.
- Tương phản chữ dưới 4.5:1 (hoặc 3:1 cho chữ lớn) ở **cả hai** giao diện, trên **cả sáu** màn hình.
- Vùng bấm thấp hơn 44px ở cỡ điện thoại.
- Trang tràn ngang ở cỡ điện thoại.
- `var(--x)` chưa khai báo (trình duyệt bỏ cả dòng, khoảng cách thành 0 mà không báo).
- Mục trên thanh điều hướng ở 768–1024px chỉ có biểu tượng, không có chữ.
- Lỗi console.

Vài token đã phải đổi để qua được phần tương phản: `--text-3`, `--danger`, `--cls-blunder`,
`--cls-inaccuracy`, và mực trên huy hiệu (`--on-badge`) đổi theo giao diện sáng/tối.

Máy **không** kiểm được "trông có giống sản phẩm AI không" — phần đó vẫn phải nhìn bằng mắt.
Những thứ chỉ phát hiện được khi xem ảnh chụp: mọi thứ đều là hộp bo góc giống nhau, số liệu
bị nhét vào ô kiểu bảng điều khiển, lời chào kiểu trợ lý ở trang chủ, và ô vuông tô màu bị
đọc nhầm thành ô tích chọn.
