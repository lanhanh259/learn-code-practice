// Bộ chấm bài thực hành. Chạy: node --test check-get-one.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Mỗi request chờ tối đa 2 giây. Quá thời gian thường là do quên gọi res.end()
async function call(url: string, init?: RequestInit) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(2000) });
  } catch {
    assert.fail(
      "Server không trả lời trong 2 giây. Bạn quên gọi res.end() ở một nhánh nào đó?",
    );
  }
}

test("GET /tasks/:id", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;
  const get = (id: string | number) => call(`${url}/${id}`);

  for (const title of ["Một", "Hai"]) {
    await call(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
  }

  const found = (await get(2))!;
  assert.equal(found.status, 200, "có việc id 2 thì trả 200");
  assert.deepEqual(
    await found.json(),
    { id: 2, title: "Hai", done: false },
    "body phải là đúng việc có id đó",
  );

  assert.equal((await get(999))!.status, 404, "không tồn tại thì trả 404");

  const missing = (await get(999))!;
  assert.equal(
    typeof ((await missing.json()) as { error?: unknown }).error,
    "string",
    "body lỗi phải có dạng { error: \"...\" }",
  );
  assert.equal(
    (await get("1/abc"))!.status,
    404,
    "/tasks/1/abc không phải đường dẫn của một việc thì trả 404 (dùng isItem)",
  );

  for (const bad of ["abc", "0", "-1", "1.5"]) {
    assert.equal(
      (await get(bad))!.status,
      400,
      `id "${bad}" không hợp lệ thì trả 400`,
    );
  }

  const all = (await call(url))!;
  assert.equal(all.status, 200, "GET /tasks vẫn phải trả 200");
  assert.equal(
    (await all.json()).length,
    2,
    "GET /tasks vẫn phải trả cả danh sách 2 việc",
  );

  await call(`${url}/1`, { method: "DELETE" });
  assert.equal((await get(1))!.status, 404, "việc đã xóa thì GET trả 404");
});
