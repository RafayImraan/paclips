import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL: "postgresql://127.0.0.1:5432/paclips",
      AUTH_SECRET: "playwright-only-local-secret-not-for-production",
      AUTH_TRUST_HOST: "true",
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
      DB_ENVIRONMENT: "qa",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
