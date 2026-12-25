// Bộ chấm bài thực hành. Chạy: node --test check-health.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// app.ts bị lỗi giữa chừng thì in thêm gợi ý tiếng Việt
const hint = () => console.log("Gợi ý: app.ts bị lỗi khi xử lý request (xem dòng lỗi bên dưới). Mỗi nhánh chỉ gửi một lần: return send(...)");
process.prependListener("uncaughtException", hint);
process.prependListener("unhandledRejection", hint);

// Mỗi request chờ tối đa 2 giây. Quá thời gian thường là do quên gọi res.end()
async function call(url: string, method = "GET") {
  try {
    const res = await fetch(url, { method, signal: AbortSignal.timeout(2000) });
    return { status: res.status, text: await res.text() };
  } catch {
    assert.fail("Server không trả lời trong 2 giây. Bạn quên send(...), hoặc code bị lỗi (xem dòng lỗi phía trên)?");
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    assert.fail(`Body phải là JSON, đang nhận "${text}". Hãy gửi bằng send(...)`);
  }
}

test("GET /health", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;

  const health = await call(`${url}/health`);
  assert.equal(health.status, 200, `GET /health phải trả 200, đang trả ${health.status}. Viết route này dưới dòng đánh dấu trong app.ts`);
  assert.deepEqual(parse(health.text), { ok: true }, 'body của GET /health phải là { "ok": true }');

  assert.equal((await call(`${url}/health?a=1`)).status, 200, "GET /health?a=1 cũng phải trả 200: hãy so pathname, đừng so req.url");
  assert.equal((await call(`${url}/health`, "POST")).status, 404, "POST /health phải trả 404: route chỉ nhận method GET");
  for (const path of ["/", "/abc", "/healthz", "/health/abc"]) {
    assert.equal((await call(url + path)).status, 404, `GET ${path} phải trả 404: route chỉ nhận đúng đường dẫn /health`);
  }
  assert.equal((await call(`${url}/health`)).status, 200, "gọi GET /health lần nữa vẫn phải trả 200");
});
