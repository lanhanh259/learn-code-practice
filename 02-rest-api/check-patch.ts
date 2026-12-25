// Bộ chấm bài thực hành. Chạy: node --test check-patch.ts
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

test("PATCH /tasks/:id", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;
  const json = { "Content-Type": "application/json" };
  const patch = (id: string | number, body: string) =>
    call(`${url}/${id}`, { method: "PATCH", headers: json, body });
  const list = async () => (await call(url))!.json();

  for (const title of ["Một", "Hai"]) {
    await call(url, {
      method: "POST",
      headers: json,
      body: JSON.stringify({ title }),
    });
  }

  const doneRes = (await patch(1, JSON.stringify({ done: true })))!;
  assert.equal(doneRes.status, 200, "sửa được thì trả 200");
  assert.deepEqual(
    await doneRes.json(),
    { id: 1, title: "Một", done: true },
    "body phải là việc sau khi sửa",
  );

  const titleRes = (await patch(1, JSON.stringify({ title: "  Mới  " })))!;
  assert.equal(titleRes.status, 200, "sửa title thì trả 200");
  assert.deepEqual(
    await titleRes.json(),
    { id: 1, title: "Mới", done: true },
    "title phải được trim, và done giữ nguyên vì không gửi",
  );

  const falseRes = (await patch(1, JSON.stringify({ done: false })))!;
  assert.deepEqual(
    await falseRes.json(),
    { id: 1, title: "Mới", done: false },
    "gửi done: false thì phải sửa thành false",
  );

  assert.deepEqual(
    await list(),
    [
      { id: 1, title: "Mới", done: false },
      { id: 2, title: "Hai", done: false },
    ],
    "dữ liệu sau khi sửa phải được lưu, và việc khác không bị đổi",
  );

  const missing = (await patch(999, JSON.stringify({ done: true })))!;
  assert.equal(missing.status, 404, "không tồn tại thì trả 404");
  assert.equal(
    typeof ((await missing.json()) as { error?: unknown }).error,
    "string",
    "body lỗi phải có dạng { error: \"...\" }",
  );

  assert.equal(
    (await patch(999, JSON.stringify({ title: "" })))!.status,
    404,
    "không có việc thì trả 404 trước khi xét body: kiểm id, tìm việc, rồi mới kiểm body",
  );
  assert.equal(
    (await patch("1/abc", JSON.stringify({ done: true })))!.status,
    404,
    "/tasks/1/abc không phải đường dẫn của một việc thì trả 404 (dùng isItem)",
  );

  for (const bad of ["abc", "0"]) {
    assert.equal(
      (await patch(bad, JSON.stringify({ done: true })))!.status,
      400,
      `id "${bad}" không hợp lệ thì trả 400`,
    );
  }

  const before = await list();
  const badBodies = [
    JSON.stringify({ title: "" }),
    JSON.stringify({ done: "yes" }),
    // Một trường đúng, một trường sai: không được sửa trường đúng rồi mới báo lỗi
    JSON.stringify({ title: "Khác", done: "yes" }),
    "abc",
  ];
  for (const body of badBodies) {
    assert.equal(
      (await patch(1, body))!.status,
      400,
      `body ${body} không hợp lệ thì trả 400`,
    );
  }
  assert.deepEqual(
    await list(),
    before,
    "body không hợp lệ thì không được sửa gì",
  );

  assert.equal(
    (await call(`${url}/2`, { method: "DELETE" }))!.status,
    204,
    "DELETE cũ vẫn phải chạy",
  );
  assert.equal((await list()).length, 1, "DELETE cũ vẫn phải xóa được");
});
