import { createServer, type ServerResponse } from "node:http";

// Gửi response: status là mã số, body là dữ liệu (đổi thành JSON)
function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// Tạo server nhưng chưa mở cổng. server.ts và test sẽ gọi listen
export function createApp() {
  // Hàm bên trong chạy mỗi khi có một request đến
  return createServer((req, res) => {
    const { method } = req;
    // pathname là đường dẫn đã bỏ phần sau dấu ? (ví dụ ?a=1)
    const { pathname } = new URL(req.url ?? "/", "http://localhost");

    // Viết route GET /health ở dưới dòng này

    // Không route nào khớp thì trả 404
    return send(res, 404, { error: "Không tìm thấy" });
  });
}
