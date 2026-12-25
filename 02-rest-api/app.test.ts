import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

test("POST /tasks: dữ liệu đúng trả 201, title rỗng trả 400", async (t) => {
  const server = createApp().listen(0); // 0 = tự chọn cổng trống
  t.after(() => server.close());
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;

  const post = (body: unknown) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  const created = await post({ title: "Học HTTP" });
  assert.equal(created.status, 201);

  const invalid = await post({ title: "" });
  assert.equal(invalid.status, 400);
});

test("xóa việc", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;

  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Học HTTP" }),
  });

  const res = await fetch(url + "/1", { method: "DELETE" });
  assert.equal(res.status, 204);

  // id sai thì 400
  const bad = await fetch(
    url + "/abc",
    { method: "DELETE" },
  );
  assert.equal(bad.status, 400);

  // id không tồn tại thì 404
  const missing = await fetch(
    url + "/999",
    { method: "DELETE" },
  );
  assert.equal(missing.status, 404);
});
