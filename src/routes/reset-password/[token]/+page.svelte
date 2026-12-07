<script lang="ts">
	import '#lib/ui/ui.css';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Choose a new password | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>Choose a new password</h1>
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
			<p class="hint">At least 12 characters. A few unrelated words works well.</p>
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
		<button class="btn" type="submit">Change password</button>
	</form>
</main>
