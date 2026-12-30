# Vận hành latbai.vn

Trang web (file tĩnh) nằm trên Vercel, luôn sống. Phần `/api` (đăng nhập, lưu
ván, ôn tập, đấu online, bot AI) chạy trên **máy chủ ở nhà** (máy riêng, bật thường trực), đi ra internet qua
tunnel ngrok. Máy tắt / ngủ / mất mạng là phần `/api` chết; trang vẫn mở và
vẫn chơi với máy được.

## Tự khởi động (đã cài 18/11/2026)

| Task (Task Scheduler) | Khi nào | Làm gì |
|---|---|---|
| `LatCo-Server` | Đăng nhập Windows + kiểm mỗi 15 phút | Chạy `scripts/public.mjs --tunnel=ngrok` |
| `LatCo-Backup` | 2 giờ sáng mỗi ngày (máy tắt thì chạy khi bật lại) | Sao lưu database vào `data/backup/`, chép thêm sang `C:\Users\ADMIN\LatCo-sao-luu` (ổ cứng khác), mỗi nơi giữ 14 bản |

`scripts/public.mjs` là "người canh":

- server hoặc ngrok chết thì tự dựng lại (chờ 2, 4, 8… tối đa 60 giây);
- mỗi phút kiểm sức khoẻ trong máy, 15 phút một lần kiểm qua tunnel (đúng đường người
  dùng đi; hỏng thì kiểm lại mỗi phút); hỏng 3 lần liền thì khởi động lại phần hỏng;
- ngrok miễn phí cho 20.000 lượt gọi và 1 GB mỗi tháng, quá là chặn cả `/api` tới đầu
  tháng sau (log ghi `ERR_NGROK_727` / `725`). Xem số đã dùng: https://dashboard.ngrok.com,
  mục Usage. Đông hơn vài lớp thì cần gói trả phí;
- đã có một bản đang chạy thì bản mới tự thoát — nên lần kiểm 15 phút không
  bao giờ bật trùng.

Đã thử: giết server → 2 giây sau tự lên; giết ngrok → tự lên; latbai.vn không
gián đoạn quá vài giây.

Nhật ký: `data/logs/public.log` (quá 5MB thì đổi thành `.1`, giữ một bản cũ).

```powershell
Get-ScheduledTask -TaskName LatCo-*            # xem
Start-ScheduledTask -TaskName LatCo-Server     # bật ngay
powershell -ExecutionPolicy Bypass -File scripts\setup-autostart.ps1 -Remove   # gỡ
```

## Sau khi sửa code server

Server không tự nạp code mới. Khởi động lại: tắt tiến trình `public.mjs` (Task
Manager, hoặc `Stop-ScheduledTask LatCo-Server`) rồi `Start-ScheduledTask
LatCo-Server`. Sửa phần web thì chỉ cần `npm run deploy`.

## Đưa bản web lên

Chỉ `npm run deploy` mới đưa bản mới lên latbai.vn. Push GitHub không deploy gì
(`git.deploymentEnabled: false` trong `vercel.json`): trước đây mỗi lần push, Vercel tự
deploy thêm một bản với cấu hình thiếu, đè lên bản đúng — link chia sẻ ván trả 404 và mất
header bảo mật (phát hiện 28/12/2026).

- `vercel.json` do `scripts/deploy.mjs` sinh ra và **được commit nguyên vẹn**; đừng
  `git checkout` nó về bản cũ. Chỉ ghi lại cấu hình: `node scripts/deploy.mjs --config`.
- Deploy xong, `scripts/check-live.mjs` tự mở trang thật: đúng bản vừa build, đủ header, mọi
  đường dẫn mở được. Chạy tay lúc nào cũng được: `npm run check:live`.

## Những điều tự động hoá KHÔNG lo được

- **Máy ngủ.** Đặt Windows: Settings → System → Power → *Sleep: Never* khi cắm sạc.
- **Máy khởi động lại mà không ai đăng nhập.** Task chạy theo phiên đăng nhập,
  nên cần đăng nhập Windows (hoặc bật tự đăng nhập).
- **Mất cả máy** (trộm, cháy, nguồn làm hỏng cả hai ổ). Bản sao lưu nằm trên hai ổ cứng nhưng
  cùng một máy. Đăng nhập OneDrive **cá nhân** trên máy này là `scripts/backup.mjs` tự chép
  thêm lên đó từ đêm kế tiếp (thư mục `LatCo-sao-luu`); tài khoản OneDrive cơ quan thì không chép.
- **Báo khi sập.** Cần một dịch vụ bên ngoài (xem dưới).

## Khôi phục từ bản sao lưu

Bản sao lưu có mọi thứ của người dùng (tài khoản, ván, thẻ, lớp học), không có kho bài tập.

1. Tắt tác vụ `LatCo-Server` trong Task Scheduler (End).
2. Cất `data/chess.db`, `chess.db-wal`, `chess.db-shm` cũ sang chỗ khác, đừng xoá.
3. Chép bản sao lưu mới nhất thành `data/chess.db`.
4. `npm run puzzles` để nạp lại kho bài tập.
5. Chạy lại tác vụ `LatCo-Server`.

## Báo động khi `/api` chết (UptimeRobot, miễn phí)

1. Tạo tài khoản ở https://uptimerobot.com.
2. *Add New Monitor* → loại **Keyword**.
3. URL: `https://latbai.vn/api/health` · Keyword: `"ok":true` · kiểm mỗi 15 phút
   (mỗi lần kiểm tốn một lượt gọi của ngrok).
4. Alert contact: email (hoặc app UptimeRobot trên điện thoại).

## Thống kê (#/thong-ke)

**Chỉ** tài khoản đăng nhập Google bằng Gmail có trong `ADMIN_EMAILS` (`.env.chess`) xem
được — hiện là một địa chỉ của chủ trang. Không còn cách nào khác: không theo mã tài
khoản (đã bỏ `ADMIN_USER_IDS`), không qua đăng nhập thử, Google phải xác minh email.
Lúc đăng nhập, server chỉ lưu bản băm của Gmail chủ trang (cột `admin_key`, các tài
khoản khác để trống) và so với danh sách ở MỖI request; email gốc không lưu. Đổi chủ
trang: sửa `ADMIN_EMAILS` rồi khởi động lại server — người bị bỏ mất quyền ngay, người
mới đăng nhập lại là có.
Tài khoản đó thấy mục **Thống kê** ngay trên thanh điều hướng (máy tính: cột trái;
điện thoại: thanh dưới). Cài latbai.vn lên điện thoại như app là mở một chạm.

- **Trực tiếp** (đầu trang, tự cập nhật mỗi 15 giây khi đang mở trang): số người đang
  mở trang và đang ở mục nào, ván online đang đánh (bao nhiêu với AI), người đang chờ
  ghép. "Đang mở trang" là mã ngẫu nhiên mỗi tab gửi ~45 giây/lần, server chỉ giữ trong
  bộ nhớ 2 phút (`server/presence.ts`) — khởi động lại server là về 0, vài chục giây
  sau đủ lại. Tính cả chính bạn nếu đang mở latbai.vn.
- **Theo ngày** (tự cập nhật mỗi phút): lượt vào, bắt đầu/xong ván, tìm trận, ghép
  người/AI, đăng ký, chia sẻ, mở link, bài tập.
- **Lớp học cờ** (hôm nay / 7 / 30 ngày): mở lớp mẫu, tạo lớp, giao bài, học sinh vào lớp,
  bài học sinh đã làm. Dòng cuối là số thầy cô đã giao bài từ hai ngày trở lên, mốc quyết
  định ở `docs/HOI-THAY-CO.md` mục 5. Lớp của tài khoản thử không tính.
- **Tính năng mới · 7 ngày**: Trợ lý dừng máy / mở hướng dẫn, mở Huấn luyện viên, xem
  trang bài học /hoc/ (trang tĩnh, tự gửi một lượt), bàn cờ nổi, cài app.
- **Người chơi hay sai gì**: AI đọc tóm tắt lỗi gộp của mọi người (xem Huấn luyện viên).

Lượt từ chính máy chủ (lúc phát triển, lúc chạy `check:design` qua Vite) không được tính.

## Ván chia sẻ (latbai.vn/van/<id>)

Lưu trong bảng `shares` (không gắn tài khoản). Ảnh xem trước khi dán link lên
Facebook/Zalo là ảnh chung `public/og.png`, không phải ảnh riêng từng ván: bot đọc
link của mạng xã hội đi qua ngrok miễn phí sẽ gặp trang cảnh báo. Người chơi có
nút tải ảnh tóm tắt riêng của ván để đăng kèm.

## Trang bài học (latbai.vn/hoc/)

Sinh từ `src/training/lessons.ts` + kho bài tập `data/chess.db` (chỉ có trên máy
này, nên file sinh ra được đưa vào git):

```
npm run lessons
```

Chạy lại khi thêm/sửa bài học, rồi deploy. Thế cờ ví dụ đã chọn nằm trong
`scripts/seo/lesson-examples.json`; chỉ bài học mới hoặc đổi chủ đề mới phải hỏi kho (vài phút).
Nút "Luyện bài này ngay" mở `/#/hoc?bai=<id>` — app vào thẳng bài đó.

## Trang đọc cho Google (luật cờ, khai cuộc, bài tập, ảnh chia sẻ, sitemap)

Các trang tĩnh trong `public/` cho người tìm "luật cờ vua", "khai cuộc Ý", "bài tập cờ vua"…:

- `scripts/build-guides.ts` sinh `public/luat-co-vua/` và `public/khai-cuoc/` (20 khai cuộc,
  nội dung viết tay trong script, mã ECO lấy từ `public/data/openings.json`).
- `scripts/build-topics.ts` sinh trang đích `choi-co-vua-voi-may/`, `choi-co-vua-online/`,
  `meo-choi-co-vua/`, bẫy khai cuộc `bay-khai-cuoc/…` và tàn cuộc `tan-cuoc/…`. Mọi nước đi
  được chess.js đi lại khi sinh trang; chép sai một nước là script dừng.
- `scripts/build-puzzles.ts` (`npm run puzzle-pages`) sinh `public/bai-tap-co-vua/`: 17 chủ đề,
  mỗi trang 9 bài (dễ, vừa, khó) lấy từ kho `data/chess.db` (chỉ đọc). Bài đã chọn lưu ở
  `scripts/seo/puzzle-examples.json`; chủ đề mới thì quét kho một lượt (vài giây). Nút
  "Giải trên bàn cờ" mở `/#/on-tap?bai-tap=<mã>` (API `/api/puzzles/one`).
- `scripts/build-og.ts` (`npm run og`) vẽ ảnh chia sẻ 1200×630 cho mỗi trang có bàn cờ vào
  `public/og/` (tiêu đề + bàn cờ đầu tiên của trang, dùng Playwright). Chỉ vẽ lại ảnh có nội
  dung đổi (mã băm trong `scripts/seo/og-hash.json`); ảnh của trang đã xoá tự xoá theo.
- `scripts/build-sitemap.mjs` quét mọi `public/**/index.html` thành `public/sitemap.xml`,
  ngày sửa theo lần commit cuối của từng trang.
- Khung trang dùng chung (meta, Open Graph, dữ liệu có cấu trúc schema.org, chân trang)
  ở `scripts/seo/page.ts`.

```
npm run seo            # luật, khai cuộc, trang đích, bẫy, tàn cuộc + ảnh + sitemap
npm run puzzle-pages   # trang bài tập (cần data/chess.db) + ảnh + sitemap
npm run lessons        # trang bài học (cần data/chess.db) + ảnh + sitemap
```

- `scripts/indexnow.mjs` (`npm run deploy` tự gọi sau khi deploy xong): báo Bing (IndexNow) các
  trang trong sitemap có ngày sửa mới hơn lần gửi trước. Khoá là file `public/<32 ký tự hex>.txt`;
  đổi khoá thì xoá file cũ, tạo file mới cùng nội dung là khoá. `npm run indexnow -- --all` gửi lại hết.
- Việc quảng bá cần tài khoản của chủ trang (Search Console, Bing, đăng nhóm) và bài đăng soạn sẵn:
  [QUANG-BA.md](QUANG-BA.md).

Thêm thư mục trang tĩnh mới thì nhớ thêm đường dẫn vào `scripts/deploy.mjs` (`TRANG_TĨNH`,
và `CÓ_TRANG_CON` nếu có trang con), link tới nó từ chân trang app (`siteFooter` trong
`src/main.ts`) và từ "Đọc thêm" (`KHÁC` trong `scripts/seo/page.ts`). Lượt xem trang được đếm
ẩn danh theo nhóm (`lesson_page`, `puzzle_page`, `guide_page`), xem ở màn Thống kê.

## Bảo mật và quyền riêng tư

- **Header bảo mật** cho mọi đường dẫn trên latbai.vn nằm ở `scripts/security-headers.mjs`
  (deploy ghi vào `vercel.json`): CSP chỉ cho chạy script của chính trang, thư viện đăng nhập
  Google và WebAssembly của engine; chặn nhúng trang vào iframe; không gửi đường dẫn đầy đủ
  khi bấm link ra ngoài. Vì CSP, **không viết script thẳng trong HTML hay `onclick="…"`**:
  trang đọc đếm lượt bằng `/ping.js`, bấm chọn ô link dùng `data-select-all`.
- `npm run check:csp` (cần `vite preview` và server thử, xem đầu file `scripts/check-csp.mjs`)
  mở các màn chính với đúng CSP đó, kể cả một ván với máy, và thử chèn một thẻ có `onerror`
  để chắc CSP chặn được. `npm run deploy` tự chạy bước này; CSP lỗi thì không deploy.
- **Tên người chơi** (tên Google, tên tự đặt, tên trong ván chia sẻ, tên đối thủ) đi qua
  `cleanName` (`server/db.ts`): bỏ `< > " & \``. Giao diện vẫn thoát ký tự khi chèn tên vào
  HTML (`esc` trong `src/ui/components`). Dữ liệu cũ đã làm sạch bằng migration 015.
- Ollama, server (8787) và trang kiểm tra ngrok (4040) chỉ nghe trên 127.0.0.1; ngrok chỉ
  trỏ tới 8787. Giới hạn theo địa chỉ (đếm lượt, chia sẻ, mã mời) có thể bị lách khi gọi thẳng
  tunnel, nên tạo link chia sẻ có thêm trần chung 300 link mỗi giờ.
- Đổi cách dùng dữ liệu người dùng thì sửa luôn `public/chinh-sach-rieng-tu/index.html`.

## Cài như app (PWA)

`public/manifest.webmanifest`, icon trong `public/icons/` (sinh bằng
`node scripts/make-icons.mjs`), service worker `public/sw.js` (chỉ đăng ký ở bản build).

- Trang luôn lấy mạng trước; mạng chậm quá 4 giây hoặc mất mạng mới dùng bản đã lưu.
  Deploy xong thì lần mở tiếp theo người chơi có bản mới, không cần làm gì.
- `/api/*` không bao giờ qua service worker (đăng nhập Google, ván online...).
- Đổi cách lưu trong `sw.js` thì tăng `PHIÊN_BẢN` để xoá bộ nhớ cũ trên máy người chơi.
- Nút "Cài Lật Cờ lên máy" nằm trong Cài đặt, chỉ hiện khi trình duyệt cho cài
  (Chrome/Edge/Android). iPhone chỉ có dòng hướng dẫn Chia sẻ → Thêm vào MH chính.

## Người chấm ván nền (Huấn luyện viên)

`server/analyst.ts` chạy cùng server: cứ 4 giây xem có ván đã lưu nào chưa chấm thì chấm
MỘT ván (Stockfish, tiến trình riêng, ~20–40 giây/ván), rồi ghi bảng `game_insights`.
Lần đầu bật nó chấm dồn các ván cũ (mới nhất trước) — một lõi CPU bận vài chục phút,
xong thì gần như nghỉ. Ván lỗi không chấm được thì bỏ qua tới lần khởi động sau
(log: `[chấm ván] ván N lỗi`).

Số ván còn chờ: trang Thống kê (dòng "Máy chủ còn … ván chưa chấm"), hoặc
`SELECT count(*) FROM games g LEFT JOIN reviews r ON r.game_id = g.id WHERE r.game_id IS NULL`.

## Không thuê VPS

Máy ở nhà là máy chủ riêng, bật thường trực cho việc này (quyết định 18/11/2026).
Việc làm cho ổn định đi vào chính máy này: người canh, Task Scheduler, sao lưu,
báo động — không chuyển đi đâu.
