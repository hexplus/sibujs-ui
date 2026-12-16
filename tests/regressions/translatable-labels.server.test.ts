// @vitest-environment node
// ============================================================================
// Translatable built-in text on the built-in server DOM (no jsdom, no window)
// ============================================================================
//
// The browser and adopt-hydration side is in translatable-labels.test.ts.
// Here: the server markup carries the English default, a string label, and a
// getter label's current value.
// `renderToStringAsync` and the server DOM arrived in SibuJS 4.14, so the CI
// compatibility jobs that install an older SibuJS skip this file.

import { signal } from "sibujs";
import * as ssr from "sibujs/ssr";
import { describe, expect, it } from "vitest";
import {
	Breadcrumb,
	BreadcrumbEllipsis,
	Calendar,
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	CommandDialog,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogTitle,
	Input,
	Pagination,
	PaginationEllipsis,
	PaginationNext,
	PaginationPrevious,
	Sheet,
	SheetContent,
	Sidebar,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
	Spinner,
} from "../../src/index";

const hasServerDom = typeof ssr.renderToStringAsync === "function";

async function serverRender(build: () => Node): Promise<string> {
	const { html } = await ssr.renderToStringAsync(build, { marker: "none" });
	return html;
}

const [lang] = signal<"en" | "es">("es");
const t = (en: string, es: string) => () => (lang() === "es" ? es : en);

describe.skipIf(!hasServerDom)("translatable text on the server DOM", () => {
	it("runs without a browser DOM", () => {
		expect(typeof window).toBe("undefined");
	});

	it("keeps every English default", async () => {
		const html = await serverRender(() =>
			SidebarProvider([
				Sidebar("Nav"),
				SidebarTrigger(),
				SidebarRail(),
				Spinner(),
				Breadcrumb([BreadcrumbEllipsis()]),
				Pagination([PaginationPrevious(), PaginationEllipsis(), PaginationNext()]),
				Carousel([
					CarouselContent([CarouselItem("1")]),
					CarouselPrevious(),
					CarouselNext(),
				]),
				Dialog([DialogContent([DialogTitle("T"), DialogFooter({ showCloseButton: true }, [])])]),
				Sheet([SheetContent("Body")]),
				CommandDialog(),
				Combobox([ComboboxInput(), ComboboxContent([ComboboxList([])])]),
				Input({ type: "number" }),
				Calendar({ defaultMonth: new Date(2026, 0, 1) }),
			]),
		);
		for (const english of [
			'aria-label="Loading"',
			">Toggle Sidebar<",
			'aria-label="Toggle Sidebar"',
			'title="Toggle Sidebar"',
			">Sidebar<",
			">Displays the mobile sidebar.<",
			'aria-label="breadcrumb"',
			">More<",
			'aria-label="pagination"',
			'aria-label="Go to previous page"',
			">Previous<",
			'aria-label="Go to next page"',
			">Next<",
			">More pages<",
			'aria-roledescription="carousel"',
			'aria-roledescription="slide"',
			">Previous slide<",
			">Next slide<",
			">Close<",
			">Command Palette<",
			">Search for a command to run...<",
			'placeholder="Search..."',
			'aria-label="Increase"',
			'aria-label="Decrease"',
			">Su<",
		])
			expect(html).toContain(english);
		// Controls that had no name still have none unless one is given.
		expect(html).not.toMatch(/data-slot="calendar-nav-prev"[^>]*aria-label/);
		expect(html).not.toMatch(/data-slot="combobox-chip-remove"[^>]*aria-label/);
	});

	it("renders string and getter labels", async () => {
		const html = await serverRender(() =>
			SidebarProvider([
				Sidebar({ mobileTitle: t("Sidebar", "Barra"), mobileDescription: "Menú móvil" }, "Nav"),
				SidebarTrigger({ label: t("Toggle", "Alternar barra") }),
				SidebarRail({ label: "Riel" }),
				Spinner({ label: t("Loading", "Cargando") }),
				Breadcrumb({ "aria-label": t("breadcrumb", "migas") }, [
					BreadcrumbEllipsis({ label: t("More", "Más") }),
				]),
				Pagination({ "aria-label": "paginación" }, [
					PaginationPrevious({ label: t("Previous", "Anterior"), "aria-label": "Ir a la página anterior" }),
					PaginationEllipsis({ label: "Más páginas" }),
					PaginationNext({ label: t("Next", "Siguiente") }),
				]),
				Carousel({ "aria-roledescription": t("carousel", "carrusel") }, [
					CarouselContent([CarouselItem({ "aria-roledescription": "diapositiva" }, "1")]),
					CarouselPrevious({ label: t("Previous slide", "Diapositiva anterior") }),
					CarouselNext({ label: "Diapositiva siguiente" }),
				]),
				Dialog([
					DialogContent({ closeLabel: t("Close", "Cerrar diálogo") }, [
						DialogTitle("T"),
						DialogFooter({ showCloseButton: true, closeLabel: "Cerrar pie" }, []),
					]),
				]),
				Sheet([SheetContent({ closeLabel: t("Close", "Cerrar panel") }, "Body")]),
				CommandDialog({ title: t("Command Palette", "Comandos"), description: "Busca un comando", closeLabel: "Cerrar comandos" }),
				Combobox({ defaultValue: "a" }, [
					ComboboxInput({
						placeholder: t("Search...", "Buscar..."),
						triggerLabel: t("Open", "Abrir lista"),
						showClear: true,
						clearLabel: "Borrar",
					}),
					ComboboxContent([ComboboxList([ComboboxItem({ value: "a" }, "A")])]),
				]),
				Combobox({ multiple: true }, [
					ComboboxChips([
						ComboboxChip({ value: "z", removeLabel: t("Remove", "Quitar Z") }, "Z"),
						ComboboxChipsInput({ placeholder: t("Add", "Añadir") }),
					]),
					ComboboxContent([ComboboxList([])]),
				]),
				Input({ type: "number", increaseLabel: t("Increase", "Subir"), decreaseLabel: "Bajar" }),
				Calendar({
					defaultMonth: new Date(2026, 0, 1),
					captionLayout: "dropdown",
					weekdayLabels: () => ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"],
					monthLabels: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
					previousMonthLabel: t("Previous month", "Mes anterior"),
					nextMonthLabel: "Mes siguiente",
				}),
			]),
		);
		for (const translated of [
			">Barra<",
			">Menú móvil<",
			">Alternar barra<",
			'aria-label="Riel"',
			'title="Riel"',
			'aria-label="Cargando"',
			'aria-label="migas"',
			">Más<",
			'aria-label="paginación"',
			'aria-label="Ir a la página anterior"',
			">Anterior<",
			">Más páginas<",
			">Siguiente<",
			'aria-roledescription="carrusel"',
			'aria-roledescription="diapositiva"',
			">Diapositiva anterior<",
			">Diapositiva siguiente<",
			">Cerrar diálogo<",
			">Cerrar pie<",
			">Cerrar panel<",
			">Comandos<",
			">Busca un comando<",
			">Cerrar comandos<",
			'placeholder="Buscar..."',
			'aria-label="Abrir lista"',
			'aria-label="Borrar"',
			'aria-label="Quitar Z"',
			'placeholder="Añadir"',
			'aria-label="Subir"',
			'aria-label="Bajar"',
			">Lu<",
			">ene<",
			'aria-label="Mes anterior"',
			'aria-label="Mes siguiente"',
		])
			expect(html).toContain(translated);
		for (const english of [
			"Toggle Sidebar",
			"Loading",
			"Displays the mobile sidebar.",
			"Go to previous page",
			"Previous slide",
			"Next slide",
			"Command Palette",
			"Search...",
			'"Increase"',
			'"Decrease"',
			">Su<",
			">Jan<",
		])
			expect(html).not.toContain(english);
	});
});
