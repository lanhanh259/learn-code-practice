import { test } from "node:test";
import assert from "node:assert/strict";
import { countOpen } from "./count-open.ts";

// Test mẫu: 2 việc, 1 việc chưa xong, nên hàm phải trả 1
test("đếm việc chưa xong", () => {
  const tasks = [
    { title: "Đọc bài", done: true },
    { title: "Viết test", done: false },
  ];
  assert.equal(countOpen(tasks), 1);
});

// Viết hai test nữa ở dưới dòng này
