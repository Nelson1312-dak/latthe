// Gọi server cho phần Lớp học cờ (thầy cô và học sinh).

import type { ClassDetail } from '../../shared/classes.ts';
import type { Puzzle } from './training.ts';

/** Gọi API; hỏng thì ném lỗi mang câu tiếng Việt để hiện thẳng cho người dùng. */
async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Không gọi được máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? 'Máy chủ đang nghỉ, thử lại sau ít phút.');
  return data;
}

export interface ClassRow {
  id: number;
  name: string;
  code: string;
  students: number;
  tasks: number;
}

export const myClasses = () => call<{ classes: ClassRow[] }>('/api/classes').then((r) => r.classes);
export const newClass = (name: string) => call<{ id: number }>('/api/classes', 'POST', { name });
export const getClass = (id: number) => call<ClassDetail>(`/api/classes/${id}`);
export const removeClass = (id: number) => call(`/api/classes/${id}`, 'DELETE', { confirm: true });
export const giveTask = (id: number, t: { theme: string; level: string; count: number; dueOn: string | null }) =>
  call<{ id: number }>(`/api/classes/${id}/tasks`, 'POST', t);
export const removeTask = (id: number, task: number) => call(`/api/classes/${id}/tasks/${task}`, 'DELETE');
export const removeStudent = (id: number, s: number) => call(`/api/classes/${id}/students/${s}`, 'DELETE');
export const rejoinCode = (id: number, s: number) =>
  call<{ code: string }>(`/api/classes/${id}/students/${s}/rejoin`, 'POST').then((r) => r.code);

export interface StudentHome {
  name: string;
  className: string;
  tasks: { id: number; theme: string; count: number; dueOn: string | null; done: number; correct: number }[];
}
export interface StudentTask {
  id: number;
  theme: string;
  count: number;
  done: number;
  /** Những bài em chưa làm. */
  puzzles: Puzzle[];
}

export const studentHome = () => call<{ student: StudentHome | null }>('/api/student').then((r) => r.student);
export const joinClass = (code: string, name: string) => call('/api/student/join', 'POST', { code, name });
export const leaveClass = () => call('/api/student/leave', 'POST');
export const studentTask = (id: number) => call<StudentTask>(`/api/student/tasks/${id}`);
export const answerTask = (id: number, puzzle: string, correct: boolean) =>
  call<{ saved: boolean }>(`/api/student/tasks/${id}`, 'POST', { puzzle, correct });

/** Trình duyệt này đang ở trong một lớp: màn Học hiện lối vào ngay trên cùng. */
const KEY = 'trong-lop';
export const inClass = (): boolean => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export function setInClass(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
}
