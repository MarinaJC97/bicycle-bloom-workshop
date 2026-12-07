import { defineConfig, devices } from "@playwright/test";

// E2E sobre la app React real servida por el servidor de Lovable (puerto 8080) (sin mocks del flujo).
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.mjs/,
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:8080",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "movil-390", use: { ...devices["Pixel 5"], viewport: { width: 390, height: 844 } } },
    { name: "tablet-768", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 } } },
    { name: "escritorio-1365", use: { ...devices["Desktop Chrome"], viewport: { width: 1365, height: 860 } } },
  ],
  webServer: {
    command: "bun run dev",
    url: "http://localhost:8080",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
