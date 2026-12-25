# learn-code-practice

Code thực hành của trang học. Các thư mục xếp theo thứ tự học.

| Thư mục | Bài |
|---|---|
| `first-test/` | Test đầu tiên |
| `node-server/` | Server đầu tiên; Test API |
| `zod-input/` | Zod |
| `post-task/` | Nhận dữ liệu từ client |
| `01-http/` | Id trên đường dẫn |
| `02-rest-api/` | REST API; PATCH |
| `first-cookie/` | Cookie; `HttpOnly`; `SameSite` |
| `03-cookie-session/` | Session và đăng nhập; "Tôi là ai"; Đăng xuất |
| `04-middleware/` | Middleware |

## Lấy code

Cần Node.js 24.15 trở lên, hoặc 26.

```bash
git clone https://github.com/lanhanh259/learn-code-practice.git
```

Khi có bài mới, gõ trong thư mục `learn-code-practice`:

```bash
git pull
```

## Chạy một bài

Gõ trong thư mục `learn-code-practice`. Thay `first-test` bằng thư mục của bài đang học:

```bash
cd first-test
npm install
npm test
```

Bài có bộ chấm (file `check-….ts`) thì chấm bằng lệnh ghi trong bài, ví dụ trong thư mục `first-cookie`:

```bash
node --test check-cookie.ts
```
