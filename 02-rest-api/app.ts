import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { z } from "zod";

type Task = { id: number; title: string; done: boolean };

// Khuôn của dữ liệu client được phép gửi lên
const NewTask = z.object({ title: z.string().trim().min(1) });

// Khuôn của id trên đường dẫn: số nguyên lớn hơn 0. Các route /tasks/:id dùng chung
const IdSchema = z.coerce.number().int().positive();

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// Gom body rồi đổi từ JSON thành giá trị. Body không phải JSON thì trả undefined
async function readJson(req: IncomingMessage): Promise<unknown> {
  // Body đến từng mảnh (stream), phải gom lại rồi mới đọc được
  let raw = "";
  req.setEncoding("utf8");
  for await (const chunk of req) raw += chunk;

  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function createApp() {
  // Lưu tạm trong RAM, tắt server là mất. Sau này sẽ thay bằng database.
  const tasks: Task[] = [];
  let nextId = 1;

  return createServer(async (req, res) => {
    const { method } = req;
    // req.url có thể kèm query string (?a=1), nên chỉ so phần pathname
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    // Cắt đường dẫn ở mỗi dấu "/": "/tasks/5" thành ["", "tasks", "5"]
    const parts = pathname.split("/");
    // Đúng dạng /tasks/<id>. "/tasks" hay "/tasks/1/abc" thì không khớp
    const isItem = parts.length === 3 && parts[1] === "tasks";

    if (method === "GET" && pathname === "/tasks") {
      return send(res, 200, tasks);
    }

    if (method === "POST" && pathname === "/tasks") {
      // Không bao giờ tin dữ liệu từ client. Body không phải JSON thì readJson trả undefined, Zod cũng báo lỗi
      const result = NewTask.safeParse(await readJson(req));
      if (!result.success) {
        return send(res, 400, { error: "title là bắt buộc" });
      }

      const task: Task = {
        id: nextId++,
        title: result.data.title,
        done: false,
      };
      tasks.push(task);
      return send(res, 201, task);
    }

    // Route DELETE: đã viết ở bài “Id trên đường dẫn”
    if (method === "DELETE" && isItem) {
      const rawId = parts[2];
      const id = IdSchema.safeParse(rawId);
      if (!id.success) {
        return send(res, 400, { error: "id không hợp lệ" });
      }

      const index = tasks.findIndex((task) => task.id === id.data);
      if (index === -1) {
        return send(res, 404, { error: "Không tìm thấy" });
      }

      tasks.splice(index, 1);
      res.writeHead(204);
      return res.end();
    }

    // Viết route GET /tasks/:id ở dưới dòng này

    // Viết route PATCH /tasks/:id ở dưới dòng này

    return send(res, 404, { error: "Không tìm thấy" });
  });
}
