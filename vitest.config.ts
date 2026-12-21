import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const alias = {
  "@": path.resolve(__dirname, "./src"),
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: ["src/lib/**/*.ts", "src/engine/led/**/*.ts"],
      exclude: ["src/lib/prisma.ts", "**/*.d.ts"],
      thresholds: {
        lines: 80,
        functions: 80,
        statements: 80,
        branches: 70,
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          fileParallelism: false,
          globalSetup: ["./tests/setup/db-global-setup.ts"],
          setupFiles: ["./tests/setup/integration-setup.ts"],
          env: {
            DATABASE_URL: "file:./test.db",
            ADMIN_SESSION_SECRET: "unit-test-session-secret-32-chars-min",
            ADMIN_GITHUB_LOGIN: "ilkay-alti",
            GITHUB_CLIENT_ID: "test-gh-client-id",
            GITHUB_CLIENT_SECRET: "test-gh-client-secret",
            NEXT_PUBLIC_SITE_URL: "http://localhost:3100",
          },
        },
      },
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["tests/ui/**/*.test.tsx"],
          setupFiles: ["./tests/setup/ui-setup.ts"],
        },
      },
    ],
  },
});
