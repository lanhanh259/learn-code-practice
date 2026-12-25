import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { z } from "zod";

// Khuôn của dữ liệu client được phép gửi lên: object có title
const NewTask = z.object({ title: z.string().trim().min(1) });

// Gửi response: status là mã số, body là dữ liệu (đổi thành JSON)
function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// Body đến từng mảnh. Hàm này gom lại rồi đọc JSON.
// Body không phải JSON thì hàm báo lỗi (bắt bằng try/catch).
async function readJson(req: IncomingMessage): Promise<unknown> {
  let raw = "";
  req.setEncoding("utf8");
  for await (const chunk of req) raw += chunk;
  return JSON.parse(raw);
}

export function createApp() {
  // Danh sách việc, lưu trong bộ nhớ: tắt server là mất
  const tasks: { id: number; title: string }[] = [];
  let nextId = 1; // id của việc sẽ thêm tiếp theo

  return createServer(async (req, res) => {
    const { method } = req;
    // pathname là đường dẫn đã bỏ phần sau dấu ? (ví dụ ?a=1)
    const { pathname } = new URL(req.url ?? "/", "http://localhost");

    if (method === "GET" && pathname === "/tasks") {
      return send(res, 200, tasks);
    }

    // Viết route POST /tasks ở dưới dòng này

    return send(res, 404, { error: "Không tìm thấy" });
  });
}
