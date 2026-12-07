// Quét bundle gửi xuống trình duyệt (.next/static) tìm khoá bí mật. Chạy sau `next build`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
const needles = ["sb_secret_", "SUPABASE_SECRET_KEY", "service_role"];
if (process.env.SUPABASE_SECRET_KEY) needles.push(process.env.SUPABASE_SECRET_KEY);

const hits = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|html|json|map)$/.test(f)) {
      const s = readFileSync(p, "utf8");
      for (const n of needles) if (s.includes(n)) hits.push(`${p}: ${n === process.env.SUPABASE_SECRET_KEY ? "<giá trị khoá bí mật>" : n}`);
    }
  }
};
walk(root);
if (hits.length) {
  console.error("Phát hiện chuỗi bí mật trong bundle trình duyệt:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("Bundle trình duyệt sạch: không có khoá bí mật.");
