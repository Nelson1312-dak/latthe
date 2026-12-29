// Trang trung gian của Lớp học cờ (/vao-lop, /lop-mau): chỉ để Zalo, Facebook hiện đúng lời
// giới thiệu khi dán link, vì phần sau dấu # của app không gửi tới máy chủ. Người mở thật
// thì chuyển thẳng vào app, giữ nguyên ?ma=... Để file riêng vì CSP chặn script trong trang.
(function () {
  var to = document.currentScript && document.currentScript.getAttribute('data-to');
  if (!/^\/#\/[a-z-]+(\?[a-z=]+)?$/.test(to || '')) return;
  var q = location.search.slice(1);
  location.replace(to + (q ? (to.indexOf('?') < 0 ? '?' : '&') + q : ''));
})();
