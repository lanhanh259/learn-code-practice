import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Mỗi request chờ tối đa 2 giây, để test không treo khi server không trả lời
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  realFetch(input, { ...init, signal: AbortSignal.timeout(2000) });

// Đăng nhập bằng tài khoản mẫu rồi trả cookie. Ví dụ: "sid=3f2a..." để gửi kèm các request sau
async function signIn(base: string): Promise<string> {
  const res = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "an", password: "123456" }),
  });
  return res.headers.getSetCookie()[0]!.split(";")[0]!;
}

test("POST /tasks: dữ liệu đúng trả 201, title rỗng trả 400", async (t) => {
  const server = createApp().listen(0); // 0 = tự chọn cổng trống
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const cookie = await signIn(base);

  const post = (body: unknown) =>
    fetch(`${base}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(body),
    });

  const created = await post({ title: "Học HTTP" });
  assert.equal(created.status, 201);

  const invalid = await post({ title: "" });
  assert.equal(invalid.status, 400);
});

test("xóa việc", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: await signIn(base),
  };

  await fetch(`${base}/tasks`, {
    method: "POST",
    headers,
    body: JSON.stringify({ title: "Học HTTP" }),
  });

  const res = await fetch(`${base}/tasks/1`, { method: "DELETE", headers });
  assert.equal(res.status, 204);
});

test("GET một việc và PATCH (lời giải bài 2)", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: await signIn(base),
  };

  await fetch(`${base}/tasks`, {
    method: "POST",
    headers,
    body: JSON.stringify({ title: "Học middleware" }),
  });

  const patched = await fetch(`${base}/tasks/1`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ done: true }),
  });
  assert.equal(patched.status, 200);

  const found = await fetch(`${base}/tasks/1`, { headers });
  assert.deepEqual(await found.json(), {
    id: 1,
    title: "Học middleware",
    done: true,
  });

  assert.equal((await fetch(`${base}/tasks/999`, { headers })).status, 404);
});
