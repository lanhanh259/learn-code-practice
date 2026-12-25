import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomUUID } from "node:crypto";
import { z } from "zod";

type Task = { id: number; title: string; done: boolean };

// Tài khoản mẫu duy nhất của bài này. Sau này sẽ thay bằng database
const USERNAME = "an";
const PASSWORD = "123456";

// Khuôn của dữ liệu client được phép gửi lên
const NewTask = z.object({ title: z.string().trim().min(1) });

// Khuôn của id trên đường dẫn: số nguyên lớn hơn 0. Các route /tasks/:id dùng chung
const IdSchema = z.coerce.number().int().positive();

// Gửi response dạng JSON. headers là phần thêm (ví dụ Set-Cookie), có thể bỏ trống
function send(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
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

// Đổi header Cookie thành object. Ví dụ: "sid=abc; theme=dark" thành { sid: "abc", theme: "dark" }
function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  // Mỗi cookie cách nhau bằng "; ", mỗi cookie có dạng tên=giá trị
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    cookies[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return cookies;
}

export function createApp() {
  // Lưu tạm trong RAM, tắt server là mất. Sau này sẽ thay bằng database.
  const tasks: Task[] = [];
  let nextId = 1;

  // Mỗi phiên đăng nhập: session id (chuỗi ngẫu nhiên) trỏ tới tên người dùng
  const sessions = new Map<string, string>();

  // Tìm xem request đang là của ai. Ví dụ: Cookie "sid=abc" mà sessions có abc → "an", không có thì undefined
  function getSession(req: IncomingMessage): string | undefined {
    const sid = parseCookies(req.headers.cookie).sid;
    return sid === undefined ? undefined : sessions.get(sid);
  }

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

    // Route GET một việc: đã viết ở bài “REST API”
    if (method === "GET" && isItem) {
      const rawId = parts[2];
      const id = IdSchema.safeParse(rawId);
      if (!id.success) {
        return send(res, 400, { error: "id không hợp lệ" });
      }

      const task = tasks.find((task) => task.id === id.data);
      if (!task) {
        return send(res, 404, { error: "Không tìm thấy" });
      }

      return send(res, 200, task);
    }

    // Route PATCH: đã viết ở bài “PATCH”
    if (method === "PATCH" && isItem) {
      const rawId = parts[2];
      const id = IdSchema.safeParse(rawId);
      if (!id.success) {
        return send(res, 400, { error: "id không hợp lệ" });
      }

      const task = tasks.find((task) => task.id === id.data);
      if (!task) {
        return send(res, 404, { error: "Không tìm thấy" });
      }

      // Cả hai trường đều không bắt buộc: client chỉ gửi trường muốn sửa
      const PatchTask = z.object({
        title: z.string().trim().min(1).optional(),
        done: z.boolean().optional(),
      });
      const body = PatchTask.safeParse(await readJson(req));
      if (!body.success) {
        return send(res, 400, { error: "Body không hợp lệ" });
      }

      if (body.data.title !== undefined) {
        task.title = body.data.title;
      }
      if (body.data.done !== undefined) {
        task.done = body.data.done;
      }
      return send(res, 200, task);
    }

    // Viết route POST /login ở dưới dòng này

    // Viết route GET /me ở dưới dòng này

    // Viết route POST /logout ở dưới dòng này

    return send(res, 404, { error: "Không tìm thấy" });
  });
}
