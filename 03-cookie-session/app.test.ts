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

  const remove = (id: string) =>
    fetch(`${url}/${id}`, { method: "DELETE" });
  assert.equal((await remove("1")).status, 204);
  assert.equal((await remove("abc")).status, 400);
  assert.equal((await remove("999")).status, 404);
});

test("lấy một việc", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;

  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Học REST" }),
  });

  const res = await fetch(url + "/1");
  assert.equal(res.status, 200);
  const task = await res.json();
  assert.equal(task.title, "Học REST");

  assert.equal((await fetch(url + "/abc")).status, 400);
  assert.equal((await fetch(url + "/999")).status, 404);
});

test("sửa việc", async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;
  const json = { "Content-Type": "application/json" };

  await fetch(url, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ title: "Học REST" }),
  });

  const patch = (path: string, body: unknown) =>
    fetch(url + path, {
      method: "PATCH",
      headers: json,
      body: JSON.stringify(body),
    });

  const res = await patch("/1", { done: true });
  assert.equal(res.status, 200);
  const task = await res.json();
  assert.equal(task.done, true);

  assert.equal((await patch("/1", { title: "" })).status, 400);
  assert.equal((await patch("/999", { done: true })).status, 404);
});
