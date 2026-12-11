<script lang="ts">
	import { resolve } from '$app/paths';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const t = $derived(data.t);
	const v = $derived(
		form?.values ?? {
			name: t.name,
			shortLabel: t.shortLabel,
			color: t.color,
			sortOrder: String(t.sortOrder),
			restricted: t.allowedClassificationIds.length > 0,
			classificationIds: t.allowedClassificationIds
		}
	);
</script>

<svelte:head><title>{t.name} | Event types | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/event-types')}>All event types</a></p>
	<h1><TypePill label={t.shortLabel} color={t.color} name={t.name} /> {t.name}</h1>
	{#if t.retired}<p class="badge">Retired</p>{/if}
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<form method="post" action="?/save" class="event-form">
		<div class="field">
			<label for="name">Name (up to 40 characters)</label><input
				id="name"
				name="name"
				type="text"
				maxlength="40"
				required
				value={v.name}
			/>
		</div>
		<div class="field">
			<label for="shortLabel">Short label (2 to 4 letters or digits)</label><input
				id="shortLabel"
				name="shortLabel"
				type="text"
				maxlength="4"
				required
				value={v.shortLabel}
			/>
		</div>
		<div class="field">
			<label for="sortOrder">Order (0 to 999, lower shows first)</label><input
				id="sortOrder"
				name="sortOrder"
				type="number"
				min="0"
				max="999"
				value={v.sortOrder}
			/>
		</div>
		<fieldset>
			<legend>Colour</legend>
			<ul class="swatches">
				{#each data.palette as p (p.key)}
					<li>
						<label>
							<input type="radio" name="color" value={p.key} checked={v.color === p.key} />
							<span class="pill pill-{p.key}">{p.label}</span>
						</label>
					</li>
				{/each}
			</ul>
		</fieldset>
		<fieldset>
			<legend>Who can see events of this type</legend>
			<p>
				<label>
					<input type="radio" name="visibility" value="all" checked={!v.restricted} /> Everyone
				</label>
			</p>
			<p>
				<label>
					<input type="radio" name="visibility" value="restricted" checked={v.restricted} /> Only these
					classifications (Event Managers always see every type)
				</label>
			</p>
			<ul class="swatches">
				{#each data.classifications as c (c.id)}
					<li>
						<label>
							<input
								type="checkbox"
								name="classificationIds"
								value={c.id}
								checked={v.classificationIds.includes(c.id)}
							/>
							{c.name}
						</label>
					</li>
				{/each}
			</ul>
			<p class="hint">
				Changing who can see this type changes who sees the {data.publishedEvents} published event{data.publishedEvents ===
				1
					? ''
					: 's'} of this type, including their RSVPs on the calendar. Nothing is deleted.
			</p>
		</fieldset>
		<div><button class="btn" type="submit">Save changes</button></div>
	</form>

	<section class="card" aria-labelledby="h-ret">
		<h2 id="h-ret" style="margin-top:0">{t.retired ? 'Restore' : 'Retire'}</h2>
		{#if t.retired}
			<form method="post" action="?/restore">
				<button class="btn" type="submit">Restore this type</button>
			</form>
		{:else}
			<p class="hint">
				A retired type cannot be chosen for new events. The {t.events} existing event{t.events === 1
					? ''
					: 's'} keep it.
			</p>
			<form method="post" action="?/retire">
				<button class="btn secondary" type="submit">Retire this type</button>
			</form>
		{/if}
	</section>
</main>
