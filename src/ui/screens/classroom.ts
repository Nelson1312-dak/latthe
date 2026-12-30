// Lớp học cờ, phía thầy cô: #/lop (các lớp), #/lop?id=3 (một lớp), #/lop?id=3&hs=7 (một em),
// #/lop?id=mau (lớp mẫu, xem không cần đăng nhập).

import { pingOnce } from '../../app/ping.ts';
import { copyText } from '../../app/copy.ts';
import { auth } from '../../app/session.ts';
import {
  getClass,
  giveTask,
  myClasses,
  newClass,
  rejoinCode,
  removeClass,
  removeStudent,
  removeTask,
  type ClassRow,
} from '../../app/classes.ts';
import { routeQuery } from '../../app/route.ts';
import { themeName } from '../../app/training.ts';
import {
  byTheme,
  CLASS_COUNTS,
  CLASS_LEVELS,
  CLASS_THEMES,
  hardest,
  isWeak,
  parentReport,
  tally,
  type ClassDetail,
  type Tally,
} from '../../../shared/classes.ts';
import { sampleClass } from '../../training/sample-class.ts';
import { button, dialog, esc, notice, rule, sheet } from '../components/index.ts';

let classes: ClassRow[] | null = null;
let detail: ClassDetail | null = null;
/** Dữ liệu đang có là của ai, lớp nào: đổi thì tải lại. */
let loadedFor = '';
let error: string | null = null;
let copied: string | null = null;
/** Mã vào lại vừa cấp, chỉ hiện một lần. */
let rejoin: { student: number; code: string } | null = null;
let confirming: { what: 'class' } | { what: 'student'; id: number } | { what: 'task'; id: number } | null = null;
/** Lựa chọn giao bài lần trước, để vẽ lại màn không mất. */
let draft = { theme: CLASS_THEMES[0] as string, level: 'de', count: 5, dueOn: '' };
let draftName = '';
let busy = false;
/** Câu báo vừa giao bài xong. */
let given = '';
/** Lớp đã chạy thì biểu mẫu giao bài gập lại, để kết quả lên trên. */
let formOpen = false;
let allTasks = false;

const SAMPLE = 'mau';
const isSample = () => routeQuery().get('id') === SAMPLE;
const key = () => `${auth.user?.id ?? 0}:${routeQuery().get('id') ?? ''}`;

/** Rời màn rồi quay lại thì tải lại: học sinh có thể vừa làm thêm bài. */
export function leaveClassroom(): void {
  loadedFor = '';
}

export function mountClassroom(rerender: () => void): void {
  if (loadedFor === key()) return;
  loadedFor = key();
  classes = null;
  detail = null;
  error = null;
  rejoin = null;
  confirming = null;
  given = '';
  formOpen = false;
  allTasks = false;
  if (isSample()) {
    detail = sampleClass();
    pingOnce('class_sample');
    rerender();
  } else if (auth.user) void reload(rerender);
}

async function reload(rerender: () => void): Promise<void> {
  const k = key();
  const id = Number(routeQuery().get('id'));
  try {
    if (id) {
      const d = await getClass(id);
      if (k === key()) detail = d;
    } else {
      const c = await myClasses();
      if (k === key()) classes = c;
    }
  } catch (e) {
    if (k === key()) error = (e as Error).message;
  }
  if (k === key()) rerender();
}

/** Chạy một việc trên server rồi tải lại; lỗi thì hiện câu báo. */
async function run(rerender: () => void, work: () => Promise<unknown>, then?: () => void): Promise<void> {
  if (busy) return;
  busy = true;
  error = null;
  given = '';
  rerender(); // khoá nút: bấm hai lần không giao hai lượt
  try {
    await work();
    confirming = null;
    then?.();
    if (location.hash.startsWith('#/lop')) await reload(rerender);
  } catch (e) {
    error = (e as Error).message;
  } finally {
    busy = false;
  }
  rerender();
}

/* ---------------- Vẽ ---------------- */

const day = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}`;
};
const ratio = (t: Tally) => `${t.correct}/${t.done}`;
const joinLink = (code: string) => `${location.origin}/vao-lop/?ma=${code}`;
const back = (href: string, label: string) => `<a class="rule-link class-link" href="${href}">${label}</a>`;
const copyButton = (what: string, label: string, kind = 'secondary') =>
  `<button class="btn btn-${kind}" data-copy="${what}"><span>${copied === what ? 'Đã chép' : label}</span></button>`;

export function classroom(): string {
  if (!isSample() && !auth.user) return intro();
  if (error && !detail && !classes) {
    return `<div class="screen screen-narrow class-page"><div class="screen-head"><h1>Lớp học cờ</h1></div>${notice(error, 'danger')}
      ${back('#/lop', 'Về danh sách lớp')}</div>`;
  }
  if (routeQuery().get('id')) {
    if (!detail) return loading();
    const hs = Number(routeQuery().get('hs'));
    const s = detail.students.find((x) => x.id === hs);
    return s ? studentPage(detail, s) : classPage(detail);
  }
  return classes ? listPage(classes) : loading();
}

const loading = () =>
  `<div class="screen screen-narrow class-page"><div class="screen-head"><h1>Lớp học cờ</h1></div>${notice('Đang mở lớp…')}</div>`;

function intro(): string {
  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>Lớp học cờ</h1></div>
    <p class="prose">Dành cho thầy cô dạy cờ vua. Tạo lớp, giao bài theo chủ đề, rồi xem cả lớp và từng em đang yếu chỗ nào.
      Học sinh vào lớp bằng mã và biệt danh, không cần tài khoản hay email. Miễn phí.</p>
    <p><a class="btn btn-secondary" href="#/lop?id=${SAMPLE}"><span>Xem lớp mẫu</span></a></p>
    ${auth.offline ? notice('Máy chủ đang nghỉ, tạm chưa đăng nhập được.') : `<p class="prose">Đăng nhập để tạo lớp.</p><div class="google-btn google-slot"></div>`}
    <p id="login-error" class="notice notice-danger" hidden></p>
    <p class="muted">Em là học sinh? <a class="class-link" href="#/vao-lop">Vào lớp bằng mã</a></p>
  </div>`;
}

function listPage(cs: ClassRow[]): string {
  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>Lớp học cờ</h1></div>
    ${
      cs.length
        ? sheet(
            `<div class="class-rows">${cs
              .map(
                (c) =>
                  `<a class="class-row" href="#/lop?id=${c.id}"><b>${esc(c.name)}</b><span>${c.students} học sinh · ${c.tasks} lượt giao</span></a>`,
              )
              .join('')}</div>`,
          )
        : `<p class="prose">Tạo lớp đầu tiên, rồi gửi mã lớp cho học sinh. ${`<a class="class-link" href="#/lop?id=${SAMPLE}">Xem lớp mẫu</a>`}</p>`
    }
    <form class="class-form" data-class-form="new">
      <label>Tên lớp mới<input class="field" name="name" maxlength="40" required minlength="2" placeholder="Cờ sáng thứ Bảy" value="${esc(draftName)}"></label>
      ${button({ label: 'Tạo lớp', kind: 'primary', disabled: busy })}
    </form>
    ${error ? notice(error, 'danger') : ''}
  </div>`;
}

function classPage(c: ClassDetail): string {
  const sample = isSample();
  const recent = c.tasks.slice(0, 5);
  const weak = byTheme(c);
  const hard = hardest(c);
  const id = sample ? SAMPLE : c.id;
  /** Chưa có em nào: việc đầu tiên là gửi lời mời, nút chính nằm ở đó. */
  const empty = !c.students.length;

  const cell = (s: number, t: ClassDetail['tasks'][number]) => {
    const x = tally(c, s, t.id);
    if (!x.done) return '<td class="is-none">chưa làm</td>';
    const thiếu = x.done < t.puzzles.length ? `<small>còn ${t.puzzles.length - x.done} bài</small>` : '';
    return `<td class="${isWeak(x) ? 'is-weak' : ''}">${x.correct}/${t.puzzles.length}${thiếu}</td>`;
  };

  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>${esc(c.name)}</h1>${back('#/lop', sample ? 'Đóng lớp mẫu' : 'Các lớp')}</div>
    ${sample ? notice('Đây là lớp mẫu: tên và kết quả chỉ là ví dụ.') : ''}
    ${error ? notice(error, 'danger') : ''}

    <div class="class-code">
      <p>Mã lớp <b class="class-code-text">${esc(c.code)}</b></p>
      ${sample ? '' : copyButton('invite', 'Chép lời mời', empty ? 'primary' : 'secondary')}
      ${!sample && c.tasks.length && !formOpen ? button({ label: 'Giao bài mới', kind: empty ? 'secondary' : 'primary' }) : ''}
      <p class="muted">${
        sample
          ? 'Học sinh gõ mã này và một biệt danh là vào lớp.'
          : empty
            ? 'Dán lời mời vào nhóm Zalo của lớp. Em nào bấm link và gõ biệt danh là vào lớp.'
            : 'Có em mới thì gửi lại lời mời này.'
      }</p>
    </div>
    ${given ? `<p class="class-given" role="status">${esc(given)}</p>` : ''}

    ${
      sample || (c.tasks.length && !formOpen)
        ? ''
        : `${rule('Giao bài')}
    <form class="class-form" data-class-form="task">
      <label>Chủ đề<select class="field" name="theme">${CLASS_THEMES.map(
        (t) => `<option value="${t}"${t === draft.theme ? ' selected' : ''}>${themeName(t)}</option>`,
      ).join('')}</select></label>
      <label>Độ khó<select class="field" name="level">${Object.entries(CLASS_LEVELS)
        .map(([k, v]) => `<option value="${k}"${k === draft.level ? ' selected' : ''}>${v.label}</option>`)
        .join('')}</select></label>
      <label>Số bài<select class="field" name="count">${CLASS_COUNTS.map(
        (n) => `<option${n === draft.count ? ' selected' : ''}>${n}</option>`,
      ).join('')}</select></label>
      <label>Hạn (không bắt buộc)<input class="field" type="date" name="dueOn" value="${esc(draft.dueOn)}"></label>
      ${button({ label: 'Giao bài', kind: empty ? 'secondary' : 'primary', disabled: busy })}
    </form>`
    }

    ${empty ? '' : rule('Kết quả từng em', c.tasks.length > recent.length ? `<span class="rule-note">${recent.length} lượt giao gần nhất</span>` : '')}
    ${
      empty
        ? ''
        : !recent.length
          ? `<p class="prose">${c.students.map((s) => esc(s.name)).join(', ')} đã vào lớp. Giao bài đầu tiên để có kết quả.</p>`
          : `<div class="table-wrap"><table class="class-table">
              <thead><tr><th scope="col">Học sinh</th>${recent.map((t) => `<th scope="col">${themeName(t.theme)}${t.dueOn ? `<small>hạn ${day(t.dueOn)}</small>` : ''}</th>`).join('')}</tr></thead>
              <tbody>${c.students
                .map(
                  (s) =>
                    `<tr><th scope="row"><a href="#/lop?id=${id}&hs=${s.id}">${esc(s.name)}</a></th>${recent.map((t) => cell(s.id, t)).join('')}</tr>`,
                )
                .join('')}</tbody></table></div>
             <p class="muted class-note">Số bài đúng ngay lần đầu; đỏ là đúng dưới 60%. Bấm tên để xem riêng một em và chép báo cáo gửi phụ huynh.</p>`
    }

    ${
      weak.length
        ? `${rule('Cả lớp theo chủ đề')}
    <dl class="facts class-facts">${weak
      .map((t) => `<div class="fact"><dt>${themeName(t.theme)}</dt><dd class="${isWeak(t) ? 'is-weak' : ''}"><b>${Math.round((100 * t.correct) / t.done)}%</b><small>đúng ${ratio(t)}</small></dd></div>`)
      .join('')}</dl>`
        : ''
    }

    ${
      hard.length
        ? `${rule('Bài nên chữa trên lớp')}
    <div class="class-rows">${hard
      .map(
        (h) =>
          `<a class="class-row" href="#/on-tap?chua=${esc(h.puzzle)}&ve=${id}&chu-de=${h.theme}&so=${h.no}"><b>${themeName(h.theme)}, bài ${h.no}</b><span>${h.wrong.length}/${h.done} em sai: ${h.wrong.map(esc).join(', ')}</span></a>`,
      )
      .join('')}</div>`
        : ''
    }

    ${
      sample || !c.tasks.length
        ? ''
        : `${rule('Bài đã giao')}
    <div class="class-rows">${(allTasks ? c.tasks : recent)
      .map((t) => {
        const xong = c.students.filter((s) => tally(c, s.id, t.id).done >= t.puzzles.length).length;
        return `<div class="class-row"><b>${themeName(t.theme)}</b><span>${CLASS_LEVELS[t.level]?.label ?? ''} · ${t.puzzles.length} bài${t.dueOn ? ` · hạn ${day(t.dueOn)}` : ''}${empty ? '' : ` · ${xong}/${c.students.length} em xong`}</span><button class="link-btn" data-class-ask="task" data-id="${t.id}">Xoá</button></div>`;
      })
      .join('')}</div>
    ${allTasks || c.tasks.length <= recent.length ? '' : button({ label: `Xem tất cả ${c.tasks.length} lượt`, kind: 'text' })}`
    }

    ${sample ? '' : `<p class="class-danger"><button class="link-btn" data-class-ask="class">Xoá lớp này</button></p>`}
    ${confirmDialog(c)}
  </div>`;
}

function studentPage(c: ClassDetail, s: { id: number; name: string }): string {
  const sample = isSample();
  const id = sample ? SAMPLE : c.id;
  const ts = byTheme(c, s.id);
  return `<div class="screen screen-narrow class-page">
    <div class="screen-head"><h1>${esc(s.name)}</h1>${back(`#/lop?id=${id}`, `Về ${esc(c.name)}`)}</div>
    ${error ? notice(error, 'danger') : ''}
    ${
      ts.length
        ? `<dl class="facts class-facts">${ts
            .map((t) => `<div class="fact"><dt>${themeName(t.theme)}</dt><dd class="${isWeak(t) ? 'is-weak' : ''}"><b>${ratio(t)}</b><small>${isWeak(t) ? 'cần luyện thêm' : 'bài đúng'}</small></dd></div>`)
            .join('')}</dl>`
        : '<p class="prose">Em chưa làm bài nào.</p>'
    }
    ${rule('Báo cáo gửi phụ huynh')}
    <p class="class-report">${esc(parentReport(c, s.id, themeName))}</p>
    ${copyButton('report', 'Chép báo cáo')}
    ${
      sample
        ? ''
        : `${rule('Đổi máy, mất đăng nhập')}
    ${
      rejoin?.student === s.id
        ? `<p class="prose">Mã vào lại: <b class="class-code-text">${rejoin.code}</b><br>Em gõ mã này vào ô mã lớp. Dùng một lần, hết hạn sau 24 giờ.</p>`
        : `<p class="prose">Cấp mã để em vào lại trên máy khác mà không mất kết quả.</p>${button({ label: 'Cấp mã vào lại' })}`
    }
    <p class="class-danger"><button class="link-btn" data-class-ask="student" data-id="${s.id}">Xoá ${esc(s.name)} khỏi lớp</button></p>`
    }
    ${confirmDialog(c)}
  </div>`;
}

function confirmDialog(c: ClassDetail): string {
  if (!confirming) return '';
  const q = confirming;
  const [title, body] =
    q.what === 'class'
      ? [`Xoá lớp ${c.name}?`, 'Xoá luôn danh sách học sinh, bài đã giao và mọi kết quả. Không lấy lại được.']
      : q.what === 'student'
        ? [`Xoá ${c.students.find((s) => s.id === q.id)?.name ?? ''} khỏi lớp?`, 'Kết quả của em cũng bị xoá. Không lấy lại được.']
        : ['Xoá lượt giao này?', 'Kết quả của cả lớp ở lượt này cũng bị xoá. Không lấy lại được.'];
  return dialog(
    title,
    `<p>${body}</p>`,
    `<button class="btn btn-secondary" data-class-cancel><span>Hủy</span></button><button class="btn btn-danger" data-class-confirm><span>Xoá</span></button>`,
  );
}

/* ---------------- Bấm và gửi ---------------- */

export function handleClassroomClick(el: HTMLElement, rerender: () => void): boolean {
  const ask = el.closest<HTMLElement>('[data-class-ask]');
  if (ask) {
    confirming = { what: ask.dataset.classAsk, id: Number(ask.dataset.id) } as typeof confirming;
    rerender();
    return true;
  }
  if (el.closest('[data-class-cancel]')) {
    confirming = null;
    rerender();
    return true;
  }
  if (el.closest('[data-class-confirm]') && confirming && detail) {
    const q = confirming;
    const id = detail.id;
    if (q.what === 'class') void run(rerender, () => removeClass(id), () => (location.hash = '#/lop'));
    else if (q.what === 'student') void run(rerender, () => removeStudent(id, q.id), () => (location.hash = `#/lop?id=${id}`));
    else void run(rerender, () => removeTask(id, q.id));
    return true;
  }
  const copy = el.closest<HTMLElement>('[data-copy]');
  if (copy && detail) {
    const what = copy.dataset.copy!;
    const text =
      what === 'invite'
        ? `Vào lớp ${detail.name}: mở ${joinLink(detail.code)} rồi gõ biệt danh. Mã lớp: ${detail.code}`
        : parentReport(detail, Number(routeQuery().get('hs')), themeName);
    void copyText(text).then((ok) => {
      if (!ok) error = 'Trình duyệt không cho chép. Bôi đen rồi chép tay giúp.';
      else {
        copied = what;
        setTimeout(() => {
          copied = null;
          if (location.hash.startsWith('#/lop')) document.querySelector(`[data-copy="${what}"] span`)?.replaceChildren(what === 'invite' ? 'Chép lời mời' : 'Chép báo cáo');
        }, 2000);
      }
      rerender();
    });
    return true;
  }
  const label = el.closest('button')?.textContent?.trim() ?? '';
  if (label === 'Giao bài mới') {
    formOpen = true;
    given = '';
    rerender();
    document.querySelector<HTMLElement>('[data-class-form="task"] select')?.focus();
    return true;
  }
  if (label.startsWith('Xem tất cả')) {
    allTasks = true;
    rerender();
    return true;
  }
  if (label === 'Cấp mã vào lại' && detail) {
    const [id, hs] = [detail.id, Number(routeQuery().get('hs'))];
    void run(rerender, async () => {
      rejoin = { student: hs, code: await rejoinCode(id, hs) };
    });
    return true;
  }
  return false;
}

export function handleClassroomSubmit(form: HTMLFormElement, rerender: () => void): boolean {
  const f = new FormData(form);
  if (form.dataset.classForm === 'new') {
    draftName = String(f.get('name') ?? '');
    void run(rerender, async () => {
      const { id } = await newClass(draftName);
      draftName = '';
      location.hash = `#/lop?id=${id}`;
    });
    return true;
  }
  if (form.dataset.classForm === 'task' && detail) {
    const id = detail.id;
    draft = {
      theme: String(f.get('theme')),
      level: String(f.get('level')),
      count: Number(f.get('count')),
      dueOn: String(f.get('dueOn') ?? ''),
    };
    const em = detail.students.length;
    void run(
      rerender,
      () => giveTask(id, { ...draft, dueOn: draft.dueOn || null }),
      () => {
        formOpen = false;
        given = `Đã giao ${draft.count} bài ${themeName(draft.theme)}. ${em ? `${em} em trong lớp thấy bài ngay.` : 'Em nào vào lớp cũng sẽ thấy bài này.'}`;
      },
    );
    return true;
  }
  return false;
}
