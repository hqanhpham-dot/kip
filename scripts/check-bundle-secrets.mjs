// Quét bundle gửi xuống trình duyệt (.next/static) tìm khoá bí mật. Chạy sau `next build`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
// Mẫu của khoá thật (không phải chuỗi tiền tố mà thư viện supabase-js dùng để nhận diện khoá).
const patterns = [
  { name: "khoá bí mật Supabase", re: /sb_secret_[A-Za-z0-9_-]{16,}/ },
  { name: "tên biến khoá bí mật", re: /SUPABASE_SECRET_KEY/ },
  // JWT kiểu cũ có role service_role: phần payload base64 chứa "service_role" → "c2VydmljZV9yb2xl"
  { name: "JWT service_role", re: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*c2VydmljZV9yb2xl[A-Za-z0-9_-]*\./ },
];
const exact = process.env.SUPABASE_SECRET_KEY;

const hits = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|html|json|map)$/.test(f)) {
      const s = readFileSync(p, "utf8");
      for (const { name, re } of patterns) if (re.test(s)) hits.push(`${p}: ${name}`);
      if (exact && s.includes(exact)) hits.push(`${p}: <giá trị khoá bí mật>`);
    }
  }
};
walk(root);
if (hits.length) {
  console.error("Phát hiện chuỗi bí mật trong bundle trình duyệt:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("Bundle trình duyệt sạch: không có khoá bí mật.");
