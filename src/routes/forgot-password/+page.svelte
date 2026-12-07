<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/ui.css';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Forgot password | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>Forgot your password?</h1>
	<p>
		Enter your email address. If it belongs to an active member, we will email a link that works for
		1 hour.
	</p>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<form method="post">
		<div class="field">
			<label for="email">Email address</label>
			<input id="email" name="email" type="email" autocomplete="username" required />
		</div>
		<button class="btn" type="submit">Send reset link</button>
	</form>
	<p><a href={resolve('/login')}>Back to sign in</a></p>
</main>
