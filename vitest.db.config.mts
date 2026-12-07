import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Test cơ sở dữ liệu: cần Postgres (cục bộ hoặc service trong CI). Xem docs/testing.md.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["supabase/tests/**/*.test.ts"],
    globalSetup: ["supabase/tests/global-setup.ts"],
    fileParallelism: false,
    environment: "node",
  },
});
