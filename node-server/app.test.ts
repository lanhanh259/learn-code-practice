import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Test mẫu: đường dẫn gốc "/" chưa có route nên trả 404
test("GET / trả 404", async (t) => {
  const server = createApp().listen(0); // 0 = tự chọn cổng trống
  t.after(() => server.close()); // test xong thì tắt server
  const { port } = server.address() as AddressInfo;

  const res = await fetch(`http://localhost:${port}/`);
  assert.equal(res.status, 404);
});

// Viết test cho /health và đường dẫn lạ ở dưới dòng này
