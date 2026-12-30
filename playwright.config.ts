import { defineConfig, devices } from "@playwright/test";

// What jsdom cannot show: a Content-Security-Policy being enforced, and layout.
// The specs load the built CDN files (`npm run build` first) through request
// routing, so no server is needed. Run: `npm run test:browser`.
export default defineConfig({
	testDir: "tests-browser",
	fullyParallel: true,
	reporter: "list",
	forbidOnly: !!process.env.CI,
	projects: [
		{ name: "chromium", use: { ...devices["Desktop Chrome"] } },
		{ name: "firefox", use: { ...devices["Desktop Firefox"] } },
		{ name: "webkit", use: { ...devices["Desktop Safari"] } },
	],
});
