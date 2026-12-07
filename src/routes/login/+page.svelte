<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/ui.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Sign in | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>North Mississippi Endurance</h1>
	<h2 style="margin-top:0">Member sign in</h2>

	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<form method="post">
		<div class="field">
			<label for="email">Email address</label>
			<input
				id="email"
				name="email"
				type="email"
				autocomplete="username"
				required
				value={form?.email ?? ''}
			/>
		</div>
		<div class="field">
			<label for="password">Password</label>
			<input
				id="password"
				name="password"
				type="password"
				autocomplete="current-password"
				required
			/>
		</div>
		<button class="btn" type="submit">Sign in</button>
	</form>
	<p><a href={resolve('/forgot-password')}>Forgot your password?</a></p>
	<p class="hint">
		Accounts are created by the club's administrators. If you do not have one, ask the site
		administrator or contact one of the NME board members.
	</p>
</main>
