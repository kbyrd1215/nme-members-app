<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/ui.css';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
	let useBackup = $state(false);
</script>

<svelte:head>
	<title>Enter your code | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>Enter your code</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<form method="post">
		<input type="hidden" name="mode" value={useBackup ? 'backup' : 'totp'} />
		<div class="field">
			<label for="code">
				{useBackup ? 'Backup code' : '6-digit code from your authenticator app'}
			</label>
			<input
				id="code"
				name="code"
				type="text"
				autocomplete="one-time-code"
				inputmode={useBackup ? 'text' : 'numeric'}
				required
				autocapitalize="off"
				spellcheck="false"
			/>
			{#if useBackup}<p class="hint">Each backup code works once.</p>{/if}
		</div>
		<button class="btn" type="submit">Verify</button>
	</form>
	<p>
		<button type="button" class="linklike" onclick={() => (useBackup = !useBackup)}>
			{useBackup ? 'Use my authenticator app instead' : 'Use a backup code instead'}
		</button>
	</p>
	<p><a href={resolve('/login')}>Start again</a></p>
</main>
