// Password rules (P-04 and the security design): at least 12 characters, no composition rules,
// refuse well-known passwords. Pure, so it is unit tested.

export const MIN_LENGTH = 12;
export const MAX_LENGTH = 128;

// Long-enough passwords that are still on every cracking list, plus club-specific words.
const COMMON = [
	'passwordpassword',
	'password1234',
	'password12345',
	'password123456',
	'qwertyuiop12',
	'qwertyuiopas',
	'qwerty123456',
	'qwertyqwerty',
	'1234567890123',
	'123456789012',
	'1234567890ab',
	'abcdefghijkl',
	'iloveyou1234',
	'iloveyouiloveyou',
	'letmein12345',
	'letmeinletmein',
	'welcome12345',
	'welcomewelcome',
	'administrator',
	'changeme1234',
	'changemechangeme',
	'trustno1trustno1',
	'footballfootball',
	'baseballbaseball',
	'monkeymonkey12',
	'dragondragon12',
	'sunshine1234',
	'princess1234',
	'superman1234',
	'internet12345',
	'123123123123',
	'111111111111',
	'000000000000',
	'aaaaaaaaaaaa',
	'zxcvbnmzxcvb',
	'asdfghjklasdf'
];

const CLUB_WORDS = ['northmississippiendurance', 'nmendurance', 'nmerunning', 'northmsendurance'];

function normalise(s: string): string {
	return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function validatePassword(password: string, context: { email?: string } = {}): string[] {
	const problems: string[] = [];
	if (password.length < MIN_LENGTH) problems.push(`Use at least ${MIN_LENGTH} characters.`);
	if (password.length > MAX_LENGTH) problems.push(`Use no more than ${MAX_LENGTH} characters.`);
	if (problems.length > 0) return problems;

	const n = normalise(password);
	if (new Set(password).size < 4)
		problems.push('That password repeats too few different characters.');
	if (COMMON.some((c) => n === c || n.startsWith(c)) || CLUB_WORDS.some((w) => n.includes(w))) {
		problems.push('That password is too common or too easy to guess. Try a few unrelated words.');
	}
	const local = context.email ? normalise(context.email.split('@')[0] ?? '') : '';
	if (local.length >= 4 && n.includes(local))
		problems.push('Do not include your email address in your password.');
	return problems;
}
