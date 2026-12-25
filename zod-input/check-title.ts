// Bộ chấm bài thực hành. Chạy: node --test check-title.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { z } from "zod";

const file: Record<string, unknown> = await import("./title.ts");

test("schema Title", { timeout: 2000 }, () => {
  const Title = file.Title as z.ZodType | undefined;
  assert.ok(Title, "Chưa thấy Title. Trong title.ts, viết schema tên Title và nhớ có export phía trước");
  assert.equal(typeof Title.safeParse, "function", "Title phải là một schema của Zod (bắt đầu bằng z.)");

  for (const good of ["Học Zod", "a"]) {
    const result = Title.safeParse(good);
    assert.ok(result.success, `"${good}" là tiêu đề đúng, phải được nhận`);
    assert.equal(result.data, good, "tiêu đề đúng thì giữ nguyên chữ");
  }

  const spaced = Title.safeParse("  Học Zod  ");
  assert.ok(spaced.success, '"  Học Zod  " có chữ, phải được nhận');
  assert.equal(spaced.data, "Học Zod", "phải cắt khoảng trắng ở đầu và cuối tiêu đề");

  assert.equal(Title.safeParse("").success, false, "chuỗi rỗng phải bị từ chối");
  assert.equal(Title.safeParse("   ").success, false, "chuỗi chỉ có khoảng trắng phải bị từ chối: cắt khoảng trắng trước rồi mới đếm độ dài");
  for (const bad of [123, true, null, undefined]) {
    assert.equal(Title.safeParse(bad).success, false, `${bad} không phải chuỗi, phải bị từ chối`);
  }
});
