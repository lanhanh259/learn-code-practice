// Bộ chấm bài thực hành. Chạy: node --test check-me.ts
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

const json = { "Content-Type": "application/json" };

test("GET /me", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const me = (cookie?: string) =>
    call(`${base}/me`, cookie ? { headers: { Cookie: cookie } } : undefined);

  assert.equal((await me())!.status, 401, "không có cookie thì trả 401");
  assert.equal(
    (await me("sid=khong-co-that"))!.status,
    401,
    "cookie sid không có trong sessions thì trả 401",
  );
  assert.equal(
    (await me("theme=dark"))!.status,
    401,
    "có cookie nhưng không có sid thì trả 401",
  );

  // Phần dưới cần POST /login đã viết xong để lấy session id thật
  const login = (await call(`${base}/login`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ username: "an", password: "123456" }),
  }))!;
  assert.equal(
    login.status,
    200,
    "check-me cần đăng nhập thật: làm xong POST /login trước (chạy check-login.ts)",
  );
  const sid = login.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(sid, "POST /login phải gửi Set-Cookie dạng sid=<id>");

  const found = (await me(sid))!;
  assert.equal(found.status, 200, "cookie sid hợp lệ thì trả 200");
  assert.deepEqual(await found.json(), { username: "an" });

  assert.equal(
    (await me(`theme=dark; ${sid}; lang=vi`))!.status,
    200,
    "có nhiều cookie thì vẫn phải tìm đúng cookie sid",
  );
});
