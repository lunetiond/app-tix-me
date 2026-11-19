import { defineConfig } from '@playwright/test'

export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 30000,
    reporter: [['list']],
    use: {
        baseURL: 'http://localhost:4173',
        viewport: { width: 390, height: 844 },
        headless: true,
        acceptDownloads: true,
    },
    webServer: {
        command: 'npm run preview',
        port: 4173,
        reuseExistingServer: true,
        timeout: 30000,
    },
})