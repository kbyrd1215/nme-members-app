<script lang="ts">
	import { resolve } from '$app/paths';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const v = $derived(form?.values ?? { name: '', shortLabel: '', color: 'teal' });
</script>

<svelte:head><title>Event types | Administration</title></svelte:head>

<main class="page wide">
	<h1>Event types</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}

	<table class="simple">
		<thead>
			<tr>
				<th scope="col">Type</th><th scope="col">Name</th><th scope="col">Visible to</th><th
					scope="col"
				>
					Events
				</th><th scope="col">Status</th>
			</tr>
		</thead>
		<tbody>
			{#each data.types as t (t.id)}
				<tr>
					<td><TypePill label={t.shortLabel} color={t.color} name={t.name} /></td>
					<td><a href={resolve('/admin/event-types/[id]', { id: t.id })}>{t.name}</a></td>
					<td>{t.allowedNames.length ? t.allowedNames.join(', ') : 'Everyone'}</td>
					<td>{t.events}</td>
					<td>{t.retired ? 'Retired' : 'Active'}</td>
				</tr>
			{/each}
		</tbody>
	</table>

	<section class="card" aria-labelledby="h-add">
		<h2 id="h-add" style="margin-top:0">Add an event type</h2>
		{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
		<form method="post" action="?/create" class="event-form">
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
			<div><button class="btn" type="submit">Add type</button></div>
		</form>
	</section>
</main>
