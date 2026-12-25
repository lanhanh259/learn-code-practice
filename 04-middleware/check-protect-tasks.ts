// Bộ chấm bài thực hành. Chạy: node --test check-protect-tasks.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Mỗi request chờ tối đa 2 giây. Quá thời gian thường là do quên gọi next()
async function call(url: string, init?: RequestInit) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(2000) });
  } catch {
    assert.fail(
      "Server không trả lời trong 2 giây. Có nhánh nào không gọi next() và cũng không trả response không?",
    );
  }
}

const json = { "Content-Type": "application/json" };

test("mọi /tasks cần đăng nhập, /login và /logout vẫn mở", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;

  // Năm route /tasks, gọi không kèm cookie
  const routes: [string, string, unknown?][] = [
    ["GET", "/tasks"],
    ["POST", "/tasks", { title: "x" }],
    ["GET", "/tasks/1"],
    ["PATCH", "/tasks/1", { done: true }],
    ["DELETE", "/tasks/1"],
  ];
  for (const [method, path, body] of routes) {
    const res = (await call(`${base}${path}`, {
      method,
      headers: json,
      body: body === undefined ? undefined : JSON.stringify(body),
    }))!;
    assert.equal(
      res.status,
      401,
      `${method} ${path} không có cookie phải trả 401, nhận ${res.status}. Đã gắn requireAuth vào route /tasks chưa?`,
    );
  }

  // /login và /logout không được bị requireAuth chặn
  const login = (await call(`${base}/login`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ username: "an", password: "123456" }),
  }))!;
  assert.equal(
    login.status,
    200,
    "POST /login phải mở cho người chưa đăng nhập (đừng gắn requireAuth vào /login)",
  );
  const sid = login.headers.getSetCookie()[0]!.split(";")[0]!;
  const auth = { ...json, Cookie: sid };

  const logoutNoCookie = (await call(`${base}/logout`, { method: "POST" }))!;
  assert.equal(
    logoutNoCookie.status,
    204,
    "POST /logout không có cookie vẫn phải trả 204 (đừng gắn requireAuth vào /logout)",
  );

  // Đã đăng nhập: /tasks chạy như trước khi có requireAuth
  const created = (await call(`${base}/tasks`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify({ title: "Học middleware" }),
  }))!;
  assert.equal(created.status, 201, "đã đăng nhập thì POST /tasks trả 201");
  const task = (await created.json()) as { id: number };

  assert.equal(
    (await call(`${base}/tasks`, { headers: auth }))!.status,
    200,
    "đã đăng nhập thì GET /tasks trả 200",
  );
  assert.equal(
    (await call(`${base}/tasks/${task.id}`, { headers: auth }))!.status,
    200,
    "đã đăng nhập thì GET /tasks/:id trả 200",
  );
  const patched = (await call(`${base}/tasks/${task.id}`, {
    method: "PATCH",
    headers: auth,
    body: JSON.stringify({ done: true }),
  }))!;
  assert.equal(patched.status, 200, "đã đăng nhập thì PATCH /tasks/:id trả 200");
  assert.equal(
    (await call(`${base}/tasks/${task.id}`, { method: "DELETE", headers: auth }))!
      .status,
    204,
    "đã đăng nhập thì DELETE /tasks/:id trả 204",
  );

  // /me vẫn chạy như ở bài “Tôi là ai”
  assert.equal((await call(`${base}/me`, { headers: auth }))!.status, 200);

  // Đăng xuất xong thì session cũ không còn dùng được
  await call(`${base}/logout`, { method: "POST", headers: auth });
  assert.equal(
    (await call(`${base}/tasks`, { headers: auth }))!.status,
    401,
    "sau khi đăng xuất, cookie cũ không còn vào được /tasks",
  );
});
