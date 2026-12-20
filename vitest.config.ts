import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts", "infra/test/**/*.test.ts"],
    environment: "node",
  },
});
