<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	// A refusal is not a fault: say what happened (Phase 10a). Anything unexpected keeps the general heading and its reference number.
	const heading = $derived(
		page.status === 404
			? 'Page not found'
			: page.status === 403
				? 'You do not have access'
				: page.status === 401
					? 'Please sign in'
					: 'Something went wrong'
	);
</script>

<svelte:head>
	<title>Error | North Mississippi Endurance</title>
</svelte:head>

<main>
	<h1>{heading}</h1>
	<p>{page.error?.message}</p>
	{#if page.error?.requestId}
		<p>Reference: <code>{page.error.requestId}</code></p>
	{/if}
	<p><a href={resolve('/')}>Back to the start</a></p>
</main>

<style>
	main {
		max-width: 32rem;
		margin: 4rem auto;
		padding: 0 1rem;
		font-family: system-ui, sans-serif;
		color: #1d2734;
	}
	a {
		color: #1b766e;
	}
</style>
