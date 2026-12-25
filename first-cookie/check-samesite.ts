// Bộ chấm bài thực hành. Chạy: node --test check-samesite.ts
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
      "Server không trả lời trong 2 giây. Bạn quên gọi send() ở một nhánh nào đó?",
    );
  }
}

test("cookie seen có SameSite", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const port = (server.address() as AddressInfo).port;

  const res = (await call(`http://localhost:${port}/hello`))!;
  const cookie = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("seen="));
  assert.ok(
    cookie,
    "GET /hello lần đầu chưa đặt cookie seen. Làm xong bài Cookie trước (check-cookie.ts)",
  );
  assert.match(
    cookie,
    /;\s*samesite=(lax|strict)\s*(;|$)/i,
    "Set-Cookie thiếu SameSite=Lax (thêm ; SameSite=Lax vào cookie seen)",
  );
});
