<script lang="ts">
	import { applyAction, enhance } from '$app/forms';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	type Setup = { qr: string; secret: string; backupCodes: string[] };
	// Kept in the browser between the two steps, so a wrong code does not throw the QR code away.
	let setup = $state<Setup | null>(null);
	let message = $state('');
	const shown = $derived(setup ?? (form && 'setup' in form ? (form.setup as Setup) : null));

	function track() {
		return async ({ result }: { result: Parameters<typeof applyAction>[0] }) => {
			if (result.type === 'success' && result.data && 'setup' in result.data) {
				setup = result.data.setup as Setup;
				message = '';
			} else if (result.type === 'failure') {
				// message = String(result.data?.message ?? 'Something went wrong.');
				const m: unknown = result.data?.message;
				message = typeof m === 'string' ? m : 'Something went wrong.';
			} else {
				await applyAction(result);
			}
		};
	}
</script>

<svelte:head>
	<title>Set up two-factor | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>Set up two-factor sign-in</h1>
	{#if data.required}<p class="notice" role="status">
			Two-factor sign-in is required for your account.
		</p>{/if}
	{#if message || form?.message}<p class="error" role="alert">{message || form?.message}</p>{/if}

	{#if !shown}
		<p>
			You will need an authenticator app on your phone, such as Google Authenticator, Microsoft
			Authenticator or Authy.
		</p>
		<form method="post" action="?/start" use:enhance={track}>
			<div class="field">
				<label for="pw">Confirm your password to begin</label>
				<input id="pw" name="password" type="password" autocomplete="current-password" required />
			</div>
			<button class="btn" type="submit">Continue</button>
		</form>
	{:else}
		<ol>
			<li>
				Scan this code with your authenticator app.
				<div>
					<img src={shown.qr} width="220" height="220" alt="QR code for your authenticator app" />
				</div>
				<p>Cannot scan? Type this key into the app instead: <code>{shown.secret}</code></p>
			</li>
			<li>
				Save these backup codes somewhere safe, such as a password manager. Each works once, and you
				will not see them again.
				<ul class="codes">
					{#each shown.backupCodes as c (c)}<li>{c}</li>{/each}
				</ul>
			</li>
			<li>
				Enter the 6-digit code the app shows now.
				<form method="post" action="?/confirm" use:enhance={track}>
					<div class="field">
						<label for="code">6-digit code</label>
						<input
							id="code"
							name="code"
							type="text"
							inputmode="numeric"
							autocomplete="one-time-code"
							required
						/>
					</div>
					<button class="btn" type="submit">Turn on two-factor</button>
				</form>
			</li>
		</ol>
	{/if}
</main>
