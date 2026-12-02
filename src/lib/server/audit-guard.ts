// Rejects audit detail that looks like it contains a secret (REQ-SEC-010, test T16).
// Keys are converted from camelCase to snake_case before matching.
const SECRET_KEY =
	/(^|_)(password|passwd|pwd|token|secret|otp|totp|backup_codes?|authorization|cookie)s?($|_)/;

function toSnake(key: string): string {
	return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

export function assertSafeDetail(value: unknown, path = 'detail'): void {
	if (Array.isArray(value)) {
		value.forEach((v, i) => assertSafeDetail(v, `${path}[${i}]`));
		return;
	}
	if (value && typeof value === 'object') {
		for (const [key, v] of Object.entries(value)) {
			if (SECRET_KEY.test(toSnake(key))) {
				throw new Error(`Audit detail must not contain secrets: ${path}.${key}`);
			}
			assertSafeDetail(v, `${path}.${key}`);
		}
	}
}
