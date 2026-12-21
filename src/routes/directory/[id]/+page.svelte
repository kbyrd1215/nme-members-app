<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/profiles.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const c = $derived(data.card);
	const initials = $derived(((c.firstName[0] ?? '') + (c.lastName[0] ?? '')).toUpperCase() || '?');
</script>

<svelte:head><title>{c.firstName} {c.lastName} | Member directory</title></svelte:head>

<main class="page">
	<p><a href={resolve('/directory')}>← Member directory</a></p>
	<div class="person">
		{#if c.photoUrl}
			<img
				class="avatar-img avatar-lg"
				src={c.photoUrl}
				alt=""
				width="96"
				height="96"
				referrerpolicy="no-referrer"
			/>
		{:else}
			<span class="avatar avatar-lg" aria-hidden="true">{initials}</span>
		{/if}
		<div>
			<h1 style="margin:0">{c.firstName} {c.lastName}</h1>
			<p class="meta">
				{c.classificationName}{c.joinedLabel ? ` · Member since ${c.joinedLabel}` : ''}
			</p>
		</div>
	</div>

	{#if c.email || c.phone || c.address || c.social}
		<dl class="facts">
			{#if c.email}<dt>Email</dt>
				<dd>{c.email}</dd>{/if}
			{#if c.phone}<dt>Phone</dt>
				<dd>{c.phone}</dd>{/if}
			{#if c.address}<dt>Address</dt>
				<dd>
					{#each c.address as line, i (i)}{line}<br />{/each}
				</dd>{/if}
			{#if c.social}
				<dt>Links</dt>
				<dd>
					{#each c.social as l, i (i)}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link, validated as https on save -->
						<a href={l.url} target="_blank" rel="noopener noreferrer nofollow">
							{l.label}<span class="visually-hidden"> (opens in a new tab)</span>
						</a><br />
					{/each}
				</dd>
			{/if}
		</dl>
	{:else}
		<p class="hint">This member has not shared contact details.</p>
	{/if}
	{#if data.raceHistory !== null}
		<form method="get" action={resolve('/races')}>
			<input type="hidden" name="view" value="completed" /><input
				type="hidden"
				name="member"
				value={data.memberId}
			/>
			<button class="btn secondary" type="submit">Race history ({data.raceHistory})</button>
		</form>
	{/if}
	{#if c.self}<p>
			<a class="btn secondary" href={resolve('/profile')}>This is you. Open your profile</a>
		</p>{/if}
</main>

<style>
	/** my add */
	.person {
		box-shadow: none;
	}
</style>
