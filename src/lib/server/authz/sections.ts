// Which URL prefixes belong to which section. hooks.server.ts refuses the request before any page code runs
// when the member cannot open the section (layer one). Every load and action also checks (layer two).
// Later phases must build their pages under these prefixes.
import { SECTIONS } from './seed-data.js';

export const SECTION_ROUTES: Record<(typeof SECTIONS)[number]['key'], readonly string[]> = {
	calendar: ['/calendar'],
	directory: ['/directory'],
	races: ['/races'],
	sponsors: ['/sponsors'],
	forum: ['/forum'],
	news_blog: ['/news'],
	club_documents: ['/documents'],
	board_minutes: ['/board/minutes'],
	financial_statements: ['/board/financial-statements']
};

/** Always allowed to a signed-in, active member and not configurable, so a settings mistake cannot lock everyone out. */
export const ALWAYS_ALLOWED_PREFIXES: readonly string[] = [
	'/account',
	'/logout',
	'/notifications',
	'/profile'
];

/** Returns the section a path belongs to, or null when the path is not part of any section. */
export function sectionForPath(path: string): string | null {
	for (const [key, prefixes] of Object.entries(SECTION_ROUTES)) {
		if (prefixes.some((p) => path === p || path.startsWith(p + '/'))) return key;
	}
	return null;
}
