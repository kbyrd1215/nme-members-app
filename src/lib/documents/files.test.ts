import { describe, expect, it } from 'vitest';
import {
	cleanFileName,
	contentDisposition,
	contentTypeForName,
	extensionOf,
	formatSize,
	signatureMatches
} from './files';

describe('file types', () => {
	it('allows only PDF, docx and xlsx, by extension', () => {
		expect(contentTypeForName('Minutes.PDF')).toBe('application/pdf');
		expect(contentTypeForName('a.docx')).toContain('wordprocessingml');
		expect(contentTypeForName('a.xlsx')).toContain('spreadsheetml');
		for (const bad of [
			'a.docm',
			'a.xlsm',
			'a.doc',
			'a.xls',
			'a.csv',
			'a.exe',
			'a.png',
			'a',
			'.pdf',
			'a.pdf.exe'
		])
			expect(contentTypeForName(bad), bad).toBeNull();
	});
	it('reads the extension after the last dot of the last path part', () => {
		expect(extensionOf('C:\\docs\\x.y\\file.PDF')).toBe('pdf');
		expect(extensionOf('noext')).toBe('');
	});
});

describe('signatures', () => {
	const bytes = (...n: number[]) => new Uint8Array(n);
	it('matches %PDF- for pdf and PK for docx and xlsx only', () => {
		expect(signatureMatches('pdf', bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31))).toBe(true);
		expect(signatureMatches('pdf', bytes(0x50, 0x4b, 3, 4))).toBe(false);
		expect(signatureMatches('docx', bytes(0x50, 0x4b, 3, 4))).toBe(true);
		expect(signatureMatches('xlsx', bytes(0x50, 0x4b, 3, 4))).toBe(true);
		expect(signatureMatches('docx', bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe(false);
		expect(signatureMatches('docx', bytes(0x50, 0x4b))).toBe(false);
		expect(signatureMatches('exe', bytes(0x4d, 0x5a))).toBe(false);
	});
});

describe('file names', () => {
	it('removes folders, quotes, control characters and special characters', () => {
		expect(cleanFileName('C:\\Users\\me\\Board "minutes".pdf')).toBe('Board minutes.pdf');
		expect(cleanFileName('../../etc/passwd.pdf')).toBe('passwd.pdf');
		expect(cleanFileName('a\u0000b\nc<d>.xlsx')).toBe('a b c d.xlsx');
	});
	it('keeps accents and shortens long names but keeps the extension', () => {
		expect(cleanFileName('Café – résumé.docx')).toBe('Café – résumé.docx');
		const long = cleanFileName(`${'x'.repeat(400)}.pdf`);
		expect(long.length).toBeLessThanOrEqual(150);
		expect(long.endsWith('.pdf')).toBe(true);
	});
	it('falls back to "document" when nothing is left', () => {
		expect(cleanFileName('...pdf')).toBe('document.pdf');
		expect(cleanFileName('"""')).toBe('document');
	});
});

describe('sizes', () => {
	it('formats sizes for people', () => {
		expect(formatSize(500)).toBe('500 bytes');
		expect(formatSize(2048)).toBe('2 KB');
		expect(formatSize(5 * 1024 * 1024)).toBe('5.0 MB');
	});
});

describe('content disposition', () => {
	it('gives an ASCII fallback and the full UTF-8 name', () => {
		expect(contentDisposition('Board minutes.pdf', false)).toBe(
			`attachment; filename="Board minutes.pdf"; filename*=UTF-8''Board%20minutes.pdf`
		);
		const accented = contentDisposition('Café (draft).pdf', true);
		expect(accented.startsWith('inline; filename="Caf_ (draft).pdf"')).toBe(true);
		expect(accented).toContain("filename*=UTF-8''Caf%C3%A9%20%28draft%29.pdf");
	});
	it('can never break out of the quoted name', () => {
		const d = contentDisposition('a"b\\c%d.pdf', false);
		expect(d.split('"').length).toBe(3);
	});
});
