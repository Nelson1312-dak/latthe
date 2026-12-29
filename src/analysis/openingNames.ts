// Tên khai cuộc tiếng Việt, dịch lúc hiện ra.
//
// Kho khai cuộc (public/data/openings.json) và ván đã lưu trên server vẫn giữ tên tiếng Anh,
// là tên tra được ở mọi sách và trang cờ. Tên họ khai cuộc dùng đúng cách gọi của các trang
// /khai-cuoc/ (scripts/build-guides.ts); họ nào không có trong bảng thì dịch theo từ cuối
// ("Owen Defense" → "Phòng thủ Owen").

const HỌ: Record<string, string> = {
  'Italian Game': 'Khai cuộc Ý',
  'Ruy Lopez': 'Khai cuộc Tây Ban Nha',
  'Scotch Game': 'Khai cuộc Scotland',
  'Two Knights Defense': 'Phòng thủ Hai Mã',
  'Four Knights Game': 'Khai cuộc Bốn Mã',
  'Three Knights Opening': 'Khai cuộc Ba Mã',
  "Petrov's Defense": 'Phòng thủ Petrov',
  "King's Gambit": 'Gambit Vua',
  "Queen's Gambit": 'Gambit Hậu',
  'Vienna Game': 'Khai cuộc Vienna',
  'Sicilian Defense': 'Phòng thủ Sicilia',
  'French Defense': 'Phòng thủ Pháp',
  'Scandinavian Defense': 'Phòng thủ Scandinavia',
  "King's Indian Defense": 'Phòng thủ Ấn Độ của Vua',
  "King's Indian Attack": 'Tấn công Ấn Độ của Vua',
  "Queen's Indian Defense": 'Phòng thủ Ấn Độ của Hậu',
  'Nimzo-Indian Defense': 'Phòng thủ Nimzo-Ấn Độ',
  'Bogo-Indian Defense': 'Phòng thủ Bogo-Ấn Độ',
  'Old Indian Defense': 'Phòng thủ Ấn Độ cổ',
  'Indian Defense': 'Phòng thủ Ấn Độ',
  'Dutch Defense': 'Phòng thủ Hà Lan',
  'English Opening': 'Khai cuộc Anh',
  'English Defense': 'Phòng thủ Anh',
  "Queen's Pawn Game": 'Khai cuộc Tốt Hậu',
  "King's Pawn Game": 'Khai cuộc Tốt Vua',
  "King's Pawn Opening": 'Khai cuộc Tốt Vua',
  "King's Knight Opening": 'Khai cuộc Mã Vua',
  "Bishop's Opening": 'Khai cuộc Tượng',
  'Center Game': 'Khai cuộc Trung tâm',
  'Modern Defense': 'Phòng thủ Hiện đại',
  'Hungarian Opening': 'Khai cuộc Hungary',
  'Polish Opening': 'Khai cuộc Ba Lan',
  'Polish Defense': 'Phòng thủ Ba Lan',
  'Portuguese Opening': 'Khai cuộc Bồ Đào Nha',
  'Danish Gambit': 'Gambit Đan Mạch',
  'Latvian Gambit': 'Gambit Latvia',
  'Elephant Gambit': 'Gambit Voi',
  'Lion Defense': 'Phòng thủ Sư tử',
  'Rat Defense': 'Phòng thủ Chuột',
  'Bird Opening': 'Khai cuộc Bird',
};

/** Từ cuối của tên → chữ đứng đầu trong tiếng Việt. Từ dài đứng trước để khớp trước. */
const LOẠI: [string, string][] = [
  ['Countergambit', 'Phản Gambit'],
  ['Counterattack', 'Phản công'],
  ['Variation', 'biến'],
  ['Formation', 'đội hình'],
  ['Defense', 'Phòng thủ'],
  ['Opening', 'Khai cuộc'],
  ['Gambit', 'Gambit'],
  ['Attack', 'Tấn công'],
  ['System', 'Hệ thống'],
  ['Game', 'Khai cuộc'],
  ['Trap', 'Bẫy'],
  ['Line', 'nhánh'],
];

/** Phần tên không phải tên riêng. */
const TỪ: Record<string, string> = {
  Main: 'chính',
  Closed: 'Đóng',
  Open: 'Mở',
  Exchange: 'Đổi quân',
  Advance: 'Đẩy Tốt',
  Classical: 'Cổ điển',
  Modern: 'Hiện đại',
  Old: 'Cổ',
  Normal: 'Thông thường',
  Traditional: 'Truyền thống',
  Symmetrical: 'Đối xứng',
  Dragon: 'Rồng',
  Declined: 'Từ chối',
  Accepted: 'Nhận Tốt',
  'Two Knights': 'Hai Mã',
  'Four Knights': 'Bốn Mã',
  'Three Knights': 'Ba Mã',
  "King's Knight": 'Mã Vua',
  "Queen's Knight": 'Mã Hậu',
  "King's Pawn": 'Tốt Vua',
  "Queen's Pawn": 'Tốt Hậu',
  "King's English": 'Anh cánh Vua',
  "King's Indian": 'Ấn Độ của Vua',
  "Bishop's": 'Tượng',
  Bishop: 'Tượng',
  Wing: 'Cánh',
  'Four Pawns': 'Bốn Tốt',
  'Two Pawns': 'Hai Tốt',
  Central: 'Trung tâm',
  Quiet: 'Chậm',
  Retreat: 'Lùi quân',
  Orthodox: 'Chính thống',
  'Poisoned Pawn': 'Tốt độc',
  'Accelerated Dragon': 'Rồng tăng tốc',
  'Hyperaccelerated Dragon': 'Rồng siêu tốc',
  'Delayed Exchange': 'Đổi quân muộn',
  Spanish: 'Tây Ban Nha',
  Scotch: 'Scotland',
  Italian: 'Ý',
  French: 'Pháp',
  Sicilian: 'Sicilia',
  Scandinavian: 'Scandinavia',
  Dutch: 'Hà Lan',
  Russian: 'Nga',
  Czech: 'Séc',
  Swedish: 'Thụy Điển',
  Austrian: 'Áo',
  Polish: 'Ba Lan',
  Portuguese: 'Bồ Đào Nha',
  Norwegian: 'Na Uy',
  Yugoslav: 'Nam Tư',
  English: 'Anh',
};

function dịch(tên: string): string {
  const riêng = HỌ[tên];
  if (riêng) return riêng;
  if (tên.endsWith(' Accepted')) return `${dịch(tên.slice(0, -9))} tiếp nhận`;
  if (tên.endsWith(' Declined')) return `${dịch(tên.slice(0, -9))} từ chối`;
  for (const [anh, việt] of LOẠI) {
    if (!tên.endsWith(` ${anh}`)) continue;
    const gốc = tên.slice(0, -anh.length - 1);
    return `${việt} ${TỪ[gốc] ?? gốc}`;
  }
  return TỪ[tên] ?? tên;
}

/**
 * "Sicilian Defense: Najdorf Variation, English Attack" → "Phòng thủ Sicilia: biến Najdorf".
 * Chỉ giữ họ và một nhánh: tên đủ dài ba tầng không vừa một dòng và người học không cần.
 */
export function openingNameVi(en: string): string {
  const [họ, nhánh = ''] = en.split(': ');
  const đầu = dịch(họ.split(', ')[0]);
  const sau = nhánh.split(', ')[0];
  if (!sau) return đầu;
  // "Open", "Closed" đứng một mình thì thành "biến Mở", "biến Đóng"
  return `${đầu}: ${TỪ[sau] ? `biến ${TỪ[sau]}` : dịch(sau)}`;
}
