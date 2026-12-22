import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Mỗi request chờ tối đa 2 giây, để test không treo khi server không trả lời
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  realFetch(input, { ...init, signal: AbortSignal.timeout(2000) });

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
});

test("GET một việc và PATCH (lời giải bài 2)", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;
  const json = { "Content-Type": "application/json" };

  await fetch(url, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ title: "Học cookie" }),
  });

  const patched = await fetch(url + "/1", {
    method: "PATCH",
    headers: json,
    body: JSON.stringify({ done: true }),
  });
  assert.equal(patched.status, 200);

  const found = await fetch(url + "/1");
  assert.deepEqual(await found.json(), {
    id: 1,
    title: "Học cookie",
    done: true,
  });

  assert.equal((await fetch(url + "/999")).status, 404);
});
