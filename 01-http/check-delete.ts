// Bộ chấm bài thực hành. Chạy: node --test check-delete.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// Mỗi request chờ tối đa 2 giây. Quá thời gian thường là do quên gọi res.end()
async function call(url: string, init?: RequestInit) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(2000) });
  } catch {
    assert.fail("Server không trả lời trong 2 giây. Bạn quên gọi res.end() ở một nhánh nào đó?");
  }
}

test("DELETE /tasks/:id", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;
  const del = (id: string | number) => call(`${url}/${id}`, { method: "DELETE" });
  const list = async () => (await call(url))!.json();

  for (const title of ["Một", "Hai"]) {
    await call(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
  }

  // Chỉ method DELETE mới được xóa
  await call(`${url}/1`);
  await call(`${url}/1`, { method: "POST" });
  await call(`${url}/1`, { method: "PUT" });
  assert.equal((await list()).length, 2, "GET, POST hoặc PUT /tasks/1 không được xóa công việc");

  const long = (await del("1/abc"))!.status;
  assert.equal(long, 404, `DELETE /tasks/1/abc phải trả 404, đang trả ${long}: route chỉ nhận đúng /tasks/<id>`);
  assert.equal((await list()).length, 2, "DELETE /tasks/1/abc không được xóa công việc");

  const first = (await del(1))!.status;
  assert.equal(first, 204, `xóa được thì trả 204, đang trả ${first}. Ra 400 thì xem z.coerce, ra 404 thì xem chỗ viết route`);
  assert.deepEqual(await list(), [{ id: 2, title: "Hai" }], "chỉ xóa đúng công việc có id đó");

  assert.equal((await del(1))!.status, 404, "đã xóa rồi thì trả 404");
  assert.equal((await del(999))!.status, 404, "không tồn tại thì trả 404");

  for (const bad of ["abc", "0", "-1", "1.5"]) {
    assert.equal((await del(bad))!.status, 400, `id "${bad}" không hợp lệ thì trả 400`);
  }
  assert.equal((await list()).length, 1, "id không hợp lệ thì không được xóa gì");
});
