import { describe, expect, it } from 'vitest';
import {
	BODY_MAX,
	parseFilter,
	parsePage,
	TITLE_MAX,
	unreadBadge,
	unreadLabel,
	validateEdit,
	validateNotification
} from './rules';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const base = {
	title: 'Hello',
	body: 'Body text',
	mode: 'all',
	classificationIds: [] as string[],
	roleIds: [] as string[],
	memberIds: [] as string[]
};

describe('validateNotification', () => {
	it('accepts an all-members notification and ignores any ids sent with it', () => {
		const r = validateNotification({ ...base, memberIds: [A] });
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.memberIds).toEqual([]);
	});
	it('requires a title and a message, and trims them', () => {
		expect(validateNotification({ ...base, title: '   ' }).ok).toBe(false);
		expect(validateNotification({ ...base, body: '' }).ok).toBe(false);
		const r = validateNotification({
			...base,
			title: '  Run   tonight ',
			body: ' line1\r\nline2 '
		});
		expect(r.ok && r.value.title).toBe('Run tonight');
		expect(r.ok && r.value.body).toBe('line1\nline2');
	});
	it('enforces the length limits', () => {
		expect(validateNotification({ ...base, title: 'x'.repeat(TITLE_MAX + 1) }).ok).toBe(false);
		expect(validateNotification({ ...base, title: 'x'.repeat(TITLE_MAX) }).ok).toBe(true);
		expect(validateNotification({ ...base, body: 'x'.repeat(BODY_MAX + 1) }).ok).toBe(false);
	});
	it('refuses control characters but keeps line breaks and tabs', () => {
		expect(validateNotification({ ...base, body: 'a\u0000b' }).ok).toBe(false);
		expect(validateNotification({ ...base, body: 'a\tb\nc' }).ok).toBe(true);
	});
	it('needs at least one group for the groups mode', () => {
		expect(validateNotification({ ...base, mode: 'groups' }).ok).toBe(false);
		const r = validateNotification({
			...base,
			mode: 'groups',
			classificationIds: [A, A],
			roleIds: [B],
			memberIds: [B]
		});
		expect(r.ok && r.value.classificationIds).toEqual([A]);
		expect(r.ok && r.value.memberIds).toEqual([]);
	});
	it('needs at least one member for the members mode', () => {
		expect(validateNotification({ ...base, mode: 'members' }).ok).toBe(false);
		expect(validateNotification({ ...base, mode: 'members', memberIds: [A, B] }).ok).toBe(true);
	});
	it('refuses ids that are not ids, and unknown modes', () => {
		expect(validateNotification({ ...base, mode: 'members', memberIds: ['not-an-id'] }).ok).toBe(
			false
		);
		expect(validateNotification({ ...base, mode: 'everyone' }).ok).toBe(false);
	});
});

describe('validateEdit', () => {
	it('checks only the title and message', () => {
		expect(validateEdit({ title: 'T', body: 'B' }).ok).toBe(true);
		expect(validateEdit({ title: '', body: 'B' }).ok).toBe(false);
	});
});

describe('inbox helpers', () => {
	it('parses the filter and page defensively', () => {
		expect(parseFilter('unread')).toBe('unread');
		expect(parseFilter('x')).toBe('all');
		expect(parsePage('3')).toBe(3);
		expect(parsePage('-1')).toBe(1);
		expect(parsePage('abc')).toBe(1);
		expect(parsePage(null)).toBe(1);
	});
	it('words the header link for screen readers', () => {
		expect(unreadLabel(0)).toBe('Notifications, none unread');
		expect(unreadLabel(3)).toBe('Notifications, 3 unread');
		expect(unreadBadge(120)).toBe('99+');
		expect(unreadBadge(7)).toBe('7');
	});
});
