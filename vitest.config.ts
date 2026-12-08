import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

const behaviorModules = [
  "src/lib/env.ts",
  "src/lib/api/client.ts",
  "src/stores/session-store.ts",
  "src/lib/return-path.ts",
  "src/lib/stored-session.ts",
  "src/lib/list-query.ts",
  "src/lib/api/master-data.ts",
  "src/lib/api/stock.ts",
  "src/lib/adjustment-input.ts",
  "src/lib/api/inbound.ts",
  "src/lib/api/outbound.ts",
  "src/lib/sales-order-draft.ts",
  "src/lib/api/transfer.ts",
  "src/lib/transfer-draft.ts",
  "src/lib/api/dashboard.ts",
  "src/lib/dashboard-links.ts",
  "src/lib/api/audit.ts",
  "src/lib/audit-metadata.ts",
  "src/lib/navigation.ts",
  "src/lib/create-user.ts",
];

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: behaviorModules,
      thresholds: {
        lines: 80,
        branches: 80,
      },
    },
  },
});
