<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/profiles.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const m = $derived(data.me);
	const initials = $derived(((m.firstName[0] ?? '') + (m.lastName[0] ?? '')).toUpperCase() || '?');
	const who = (v: string) => (v === 'members' ? 'Visible to all members' : 'Only you');
	const onOff = (b: boolean) => (b ? 'Yes' : 'No');
</script>

<svelte:head><title>My profile | North Mississippi Endurance</title></svelte:head>

<main class="page">
	<h1>My profile</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	<div class="person">
		{#if m.photoUrl}
			<img
				class="avatar-img avatar-lg"
				src={m.photoUrl}
				alt=""
				width="96"
				height="96"
				referrerpolicy="no-referrer"
			/>
		{:else}
			<span class="avatar avatar-lg" aria-hidden="true">{initials}</span>
		{/if}
		<div>
			<h2>{m.firstName} {m.lastName}</h2>
			<p class="meta">
				{m.classificationName}{m.joinedLabel ? ` · Member since ${m.joinedLabel}` : ''}
			</p>
			<p class="who">
				Your name, classification and join date are always visible to other active members.
			</p>
		</div>
	</div>

	<section class="card" aria-labelledby="h-contact">
		<h2 id="h-contact" style="margin-top:0">Contact details</h2>
		<dl class="facts">
			<dt>Email</dt>
			<dd>{m.email} <span class="who">({who(m.show.email)})</span></dd>
			<dt>Phone</dt>
			<dd>{m.phone ?? 'Not set'} <span class="who">({who(m.show.phone)})</span></dd>
			<dt>Address</dt>
			<dd>
				{#if m.address.length}{#each m.address as line, i (i)}{line}<br />{/each}{:else}Not set{/if}
				<span class="who">({who(m.show.address)})</span>
			</dd>
			<dt>Links</dt>
			<dd>
				{#if m.social.length}
					{#each m.social as l, i (i)}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link, validated as https on save -->
						<a href={l.url} target="_blank" rel="noopener noreferrer nofollow">
							{l.label}<span class="visually-hidden"> (opens in a new tab)</span>
						</a><br />
					{/each}
				{:else}Not set{/if}
				<span class="who">({who(m.show.social)})</span>
			</dd>
		</dl>
	</section>

	<section class="card" aria-labelledby="h-optin">
		<h2 id="h-optin" style="margin-top:0">Club contact permissions</h2>
		<dl class="facts">
			<dt>Email</dt>
			<dd>{onOff(m.optIn.email)}</dd>
			<dt>Phone</dt>
			<dd>{onOff(m.optIn.phone)}</dd>
			<dt>Mail</dt>
			<dd>{onOff(m.optIn.mail)}</dd>
		</dl>
	</section>

	<p><a class="btn" href={resolve('/profile/edit')}>Edit profile</a></p>
</main>
