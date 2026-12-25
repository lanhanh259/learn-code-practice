import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Test mẫu: server mới bật thì danh sách rỗng
test("GET /tasks trả danh sách rỗng", async (t) => {
  const server = createApp().listen(0); // 0 = tự chọn cổng trống
  t.after(() => server.close()); // test xong thì tắt server
  const { port } = server.address() as AddressInfo;

  const res = await fetch(`http://localhost:${port}/tasks`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

// Viết test cho POST /tasks ở dưới dòng này
