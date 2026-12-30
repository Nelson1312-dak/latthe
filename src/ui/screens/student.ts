// Lớp học cờ, phía học sinh: #/vao-lop. Chưa vào lớp thì gõ mã và biệt danh; vào rồi thì
// thấy bài được giao. Không có tài khoản (xem server/classes.ts).

import { inClass, joinClass, leaveClass, setInClass, studentHome, type StudentHome } from '../../app/classes.ts';
import { forgetUnsent, sendUnsent, unsent } from '../../app/unsent.ts';
import { routeQuery } from '../../app/route.ts';
import { themeName } from '../../app/training.ts';
import { inAppBrowser } from '../../app/in-app.ts';
import { byDue } from '../../../shared/classes.ts';
import { button, dialog, esc, notice, rule } from '../components/index.ts';

let me: StudentHome | null = null;
let phase: 'idle' | 'loading' | 'ready' = 'idle';
let error: string | null = null;
let draft = { code: '', name: '' };
let asking = false;

/** Rời màn rồi quay lại thì hỏi lại server: vừa làm bài xong, thầy cô vừa giao thêm. */
export function leaveStudentScreen(): void {
  phase = 'idle';
  asking = false;
}

export function mountStudent(rerender: () => void): void {
  if (phase !== 'idle') return;
  phase = 'loading';
  void load(rerender);
}

async function load(rerender: () => void): Promise<void> {
  await sendUnsent().catch(() => {}); // bài làm lúc mất mạng: gửi trước rồi mới hỏi điểm
  try {
    me = await studentHome();
    setInClass(Boolean(me));
    error = null;
  } catch (e) {
    me = null;
    error = (e as Error).message;
  }
  phase = 'ready';
  rerender();
}

const due = (iso: string) => {
  const [, m, d] = iso.split('-');
  const nay = new Date().toLocaleDateString('sv'); // yyyy-mm-dd theo giờ máy
  return `${iso < nay ? 'trễ hạn' : 'hạn'} ${Number(d)}/${Number(m)}`;
};

export function student(): string {
  if (phase !== 'ready') return `<div class="screen screen-narrow class-page"><div class="screen-head"><h1>Lớp của em</h1></div>${notice('Đang mở lớp…')}</div>`;
  const kẹt = unsent().length;
  const giữ = kẹt ? `<p class="muted">Còn ${kẹt} bài em đã làm chưa gửi được cho thầy cô. Máy đang giữ, có mạng sẽ gửi.</p>` : '';
  // Đang ở trong lớp mà không gọi được máy chủ: đừng bày ô nhập mã như thể em bị ra khỏi lớp
  if (!me && error && inClass())
    return `<div class="screen screen-narrow class-page"><div class="screen-head"><h1>Lớp của em</h1></div>${notice(error, 'danger')}${giữ}
      <div class="class-actions"><button class="btn btn-primary" data-student-retry><span>Thử lại</span></button></div></div>`;
  if (!me) return joinPage();

  const chưa = byDue(me.tasks.filter((t) => t.done < t.count));
  const xong = me.tasks.filter((t) => t.done >= t.count);
  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>${esc(me.className)}</h1><span class="head-meta">${esc(me.name)}</span></div>
    ${error ? notice(error, 'danger') : ''}
    ${giữ}
    ${
      chưa.length
        ? `<div class="class-rows">${chưa
            .map(
              (t, i) =>
                `<div class="class-row"><b>${themeName(t.theme)}</b><span>${t.done ? `đã làm ${t.done}/${t.count}` : `${t.count} bài`}${t.dueOn ? ` · ${due(t.dueOn)}` : ''}</span>` +
                `<a class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'}" href="#/on-tap?lop=${t.id}"><span>${t.done ? 'Làm tiếp' : 'Làm bài'}</span></a></div>`,
            )
            .join('')}</div>`
        : `<p class="prose">${me.tasks.length ? 'Em đã làm hết bài được giao.' : 'Thầy cô chưa giao bài nào.'}</p>`
    }
    ${
      xong.length
        ? `${rule('Đã làm xong')}<div class="class-rows">${xong
            .map((t) => `<div class="class-row"><b>${themeName(t.theme)}</b><span>đúng ${t.correct}/${t.count}</span></div>`)
            .join('')}</div>`
        : ''
    }
    ${inAppBrowser() ? `<p class="muted">Lần sau em bấm lại link này trong ${inAppBrowser()}. Mở ở chỗ khác thì em phải xin thầy cô mã mới.</p>` : ''}
    <p class="class-danger"><button class="link-btn" data-student-leave>Ra khỏi lớp trên máy này</button></p>
    ${
      asking
        ? dialog(
            'Ra khỏi lớp?',
            '<p>Muốn vào lại, em phải xin thầy cô mã mới.</p>',
            `<button class="btn btn-secondary" data-student-stay><span>Ở lại</span></button><button class="btn btn-danger" data-student-leave-ok><span>Ra khỏi lớp</span></button>`,
          )
        : ''
    }
  </div>`;
}

function joinPage(): string {
  const code = draft.code || (routeQuery().get('ma') ?? '');
  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>Vào lớp</h1></div>
    <form class="class-form class-join" data-class-form="join">
      <label>Mã lớp<input class="field class-code-input" name="code" value="${esc(code)}" maxlength="12" required autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <label>Biệt danh<input class="field" name="name" value="${esc(draft.name)}" maxlength="20" autocomplete="off"><small>Tên thầy cô nhận ra em, đừng ghi đủ họ tên.</small></label>
      ${button({ label: 'Vào lớp', kind: 'primary' })}
    </form>
    ${error ? notice(error, 'danger') : ''}
    <p class="muted">Thầy cô cấp mã vào lại? Gõ vào ô mã lớp, để trống biệt danh.</p>
    <p class="muted">Thầy cô muốn tạo lớp? <a class="class-link" href="#/lop">Mở trang cho thầy cô</a></p>
  </div>`;
}

export function handleStudentClick(el: HTMLElement, rerender: () => void): boolean {
  if (el.closest('[data-student-retry]')) {
    phase = 'loading';
    rerender();
    void load(rerender);
    return true;
  }
  if (el.closest('[data-student-leave]') || el.closest('[data-student-stay]')) {
    asking = Boolean(el.closest('[data-student-leave]'));
    rerender();
    return true;
  }
  if (!el.closest('[data-student-leave-ok]')) return false;
  asking = false;
  void leaveClass()
    .then(() => {
      setInClass(false);
      forgetUnsent();
      me = null;
    })
    .catch((e: Error) => (error = e.message))
    .then(rerender);
  return true;
}

export function handleStudentSubmit(form: HTMLFormElement, rerender: () => void): boolean {
  if (form.dataset.classForm !== 'join') return false;
  const f = new FormData(form);
  draft = { code: String(f.get('code') ?? ''), name: String(f.get('name') ?? '') };
  void joinClass(draft.code, draft.name)
    .then(() => {
      draft = { code: '', name: '' };
      forgetUnsent();
      return load(rerender);
    })
    .catch((e: Error) => {
      error = e.message;
      rerender();
    });
  return true;
}

/** Lối vào ở màn Học. */
export const classEntry = (): string =>
  `${rule('Lớp học cờ')}<div class="class-rows">` +
  (inClass()
    ? `<a class="class-row" href="#/vao-lop"><b>Lớp của em</b><span>bài thầy cô giao</span></a>`
    : `<a class="class-row" href="#/vao-lop"><b>Vào lớp bằng mã</b><span>học sinh</span></a><a class="class-row" href="#/lop"><b>Tạo lớp, giao bài</b><span>thầy cô</span></a>`) +
  '</div>';
