// Bộ chấm bài thực hành. Chạy: node --test check-cookie.ts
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

test("cookie seen", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const port = (server.address() as AddressInfo).port;
  const hello = (cookie?: string) =>
    call(
      `http://localhost:${port}/hello`,
      cookie ? { headers: { Cookie: cookie } } : undefined,
    );
  const message = async (res: Response) =>
    ((await res.json()) as { message?: unknown }).message;

  const first = (await hello())!;
  assert.equal(first.status, 200, "GET /hello phải trả 200");
  assert.equal(
    await message(first),
    "Chào bạn mới",
    'chưa có cookie seen thì body phải là { message: "Chào bạn mới" }',
  );
  const cookie = first.headers
    .getSetCookie()
    .find((c) => c.startsWith("seen="));
  assert.ok(cookie, "lần đầu phải gửi header Set-Cookie có cookie seen");
  assert.match(cookie, /^seen=1\s*(;|$)/, "cookie phải bắt đầu bằng seen=1");
  assert.match(
    cookie,
    /;\s*path=\/\s*(;|$)/i,
    "Set-Cookie thiếu thuộc tính Path=/",
  );

  for (const sent of ["seen=1", "theme=dark; seen=1; lang=vi"]) {
    const res = (await hello(sent))!;
    assert.equal(res.status, 200, "khách cũ cũng phải nhận 200");
    assert.equal(
      await message(res),
      "Chào bạn cũ",
      `request có Cookie "${sent}" thì message phải là "Chào bạn cũ"`,
    );
  }

  for (const sent of ["theme=dark", "notseen=1"]) {
    assert.equal(
      await message((await hello(sent))!),
      "Chào bạn mới",
      `Cookie "${sent}" không có cookie seen, nên vẫn là "Chào bạn mới" (dùng parseCookies)`,
    );
  }
});
