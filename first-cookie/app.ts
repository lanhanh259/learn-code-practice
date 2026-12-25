import {
  createServer,
  type ServerResponse,
} from "node:http";

// Cho sẵn: gửi response dạng JSON. headers là header thêm, bỏ trống được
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

// Cho sẵn: đổi header Cookie thành object. "a=1; b=2" thành { a: "1", b: "2" }
function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  // Các cookie cách nhau bằng dấu ";", mỗi cookie có dạng tên=giá trị
  for (const part of (header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    cookies[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return cookies;
}

export function createApp() {
  return createServer((req, res) => {
    const { method } = req;
    // req.url có thể kèm query string (?a=1), nên chỉ so phần pathname
    const { pathname } = new URL(req.url ?? "/", "http://localhost");

    if (method === "GET" && pathname === "/hello") {
      // Viết code cookie ở dưới dòng này, thay cho dòng return có sẵn

      return send(res, 200, { message: "Xin chào" });
    }

    return send(res, 404, { error: "Không tìm thấy" });
  });
}
