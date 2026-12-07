<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Error | North Mississippi Endurance</title>
</svelte:head>

<main>
	<h1>{page.status === 404 ? 'Page not found' : 'Something went wrong'}</h1>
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
