// Browser-safe helpers for the member document pages (Phase 6b).
export const PDF_TYPE = 'application/pdf';

/** Only PDFs can be opened in the browser; Word and Excel files are always downloaded. */
export const canViewInBrowser = (contentType: string): boolean => contentType === PDF_TYPE;

/** Groups items (already sorted newest first) by the year of their date, keeping the order. */
export function groupByYear<T extends { documentDate: string }>(
	items: readonly T[]
): { year: string; items: T[] }[] {
	const groups: { year: string; items: T[] }[] = [];
	for (const item of items) {
		const year = item.documentDate.slice(0, 4);
		const last = groups[groups.length - 1];
		if (last && last.year === year) last.items.push(item);
		else groups.push({ year, items: [item] });
	}
	return groups;
}

/** The query string the download routes accept to open a PDF in the browser instead of saving it. */
export const VIEW_QUERY = '?view=1';
