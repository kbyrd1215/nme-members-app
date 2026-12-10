<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatWhen } from '#lib/ui/format.js';
	import '#lib/ui/dashboard.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const excerpt = (s: string) => (s.length > 140 ? `${s.slice(0, 140).trimEnd()}…` : s);
</script>

<svelte:head>
	<title>Home | North Mississippi Endurance</title>
</svelte:head>

<main class="page wide">
	<h1>Welcome, {data.firstName}</h1>

	<div class={data.showSetup ? 'dash' : 'dash dash-single'}>
		{#if data.showSetup}
			<div class="dash-main">
				<section class="card" aria-labelledby="h-setup">
					<h2 id="h-setup" style="margin-top:0">Set up your profile</h2>
					<p>Take a minute to make the directory work for you:</p>
					<ul>
						<li>Add a photograph.</li>
						<li>
							Choose who can see your email, phone, address and social links. Everything is private
							until you change it.
						</li>
						<li>Choose your contact permissions. All are off until you turn them on.</li>
					</ul>
					<div class="row-actions">
						<a class="btn" href={resolve('/profile/edit')}>Open my profile settings</a>
						<form method="post" action="?/dismissSetup">
							<button class="btn secondary" type="submit">Dismiss</button>
						</form>
					</div>
				</section>
			</div>
		{/if}

		<div class="dash-side">
			<section class="card" aria-labelledby="h-notes">
				<h2 id="h-notes" style="margin-top:0">Notifications</h2>
				<p class="hint">
					{data.unread === 0 ? 'No unread notifications.' : `${data.unread} unread`}
				</p>
				{#if data.latest.length === 0}
					<p>Nothing yet.</p>
				{:else}
					<ul class="dash-notes">
						{#each data.latest as n (n.id)}
							<li>
								<strong>{n.title}</strong>
								{#if !n.read}<span class="badge">Unread</span>{/if}
								<span class="meta">{formatWhen(n.createdAt)} · From {n.sender}</span>
								<span class="dash-excerpt">{excerpt(n.body)}</span>
							</li>
						{/each}
					</ul>
				{/if}
				<p><a href={resolve('/notifications')}>All notifications</a></p>
			</section>

			<section class="card" aria-labelledby="h-short">
				<h2 id="h-short" style="margin-top:0">Shortcuts</h2>
				<ul class="dash-links">
					{#each data.shortcuts as s (s.href)}
						<li><a href={resolve(s.href)}>{s.label}</a></li>
					{/each}
				</ul>
			</section>

			{#if data.quote}
				<figure class="quote">
					<blockquote><p>{data.quote.text}</p></blockquote>
					{#if data.quote.author}<figcaption>~ {data.quote.author}</figcaption>{/if}
				</figure>
			{/if}
		</div>
	</div>
</main>
