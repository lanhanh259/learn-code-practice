// Bộ chấm bài thực hành. Chạy: node --test check-require-auth.ts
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
      "Server không trả lời trong 2 giây. requireAuth có nhánh nào không gọi next() và cũng không trả response không?",
    );
  }
}

const json = { "Content-Type": "application/json" };

test("requireAuth", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;

  const none = (await call(`${base}/tasks`))!;
  assert.equal(
    none.status,
    401,
    "không có cookie thì GET /tasks phải trả 401. Bạn đã viết requireAuth và gắn vào run([...]) chưa?",
  );
  const body = (await none.json()) as { error?: unknown };
  assert.equal(
    typeof body.error,
    "string",
    "body của 401 phải có dạng { error: \"...\" }",
  );

  const wrong = ["sid=khong-co-that", "theme=dark"];
  for (const cookie of wrong) {
    assert.equal(
      (await call(`${base}/tasks`, { headers: { Cookie: cookie } }))!.status,
      401,
      `cookie "${cookie}" không phải session thật thì phải trả 401`,
    );
  }

  // Bị chặn thì handler không được chạy: POST không có cookie không được tạo việc
  const blocked = (await call(`${base}/tasks`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ title: "Không được tạo" }),
  }))!;
  assert.equal(blocked.status, 401, "POST /tasks không có cookie phải trả 401");

  const login = (await call(`${base}/login`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ username: "an", password: "123456" }),
  }))!;
  assert.equal(
    login.status,
    200,
    "check-require-auth cần đăng nhập thật: POST /login phải chạy đúng",
  );
  const sid = login.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(sid, "POST /login phải gửi Set-Cookie dạng sid=<id>");

  const ok = (await call(`${base}/tasks`, { headers: { Cookie: sid } }))!;
  assert.equal(
    ok.status,
    200,
    "có session thì requireAuth phải gọi next() để request đi tiếp. Bạn quên gọi next()?",
  );
  assert.deepEqual(
    await ok.json(),
    [],
    "request bị chặn không được chạy handler: việc tạo khi chưa đăng nhập đã bị lọt vào danh sách",
  );

  const multi = (await call(`${base}/tasks`, {
    headers: { Cookie: `theme=dark; ${sid}; lang=vi` },
  }))!;
  assert.equal(
    multi.status,
    200,
    "có nhiều cookie thì vẫn phải tìm đúng cookie sid",
  );
});
