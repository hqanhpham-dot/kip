import type { MetadataRoute } from "next";

// Bản demo không cho lập chỉ mục: người thật vừa bị lừa cần tìm ngân hàng của họ, không phải trang mô phỏng.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
