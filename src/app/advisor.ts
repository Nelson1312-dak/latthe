// Dữ kiện của một nước đã chấm (xếp loại, mô-típ, nước tốt hơn), dựng ở trình
// duyệt vì ở đây mới có kết quả engine. Bảng xem lại dùng nó để viết câu "vì sao"
// bằng lời viết sẵn — không gọi AI cho từng nước.

import { buildFacts, type Facts } from '../../shared/advisor/facts.ts';
import { detectMotifs } from '../../shared/advisor/motifs.ts';
import { material } from '../../shared/fen.ts';
import type { ReviewedMove } from '../analysis/review.ts';

/**
 * Dựng gói dữ kiện cho một nước đã chấm. `reply` là nước đối thủ đáp mạnh nhất ở thế cờ SAU đó.
 *
 * Người đọc thấy cả câu "vì sao", nước đáp lại lẫn nước nên đi, nên ba thứ phải cùng nói một
 * chuyện: quân bị hở mà đối thủ có nước mạnh hơn việc ăn nó, hay nước ăn quân bỏ lỡ mà không
 * phải nước nên đi, thì bỏ.
 */
export function factsForMove(m: ReviewedMove, reply?: { uci: string }): Facts {
  const sign = m.side === 'w' ? 1 : -1;
  const motifs = detectMotifs({
    fenBefore: m.fenBefore,
    fenAfter: m.fenAfter,
    san: m.san,
    side: m.side,
    replyUci: reply?.uci,
    hadMate: m.scoreBefore.mate !== undefined && sign * m.scoreBefore.mate > 0,
    allowsMate: m.scoreAfter.mate !== undefined && sign * m.scoreAfter.mate < 0,
    materialBefore: sign * material(m.fenBefore).diff,
    materialAfter: sign * material(m.fenAfter).diff,
  }).filter(
    (t) =>
      (t.kind !== 'hanging' || !reply || t.square === reply.uci.slice(2, 4)) &&
      (t.kind !== 'missedCapture' || t.san === m.best[0]?.san),
  );
  return buildFacts({
    side: m.side,
    ply: m.ply,
    san: m.san,
    cls: m.cls,
    best: m.best,
    pv: [],
    motifs,
    material: { truoc: sign * material(m.fenBefore).diff, sau: sign * material(m.fenAfter).diff },
  });
}
