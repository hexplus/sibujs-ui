import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";

const ROOT = resolve(import.meta.dirname, "..");
/**
 * The SibuJS package to test against: the installed one, or another build
 * (`SIBUJS_DIR=../sibujs npm run test:browser`) to check a runtime before it is
 * released.
 */
const SIBUJS = resolve(ROOT, process.env.SIBUJS_DIR ?? "node_modules/sibujs");

const FILES: Record<string, [string, string]> = {
	"/sibujs.js": ["text/javascript", resolve(SIBUJS, "dist/cdn.global.js")],
	"/ui.js": ["text/javascript", resolve(ROOT, "dist/cdn.global.js")],
	"/ui.css": ["text/css", resolve(ROOT, "dist/sibujs-ui.css")],
};

const HTML = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="style-src 'self'">
<link rel="stylesheet" href="/ui.css"><div id="root"></div>
<script src="/sibujs.js"></script><script src="/ui.js"></script>`;

/** Open a page with the CDN builds, served under `style-src 'self'`. */
export async function openPage(page: Page): Promise<void> {
	await page.route("http://sibujs-ui.test/**", (route) => {
		const file = FILES[new URL(route.request().url()).pathname];
		return file
			? route.fulfill({ contentType: file[0], body: readFileSync(file[1]) })
			: route.fulfill({ contentType: "text/html", body: HTML });
	});
	await page.goto("http://sibujs-ui.test/");
}
