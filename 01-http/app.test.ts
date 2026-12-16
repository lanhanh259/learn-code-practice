import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

test("POST /tasks: dữ liệu đúng trả 201, title rỗng trả 400", async (t) => {
  const server = createApp().listen(0); // 0 = tự chọn cổng trống
  t.after(() => server.close());
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;

  const post = (body: unknown) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const created = await post({ title: "Học HTTP" });
  assert.equal(created.status, 201);

  const invalid = await post({ title: "" });
  assert.equal(invalid.status, 400);
});
