-- Lớp học cờ: thầy cô (tài khoản Google) tạo lớp, giao bài tập, xem em nào hay sai gì.
--
-- Học sinh KHÔNG có tài khoản: vào lớp bằng mã lớp và một biệt danh. Phần lớn là trẻ em,
-- nên không hỏi email, tên thật, tuổi; chỉ giữ biệt danh và kết quả bài được giao.

CREATE TABLE classes (
  id         INTEGER PRIMARY KEY,
  teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  -- Mã học sinh gõ để vào lớp
  code       TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_classes_teacher ON classes(teacher_id);

CREATE TABLE class_students (
  id          INTEGER PRIMARY KEY,
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  nickname    TEXT NOT NULL,
  -- Biệt danh viết thường, để không có hai "Bin" / "bin" trong một lớp
  name_key    TEXT NOT NULL,
  -- Chỉ lưu bản băm của mã trong cookie, như bảng sessions
  token_hash  TEXT UNIQUE,
  -- Mã vào lại trên máy khác, thầy cô cấp, dùng một lần (cũng chỉ lưu bản băm)
  rejoin_hash TEXT UNIQUE,
  rejoin_until TEXT,
  created_at  TEXT NOT NULL,
  UNIQUE (class_id, name_key)
);

CREATE TABLE class_tasks (
  id         INTEGER PRIMARY KEY,
  class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  theme      TEXT NOT NULL,
  level      TEXT NOT NULL,
  -- Mã các bài, cách nhau dấu cách: chọn lúc giao, cả lớp làm đúng những bài đó
  puzzle_ids TEXT NOT NULL,
  -- Hạn nộp YYYY-MM-DD, null là không hạn
  due_on     TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_class_tasks_class ON class_tasks(class_id);

-- Chỉ ghi lần làm đầu tiên của mỗi em với mỗi bài
CREATE TABLE class_results (
  task_id    INTEGER NOT NULL REFERENCES class_tasks(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES class_students(id) ON DELETE CASCADE,
  puzzle_id  TEXT NOT NULL,
  correct    INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (task_id, student_id, puzzle_id)
) WITHOUT ROWID;
CREATE INDEX idx_class_results_student ON class_results(student_id);
