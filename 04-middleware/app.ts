import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomUUID } from "node:crypto";
import { z } from "zod";

type Task = { id: number; title: string; done: boolean };

// Next: hàm gọi để cho request đi tiếp sang lớp sau. Phải await next() để chờ lớp sau chạy xong
type Next = () => Promise<void>;

// Middleware: lớp xử lý chạy trước route. Gọi next() thì request đi tiếp, không gọi thì dừng tại đây
type Middleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: Next,
) => void | Promise<void>;

// Handler: phần xử lý cuối cùng của route, đứng sau mọi middleware
type Handler = (
  req: IncomingMessage,
  res: ServerResponse,
) => void | Promise<void>;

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

// Lấy phần đường dẫn của request, bỏ query string. Ví dụ: "/tasks?done=1" thành "/tasks"
function getPathname(req: IncomingMessage): string {
  return new URL(req.url ?? "/", "http://localhost").pathname;
}

// run ghép các middleware với handler thành một handler mới. Ví dụ: run([logger], handler) chạy logger trước, rồi mới tới handler
function run(middlewares: Middleware[], handler: Handler): Handler {
  return async (req, res) => {
    // Chạy lớp thứ i. Hết lớp thì chạy handler. next của lớp thứ i chính là chạy lớp thứ i + 1
    async function step(i: number): Promise<void> {
      const middleware = middlewares[i];
      if (middleware === undefined) return handler(req, res);
      await middleware(req, res, () => step(i + 1));
    }
    await step(0);
  };
}

// Middleware mẫu: ghi một dòng log sau khi response được gửi. Ví dụ: "GET /tasks 200 3ms"
const logger: Middleware = async (req, res, next) => {
  const start = Date.now();
  // Status và thời gian chỉ biết sau khi response xong, nên ghi log trong sự kiện "finish"
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${getPathname(req)} ${res.statusCode} ${ms}ms`);
  });
  await next();
};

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

  // Viết requireAuth ở dưới dòng này

  // Toàn bộ route /tasks. Route không tự kiểm đăng nhập, việc đó để middleware đứng trước làm
  async function tasksRoutes(req: IncomingMessage, res: ServerResponse) {
    const { method } = req;
    const pathname = getPathname(req);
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
      res.end();
      return;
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

    return send(res, 404, { error: "Không tìm thấy" });
  }

  // Gắn requireAuth vào route /tasks ở dưới dòng này
  const handleTasks = run([logger], tasksRoutes);

  return createServer(async (req, res) => {
    const { method } = req;
    // req.url có thể kèm query string (?a=1), nên chỉ so phần pathname
    const pathname = getPathname(req);

    // Mọi đường dẫn bắt đầu bằng /tasks đi qua handleTasks (middleware rồi mới tới route)
    if (pathname === "/tasks" || pathname.startsWith("/tasks/")) {
      return handleTasks(req, res);
    }

    if (method === "POST" && pathname === "/login") {
      const LoginBody = z.object({
        username: z.string(),
        password: z.string(),
      });
      const body = LoginBody.safeParse(await readJson(req));
      if (!body.success) {
        return send(res, 400, { error: "Body không hợp lệ" });
      }

      const { username, password } = body.data;
      if (username !== USERNAME || password !== PASSWORD) {
        return send(res, 401, { error: "Sai tên hoặc mật khẩu" });
      }

      // Tạo session mới, rồi nhờ trình duyệt giữ session id trong cookie
      const sid = randomUUID();
      sessions.set(sid, username);
      const cookie = [`sid=${sid}`, "HttpOnly", "SameSite=Lax", "Path=/"].join(
        "; ",
      );
      return send(res, 200, { username }, { "Set-Cookie": cookie });
    }

    // Route GET /me: đã viết ở bài “Tôi là ai”
    if (method === "GET" && pathname === "/me") {
      const username = getSession(req);
      if (username === undefined) {
        return send(res, 401, { error: "Chưa đăng nhập" });
      }
      return send(res, 200, { username });
    }

    // Route POST /logout: đã viết ở bài “Đăng xuất”
    if (method === "POST" && pathname === "/logout") {
      const sid = parseCookies(req.headers.cookie).sid;
      if (sid !== undefined) {
        sessions.delete(sid);
      }

      // Max-Age=0 bảo trình duyệt xóa cookie ngay
      res.writeHead(204, {
        "Set-Cookie": [
          "sid=",
          "HttpOnly",
          "SameSite=Lax",
          "Path=/",
          "Max-Age=0",
        ].join("; "),
      });
      return res.end();
    }

    return send(res, 404, { error: "Không tìm thấy" });
  });
}
