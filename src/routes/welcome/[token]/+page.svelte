<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/ui.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Set your password | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	{#if data.valid}
		<h1>Welcome, {data.firstName}</h1>
		<p>Choose a password for your North Mississippi Endurance account.</p>
		{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
		<form method="post">
			<div class="field">
				<label for="password">New password</label>
				<input
					id="password"
					name="password"
					type="password"
					autocomplete="new-password"
					required
					minlength="12"
				/>
				<p class="hint">
					At least 12 characters. A few unrelated words works well. Spaces are fine.
				</p>
			</div>
			<div class="field">
				<label for="confirm">Type it again</label>
				<input
					id="confirm"
					name="confirm"
					type="password"
					autocomplete="new-password"
					required
					minlength="12"
				/>
			</div>
			<button class="btn" type="submit">Set password</button>
		</form>
	{:else}
		<h1>This link is not valid</h1>
		<p>
			It may have been used already, replaced by a newer one, or expired. Ask a site administrator
			to send you a new invitation.
		</p>
		<p><a href={resolve('/login')}>Go to sign in</a></p>
	{/if}
</main>
