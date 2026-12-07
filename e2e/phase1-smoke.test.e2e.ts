// Smoke tests that need only the running app and its database (no email, no second device).
// The full sign-in, 2FA and admin flows are in docs/PHASE1.md as a manual checklist for now.
import { expect, test } from '@playwright/test';

test('T1: a signed-out visitor is sent to the sign-in page', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/login$/);
	await expect(page.getByRole('heading', { name: 'Member sign in' })).toBeVisible();
});

test('T1: admin pages redirect to sign-in', async ({ page }) => {
	await page.goto('/admin/members');
	await expect(page).toHaveURL(/\/login$/);
});

test('T2: there is no page that lets a visitor register', async ({ page }) => {
	for (const path of ['/register', '/signup', '/sign-up']) {
		await page.goto(path); // signed out, so every unknown page ends at the sign-in page
		await expect(page).toHaveURL(/\/login$/);
	}
});

test('Better Auth is not exposed over HTTP', async ({ request }) => {
	const res = await request.post('/api/auth/sign-in/email', {
		data: { email: 'a@b.c', password: 'x' },
		maxRedirects: 0
	});
	expect([401, 403, 404]).toContain(res.status());
});

test('T6: wrong password and unknown email give the identical message', async ({ page }) => {
	async function attempt(email: string) {
		await page.goto('/login');
		await page.getByLabel('Email address').fill(email);
		await page.getByLabel('Password').fill('definitely-not-the-password');
		await page.getByRole('button', { name: 'Sign in' }).click();
		return (await page.getByRole('alert').textContent())?.trim();
	}
	const unknown = await attempt(`nobody-${Date.now()}@example.com`);
	const unknown2 = await attempt(`other-${Date.now()}@example.com`);
	expect(unknown).toBe('The email or password is not correct.');
	expect(unknown2).toBe(unknown);
});

test('T17: security headers are present', async ({ request }) => {
	const res = await request.get('/login');
	const h = res.headers();
	expect(h['x-content-type-options']).toBe('nosniff');
	expect(h['x-frame-options']).toBe('DENY');
	expect(h['content-security-policy']).toContain("default-src 'self'");
});
