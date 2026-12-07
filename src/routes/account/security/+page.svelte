<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Account security | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>Account security</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if data.mustSetUp}
		<p class="error" role="alert">
			Two-factor sign-in is required for your account. <a
				href={resolve('/account/security/2fa-setup')}
			>
				Set it up now
			</a> to continue.
		</p>
	{/if}

	<section class="card" aria-labelledby="h-2fa">
		<h2 id="h-2fa" style="margin-top:0">Two-factor sign-in</h2>
		{#if data.twoFactorEnabled}
			<p>On. You enter a code from your authenticator app after your password.</p>
			{#if form?.section === '2fa' && form.message}<p class="error" role="alert">
					{form.message}
				</p>{/if}
			{#if form?.section === '2fa' && form.ok}<p class="notice" role="status">{form.ok}</p>{/if}
			{#if data.requiresTwoFactor}
				<p>It is required for your account, so it cannot be turned off.</p>
			{:else}
				<form method="post" action="?/disableTwoFactor">
					<div class="field">
						<label for="pw-off">Your password</label>
						<input
							id="pw-off"
							name="password"
							type="password"
							autocomplete="current-password"
							required
						/>
					</div>
					<button class="btn secondary" type="submit">Turn off two-factor</button>
				</form>
			{/if}

			<h3>Backup codes</h3>
			<p>Backup codes let you sign in if you lose your phone. Each works once.</p>
			{#if form?.section === 'codes' && form.message}<p class="error" role="alert">
					{form.message}
				</p>{/if}
			{#if form?.section === 'codes' && form.ok}
				<p class="notice" role="status">{form.ok}</p>
				<ul class="codes">
					{#each form.backupCodes ?? [] as c (c)}<li>{c}</li>{/each}
				</ul>
			{/if}
			<form method="post" action="?/newBackupCodes">
				<div class="field">
					<label for="pw-codes">Your password</label>
					<input
						id="pw-codes"
						name="password"
						type="password"
						autocomplete="current-password"
						required
					/>
				</div>
				<button class="btn secondary" type="submit">Make new backup codes</button>
			</form>
		{:else}
			<p>
				Off. {data.requiresTwoFactor
					? 'It is required for your account.'
					: 'It adds a second step that protects your account.'}
			</p>
			<a class="btn" href={resolve('/account/security/2fa-setup')}>Set up two-factor</a>
		{/if}
	</section>

	<section class="card" aria-labelledby="h-pw">
		<h2 id="h-pw" style="margin-top:0">Change password</h2>
		{#if form?.section === 'password' && form.message}<p class="error" role="alert">
				{form.message}
			</p>{/if}
		{#if form?.section === 'password' && form.ok}<p class="notice" role="status">{form.ok}</p>{/if}
		<form method="post" action="?/changePassword">
			<div class="field">
				<label for="cur">Current password</label>
				<input id="cur" name="current" type="password" autocomplete="current-password" required />
			</div>
			<div class="field">
				<label for="new">New password</label>
				<input
					id="new"
					name="password"
					type="password"
					autocomplete="new-password"
					required
					minlength="12"
				/>
				<p class="hint">At least 12 characters.</p>
			</div>
			<div class="field">
				<label for="conf">Type the new password again</label>
				<input
					id="conf"
					name="confirm"
					type="password"
					autocomplete="new-password"
					required
					minlength="12"
				/>
			</div>
			<button class="btn" type="submit">Change password</button>
		</form>
	</section>

	<section class="card" aria-labelledby="h-sess">
		<h2 id="h-sess" style="margin-top:0">Other devices</h2>
		{#if form?.section === 'sessions' && form.ok}<p class="notice" role="status">{form.ok}</p>{/if}
		<form method="post" action="?/signOutOthers">
			<button class="btn secondary" type="submit">Sign out all other devices</button>
		</form>
	</section>
</main>
