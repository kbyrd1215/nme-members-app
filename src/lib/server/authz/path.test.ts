import { describe, expect, it } from 'vitest';
import { routingPath } from './path';
import { sectionForPath } from './sections';

describe('routingPath', () => {
	it('decodes percent-encoded letters the way the router does', () => {
		expect(routingPath('/%66orum')).toBe('/forum');
		expect(routingPath('/%61dmin/members')).toBe('/admin/members');
		expect(routingPath('/board/%6Dinutes')).toBe('/board/minutes');
	});
	it('leaves an encoded slash and an encoded percent sign alone', () => {
		expect(routingPath('/login%2F..%2Fadmin')).toBe('/login%2F..%2Fadmin');
		expect(routingPath('/%2561dmin')).toBe('/%2561dmin');
	});
	it('collapses repeated slashes', () => {
		expect(routingPath('//forum///t/1')).toBe('/forum/t/1');
	});
	it('keeps the raw text when the encoding is malformed', () => {
		expect(routingPath('/%E0%A4%A')).toBe('/%E0%A4%A');
	});
	it('makes the section check see an encoded address (layer one)', () => {
		expect(sectionForPath('/%66orum')).toBeNull();
		expect(sectionForPath(routingPath('/%66orum'))).toBe('forum');
		expect(sectionForPath(routingPath('/%6Eews/a/1'))).toBe('news_blog');
	});
	it('leaves ordinary paths unchanged', () => {
		for (const p of ['/', '/forum', '/forum/t/123', '/api/health', '/news/blog'])
			expect(routingPath(p)).toBe(p);
	});
});
