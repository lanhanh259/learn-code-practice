import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Mỗi request chờ tối đa 2 giây, để test không treo khi server không trả lời
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  realFetch(input, { ...init, signal: AbortSignal.timeout(2000) });

// /tasks sẽ cần đăng nhập, nên test gửi kèm cookie.
// signIn: đăng nhập bằng tài khoản mẫu rồi trả cookie. Ví dụ: "sid=3f2a..." để gửi kèm các request sau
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

  const remove = (id: string) =>
    fetch(`${base}/tasks/${id}`, { method: "DELETE", headers });
  assert.equal((await remove("1")).status, 204);
  assert.equal((await remove("abc")).status, 400);
  assert.equal((await remove("999")).status, 404);
});

test("lấy một việc", async (t) => {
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
    body: JSON.stringify({ title: "Học REST" }),
  });

  const res = await fetch(`${base}/tasks/1`, { headers });
  assert.equal(res.status, 200);
  const task = await res.json();
  assert.equal(task.title, "Học REST");

  const bad = await fetch(`${base}/tasks/abc`, { headers });
  assert.equal(bad.status, 400);
  const missing = await fetch(`${base}/tasks/999`, { headers });
  assert.equal(missing.status, 404);
});

test("sửa việc", async (t) => {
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
    body: JSON.stringify({ title: "Học REST" }),
  });

  const patch = (path: string, body: unknown) =>
    fetch(`${base}/tasks${path}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
    });

  const res = await patch("/1", { done: true });
  assert.equal(res.status, 200);
  const task = await res.json();
  assert.equal(task.done, true);

  assert.equal((await patch("/1", { title: "" })).status, 400);
  assert.equal((await patch("/999", { done: true })).status, 404);
});

test("POST /login: đúng 200, sai 401, thiếu 400", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const login = (body: unknown) =>
    fetch(`${base}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  const ok = await login({ username: "an", password: "123456" });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.getSetCookie()[0]!, /^sid=/);

  const wrong = await login({ username: "an", password: "sai" });
  assert.equal(wrong.status, 401);

  const invalid = await login({ username: "an" });
  assert.equal(invalid.status, 400);
});

test("GET /me: có cookie 200, không có 401", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const cookie = await signIn(base);

  const res = await fetch(`${base}/me`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);

  assert.equal((await fetch(`${base}/me`)).status, 401);
});

test("POST /logout: cookie cũ nhận 401", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const headers = { Cookie: await signIn(base) };

  const out = await fetch(`${base}/logout`, { method: "POST", headers });
  assert.equal(out.status, 204);

  const res = await fetch(`${base}/me`, { headers });
  assert.equal(res.status, 401);
});
