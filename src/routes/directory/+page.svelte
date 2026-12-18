<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/profiles.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const initialsOf = (f: string, l: string) => ((f[0] ?? '') + (l[0] ?? '')).toUpperCase() || '?';
</script>

<svelte:head><title>Member directory | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>Member directory</h1>

	<form method="get" class="filters" role="search">
		<div class="field">
			<label for="q">Search by name</label>
			<input id="q" name="q" type="search" value={data.query.q} autocomplete="off" />
		</div>
		<div class="field">
			<label for="classification">Classification</label>
			<select id="classification" name="classification">
				<option value="">All</option>
				{#each data.classifications as c (c.key)}
					<option value={c.key} selected={data.query.classification === c.key}>{c.name}</option>
				{/each}
			</select>
		</div>
		<div class="field"><button class="btn" type="submit">Search</button></div>
	</form>
	{#if data.query.tooShort}<p class="error" role="alert">Type at least 2 letters to search.</p>{/if}

	<p class="hint" aria-live="polite">
		{data.total} member{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.cards.length === 0}
		<p>No members match. <a href={resolve('/directory')}>Clear the search</a></p>
	{:else}
		<ul class="cards">
			{#each data.cards as c (c.id)}
				<li class="person">
					{#if c.photoUrl}
						<img
							class="avatar-img"
							src={c.photoUrl}
							alt=""
							width="52"
							height="52"
							loading="lazy"
							referrerpolicy="no-referrer"
						/>
					{:else}
						<span class="avatar" aria-hidden="true">{initialsOf(c.firstName, c.lastName)}</span>
					{/if}
					<div>
						<h2>
							<a href={resolve('/directory/[id]', { id: c.id })}>{c.firstName} {c.lastName}</a>
						</h2>
						<p class="meta classification">
							{c.classificationName}
						</p>
						<p class="meta">
							{c.joinedLabel ? `Member since ${c.joinedLabel}` : ''}
						</p>
						{#if c.email}<p>{c.email}</p>{/if}
						{#if c.phone}<p>{c.phone}</p>{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="filters">
			<input type="hidden" name="q" value={data.query.q} />
			<input type="hidden" name="classification" value={data.query.classification} />
			{#if data.page > 1}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page - 1}
				>
					← Previous
				</button>{/if}
			{#if data.page < data.pages}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page + 1}
				>
					Next →
				</button>{/if}
		</form>
	{/if}
</main>
