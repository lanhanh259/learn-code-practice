import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

test("GET /hello trả 200", async (t) => {
  const server = createApp().listen(0); // 0 = tự chọn cổng trống
  t.after(() => server.close());
  const port = (server.address() as AddressInfo).port;
  const url = `http://localhost:${port}/hello`;

  const res = await fetch(url);
  assert.equal(res.status, 200);
});
