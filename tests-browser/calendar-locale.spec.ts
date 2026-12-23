// Weekday names of the languages whose "short" form is long: each header stays
// inside its column, and the columns line up with the days below.
import { expect, test } from "@playwright/test";
import { openPage } from "./page";

for (const locale of ["en", "es", "pt-BR", "ar", "he", "ml", "th", "ta", "vi", "ja"]) {
	test(`${locale}: weekday headers fit their columns`, async ({ page }) => {
		await openPage(page);
		const cells = await page.evaluate((tag) => {
			// biome-ignore lint/suspicious/noExplicitAny: the CDN globals
			const { SibuUI: u, Sibu: s } = window as any;
			const root = document.getElementById("root") as HTMLElement;
			s.mount(() => u.Calendar({ locale: tag, defaultMonth: new Date(2026, 11, 1) }), root);
			const rows = document.querySelectorAll("[data-slot=calendar-grid] > div");
			return Array.from(rows[0].children, (cell, i) => {
				const range = document.createRange();
				range.selectNodeContents(cell.querySelector("[aria-hidden]") ?? cell);
				const box = cell.getBoundingClientRect();
				const day = rows[1].children[i].getBoundingClientRect();
				return {
					text: range.getBoundingClientRect().width,
					column: box.width,
					offset: Math.abs(box.left - day.left),
				};
			});
		}, locale);
		expect(cells).toHaveLength(7);
		for (const { text, column, offset } of cells) {
			expect(text).toBeGreaterThan(0);
			expect(text).toBeLessThanOrEqual(column);
			expect(offset).toBeLessThan(1);
		}
	});
}
