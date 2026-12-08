<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const c = $derived(data.classification);
	const open = $derived(new Set(c.sectionKeys));
</script>

<svelte:head><title>{c.name} | Classifications</title></svelte:head>

<main class="page">
	<p><a href={resolve('/admin/classifications')}>← Classifications</a></p>
	<h1>
		{c.name}
		{#if c.retiredAt}<span class="badge">retired</span>{/if}
	</h1>
	<p>{c.memberCount} member{c.memberCount === 1 ? '' : 's'} hold this classification.</p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<section class="card" aria-labelledby="h-det">
		<h2 id="h-det" style="margin-top:0">Details</h2>
		<form method="post" action="?/details">
			<div class="field">
				<label for="name">Name</label><input
					id="name"
					name="name"
					type="text"
					required
					value={c.name}
				/>
			</div>
			<div class="field">
				<label for="desc">Description</label><input
					id="desc"
					name="description"
					type="text"
					value={c.description}
				/>
			</div>
			<div class="field">
				<label>
					<input type="checkbox" name="requires2fa" checked={c.requires2fa} /> Members with this classification
					must use two-factor sign-in
				</label>
				<p class="hint">
					Turning this on sends the {c.memberCount} member{c.memberCount === 1 ? '' : 's'} to two-factor
					setup on their next click.
				</p>
			</div>
			{#if c.memberCount > 0}
				<div class="field">
					<label>
						<input type="checkbox" name="confirmed" /> I understand a change to the two-factor
						setting affects {c.memberCount} member{c.memberCount === 1 ? '' : 's'}
					</label>
				</div>
			{/if}
			<button class="btn" type="submit">Save details</button>
		</form>
	</section>

	<section class="card" aria-labelledby="h-sec">
		<h2 id="h-sec" style="margin-top:0">Sections this classification can open</h2>
		<p class="hint">
			Anything not ticked is closed. A change applies to these members on their next click, even if
			they are signed in. Administration, Home, Notifications and Account security are always
			available.
		</p>
		<form method="post" action="?/sections">
			<fieldset class="plain">
				<legend class="visually-hidden">Sections</legend>
				{#each data.sections as s (s.key)}
					<div>
						<label>
							<input type="checkbox" name="sections" value={s.key} checked={open.has(s.key)} />
							{s.name}
						</label>
					</div>
				{/each}
			</fieldset>
			{#if c.memberCount > 0}
				<div class="field">
					<label>
						<input type="checkbox" name="confirmed" /> I understand that removing a section closes
						it for {c.memberCount} member{c.memberCount === 1 ? '' : 's'}
					</label>
				</div>
			{/if}
			<button class="btn" type="submit">Save section access</button>
		</form>
	</section>
</main>
