// Bộ chấm bài thực hành. Chạy: node --test check-post.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.ts";

// app.ts bị lỗi giữa chừng thì in thêm gợi ý tiếng Việt
const hint = () => console.log("Gợi ý: app.ts bị lỗi khi xử lý request. Body sai JSON thì đặt readJson trong try/catch; mỗi nhánh return send(...)");
process.prependListener("uncaughtException", hint);
process.prependListener("unhandledRejection", hint);

// Mỗi request chờ tối đa 2 giây. Quá thời gian thường là do quên gọi res.end()
async function call(url: string, init?: RequestInit) {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(2000) });
    return { status: res.status, text: await res.text() };
  } catch {
    assert.fail("Server không trả lời trong 2 giây. Bạn quên send(...), hoặc code bị lỗi (body sai JSON mà chưa try/catch)?");
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    assert.fail(`Body phải là JSON, đang nhận "${text}". Hãy gửi bằng send(...)`);
  }
}

test("POST /tasks", async (t) => {
  const server = createApp().listen(0);
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const url = `http://localhost:${(server.address() as AddressInfo).port}/tasks`;
  const post = (body: string) => call(url, { method: "POST", headers: { "Content-Type": "application/json" }, body });
  const list = async () => parse((await call(url)).text);

  const first = await post(JSON.stringify({ title: "Một" }));
  assert.equal(first.status, 201, `thêm được việc thì trả 201, đang trả ${first.status}. Viết route POST dưới dòng đánh dấu trong app.ts (đã viết mà ra 400 thì xem đã await readJson chưa)`);
  assert.deepEqual(parse(first.text), { id: 1, title: "Một" }, "body trả về là việc vừa thêm: { id, title }, id đầu tiên là 1");

  const second = await post(JSON.stringify({ title: "  Hai  ", id: 99 }));
  assert.equal(second.status, 201, "việc thứ hai cũng phải trả 201");
  assert.deepEqual(parse(second.text), { id: 2, title: "Hai" }, "server tự đặt id (tăng dần), title lấy từ kết quả của NewTask (đã cắt khoảng trắng)");

  const saved = [{ id: 1, title: "Một" }, { id: 2, title: "Hai" }];
  assert.deepEqual(await list(), saved, "việc đã thêm phải có trong GET /tasks (nhớ tasks.push)");

  for (const bad of ['{"title":""}', '{"title":"   "}', '{"title":5}', "{}", "null"]) {
    const res = await post(bad);
    assert.equal(res.status, 400, `body ${bad} phải trả 400, đang trả ${res.status}. Kiểm bằng NewTask.safeParse`);
    assert.deepEqual(parse(res.text), { error: "title là bắt buộc" }, `body ${bad} phải trả { "error": "title là bắt buộc" }`);
  }

  for (const bad of ["abc", ""]) {
    const res = await post(bad);
    assert.equal(res.status, 400, `body "${bad}" không phải JSON, phải trả 400, đang trả ${res.status}. Đặt readJson trong try/catch`);
    assert.deepEqual(parse(res.text), { error: "Body không phải JSON hợp lệ" }, 'body không phải JSON thì trả { "error": "Body không phải JSON hợp lệ" }');
  }

  assert.deepEqual(await list(), saved, "dữ liệu sai thì không được thêm việc nào");

  const put = await call(url, { method: "PUT", body: JSON.stringify({ title: "Ba" }) });
  assert.equal(put.status, 404, "PUT /tasks phải trả 404: route này chỉ nhận method POST");
});
