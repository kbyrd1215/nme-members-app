// Reads a CSV file of quotes for the bulk-import script. Pure: no files, no database. Tested in csv.test.ts.
import { quoteKey, validateQuote, type ValidQuote } from './rules.js';

/** Standard CSV: commas, "double quotes" with "" for a quote mark, line breaks allowed inside quotes. A leading byte-order mark is ignored. */
export function parseCsv(input: string): string[][] {
	const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
	const rows: string[][] = [];
	let row: string[] = [];
	let field = '';
	let inQuotes = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (inQuotes) {
			if (ch === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i++;
				} else inQuotes = false;
			} else field += ch;
		} else if (ch === '"') inQuotes = true;
		else if (ch === ',') {
			row.push(field);
			field = '';
		} else if (ch === '\n' || ch === '\r') {
			if (ch === '\r' && text[i + 1] === '\n') i++;
			row.push(field);
			field = '';
			rows.push(row);
			row = [];
		} else field += ch;
	}
	if (field !== '' || row.length > 0) {
		row.push(field);
		rows.push(row);
	}
	return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export type ImportPlan = {
	valid: ValidQuote[];
	/** Rows that cannot be imported, with the row number in the file (the header is row 1). */
	rejected: { row: number; reason: string }[];
	duplicates: { row: number }[];
};

/** Expects a header row with a "text" column and an optional "author" column. `existing` holds quoteKey() of quotes already stored. */
export function planImport(
	csv: string,
	existing: ReadonlySet<string>
): ImportPlan | { error: string } {
	const rows = parseCsv(csv);
	if (rows.length === 0) return { error: 'The file is empty.' };
	const header = rows[0].map((h) => h.trim().toLowerCase());
	const textCol = header.indexOf('text');
	const authorCol = header.indexOf('author');
	if (textCol === -1)
		return {
			error: 'The first row must be a header with a column named "text" (and optionally "author").'
		};
	const plan: ImportPlan = { valid: [], rejected: [], duplicates: [] };
	const seen = new Set(existing);
	rows.slice(1).forEach((r, i) => {
		const row = i + 2;
		const v = validateQuote({
			text: r[textCol] ?? '',
			author: authorCol === -1 ? '' : (r[authorCol] ?? '')
		});
		if (!v.ok) {
			plan.rejected.push({ row, reason: v.message });
			return;
		}
		const key = quoteKey(v.value.text);
		if (seen.has(key)) {
			plan.duplicates.push({ row });
			return;
		}
		seen.add(key);
		plan.valid.push(v.value);
	});
	return plan;
}
