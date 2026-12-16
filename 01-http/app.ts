import { createServer, type ServerResponse } from "node:http";
import { z } from "zod";

// Khuôn của dữ liệu client được phép gửi lên
const NewTask = z.object({ title: z.string().trim().min(1) });

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

export function createApp() {
  // Lưu tạm trong RAM, tắt server là mất. Bước 2 sẽ thay bằng database.
  const tasks: { id: number; title: string }[] = [];
  let nextId = 1;

  return createServer(async (req, res) => {
    const { method } = req;
    // req.url có thể kèm query string (?a=1), nên chỉ so phần pathname
    const { pathname } = new URL(req.url ?? "/", "http://localhost");

    if (method === "GET" && pathname === "/tasks") {
      return send(res, 200, tasks);
    }

    if (method === "POST" && pathname === "/tasks") {
      // Body đến từng mảnh (stream), phải gom lại rồi mới đọc được
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) raw += chunk;

      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return send(res, 400, { error: "Body không phải JSON hợp lệ" });
      }

      // Không bao giờ tin dữ liệu từ client
      const result = NewTask.safeParse(json);
      if (!result.success) {
        return send(res, 400, { error: "title là bắt buộc" });
      }

      const task = { id: nextId++, title: result.data.title };
      tasks.push(task);
      return send(res, 201, task);
    }
    // Viết route DELETE ở dưới dòng này

    return send(res, 404, { error: "Không tìm thấy" });
  });
}
