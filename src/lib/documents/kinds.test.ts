import { describe, expect, it } from 'vitest';
import { MANAGE_PERMISSION, SECTION_FOR_KIND, manageableKinds } from './kinds';

describe('document kinds', () => {
	it('lets each manage permission cover only its own kinds', () => {
		expect(manageableKinds(new Set(['document.manage']))).toEqual(['bylaws', 'general']);
		expect(manageableKinds(new Set(['minutes.manage']))).toEqual(['minutes']);
		expect(manageableKinds(new Set(['financial.manage']))).toEqual(['financial']);
		expect(manageableKinds(new Set(['member.view_admin', 'event.manage']))).toEqual([]);
		expect(
			manageableKinds(new Set(['document.manage', 'financial.manage', 'minutes.manage']))
		).toHaveLength(4);
	});
	it('ties each kind to the section that gates viewing it', () => {
		expect(SECTION_FOR_KIND.minutes).toBe('board_minutes');
		expect(SECTION_FOR_KIND.financial).toBe('financial_statements');
		expect(SECTION_FOR_KIND.bylaws).toBe('club_documents');
		expect(SECTION_FOR_KIND.general).toBe('club_documents');
		expect(MANAGE_PERMISSION.bylaws).toBe(MANAGE_PERMISSION.general);
	});
});
