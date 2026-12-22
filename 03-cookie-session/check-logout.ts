// Bộ chấm bài thực hành. Chạy: node --test check-logout.ts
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

test("POST /logout", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const logout = (cookie?: string) =>
    call(`${base}/logout`, {
      method: "POST",
      headers: cookie ? { Cookie: cookie } : {},
    });

  assert.equal(
    (await logout())!.status,
    204,
    "chưa đăng nhập mà gọi logout vẫn phải trả 204",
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
    "check-logout cần đăng nhập thật: làm xong POST /login trước (chạy check-login.ts)",
  );
  const sid = login.headers.getSetCookie()[0]?.split(";")[0];
  assert.ok(sid, "POST /login phải gửi Set-Cookie dạng sid=<id>");

  const out = (await logout(sid))!;
  assert.equal(out.status, 204, "đăng xuất khi có session thì trả 204");
  const cleared = out.headers.getSetCookie()[0];
  assert.ok(cleared, "logout phải gửi Set-Cookie để trình duyệt xóa cookie");
  assert.match(
    cleared,
    /^sid=;/,
    "Set-Cookie của logout phải có giá trị sid rỗng (sid=;), không phải sid=<id>",
  );
  assert.match(
    cleared,
    /;\s*path=\/\s*(;|$)/i,
    "Set-Cookie của logout phải có cùng Path=/ với lúc đăng nhập, nếu không trình duyệt không xóa cookie",
  );
  assert.match(
    cleared,
    /;\s*max-age=0\s*(;|$)/i,
    "Set-Cookie của logout phải có Max-Age=0",
  );

  const after = (await call(`${base}/me`, { headers: { Cookie: sid } }))!;
  assert.equal(
    after.status,
    401,
    "sau khi logout, session cũ phải bị xóa: GET /me với cookie cũ phải trả 401 (cần làm xong GET /me)",
  );

  assert.equal(
    (await logout(sid))!.status,
    204,
    "gọi logout lần hai với cookie cũ vẫn phải trả 204",
  );
});
