// Bộ chấm bài thực hành. Chạy: node --test check-login.ts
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

test("POST /login", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  const login = (body: string) =>
    call(`${base}/login`, { method: "POST", headers: json, body });
  const good = JSON.stringify({ username: "an", password: "123456" });

  const ok = (await login(good))!;
  assert.equal(ok.status, 200, "đúng tài khoản thì trả 200");
  assert.deepEqual(
    await ok.json(),
    { username: "an" },
    "body phải là { username } của người vừa đăng nhập",
  );

  const cookie = ok.headers.getSetCookie()[0];
  assert.ok(cookie, "đăng nhập đúng phải gửi header Set-Cookie");
  assert.match(cookie, /^sid=[^;\s]+/, "cookie phải có dạng sid=<session id>");
  assert.match(
    cookie,
    /^sid=[0-9a-zA-Z-]{16,}/,
    "session id phải dài và khó đoán, không dùng số đếm hay giờ (dùng randomUUID)",
  );
  // Tên thuộc tính không phân biệt hoa thường; SameSite=Lax hoặc Strict đều là bảo vệ hợp lệ
  const attrs: [string, RegExp][] = [
    ["HttpOnly", /;\s*httponly\s*(;|$)/i],
    ["SameSite=Lax (hoặc SameSite=Strict)", /;\s*samesite=(lax|strict)\s*(;|$)/i],
    ["Path=/", /;\s*path=\/\s*(;|$)/i],
  ];
  for (const [name, pattern] of attrs) {
    assert.match(cookie, pattern, `Set-Cookie thiếu thuộc tính ${name}`);
  }

  const again = (await login(good))!;
  assert.notEqual(
    again.headers.getSetCookie()[0]?.split(";")[0],
    cookie.split(";")[0],
    "mỗi lần đăng nhập phải tạo một session id mới (dùng randomUUID)",
  );

  const wrong = [
    { username: "an", password: "sai" },
    { username: "khong-co", password: "123456" },
  ];
  for (const body of wrong) {
    const res = (await login(JSON.stringify(body)))!;
    assert.equal(
      res.status,
      401,
      `sai tài khoản hoặc mật khẩu ${JSON.stringify(body)} thì trả 401`,
    );
    assert.equal(
      res.headers.getSetCookie().length,
      0,
      "đăng nhập sai thì không được gửi Set-Cookie",
    );
  }

  const badBodies = [
    JSON.stringify({ username: "an" }),
    JSON.stringify({ password: "123456" }),
    JSON.stringify({ username: 1, password: 2 }),
    "{}",
    "abc",
  ];
  for (const body of badBodies) {
    assert.equal(
      (await login(body))!.status,
      400,
      `body ${body} không hợp lệ thì trả 400`,
    );
  }
});
