<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Home | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<h1>Welcome, {data.firstName}</h1>
	<p>You are signed in. The member dashboard and calendar arrive in later releases.</p>
	<ul>
		<li><a href={resolve('/notifications')}>Notifications</a></li>
		<li><a href={resolve('/profile')}>My profile</a></li>
		<li>
			<a href={resolve('/account/security')}>Account security: password and two-factor sign-in</a>
		</li>
		{#if data.canAdmin}<li><a href={resolve('/admin')}>Administration</a></li>{/if}
	</ul>
</main>
