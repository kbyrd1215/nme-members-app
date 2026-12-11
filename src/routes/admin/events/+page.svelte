<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDateRange, formatTimeRange } from '#lib/events/dates.js';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const f = $derived(data.filters);
</script>

<svelte:head><title>Events | Administration</title></svelte:head>

<main class="page wide">
	<h1>Events</h1>
	<p><a class="btn" href={resolve('/admin/events/new')}>New event</a></p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}

	<form method="get" role="search" aria-label="Filter events">
		<div class="filter-grid">
			<div class="field">
				<label for="q">Title contains</label><input
					id="q"
					name="q"
					type="search"
					value={f.q}
					autocomplete="off"
				/>
			</div>
			<div class="field">
				<label for="type">Type</label>
				<select id="type" name="type">
					<option value="">All types</option>
					{#each data.types as t (t.id)}<option value={t.id} selected={f.typeId === t.id}>
							{t.name}
						</option>{/each}
				</select>
			</div>
			<div class="field">
				<label for="when">When</label>
				<select id="when" name="when">
					<option value="all" selected={f.when === 'all'}>Any time</option>
					<option value="upcoming" selected={f.when === 'upcoming'}>Upcoming</option>
					<option value="current" selected={f.when === 'current'}>Happening now</option>
					<option value="past" selected={f.when === 'past'}>Past</option>
				</select>
			</div>
			<div class="field">
				<label for="status">Status</label>
				<select id="status" name="status">
					<option value="all" selected={f.status === 'all'}>Draft and published</option>
					<option value="draft" selected={f.status === 'draft'}>Drafts</option>
					<option value="published" selected={f.status === 'published'}>Published</option>
				</select>
			</div>
			<div class="field">
				<label for="from">From date</label><input
					id="from"
					name="from"
					type="date"
					value={f.from}
				/>
			</div>
			<div class="field">
				<label for="to">To date</label><input id="to" name="to" type="date" value={f.to} />
			</div>
			<div class="field"><button class="btn secondary" type="submit">Apply filters</button></div>
		</div>
	</form>

	<p class="hint" aria-live="polite">
		{data.total} event{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.rows.length === 0}
		<p>No events match.</p>
	{:else}
		<table class="simple">
			<thead>
				<tr>
					<th scope="col">Event</th><th scope="col">Type</th><th scope="col">Date</th><th
						scope="col"
					>
						Time
					</th><th scope="col">Status</th><th scope="col">RSVPs</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as e (e.id)}
					<tr>
						<td><a href={resolve('/admin/events/[id]', { id: e.id })}>{e.title}</a></td>
						<td><TypePill label={e.typeLabel} color={e.typeColor} name={e.typeName} /></td>
						<td>{formatDateRange(e)}</td>
						<td>{formatTimeRange(e.startTime, e.endTime)}</td>
						<td>
							<span class="badge">{e.published ? 'Published' : 'Draft'}</span>
							{e.when === 'past' ? 'Past' : e.when === 'current' ? 'Now' : 'Upcoming'}
						</td>
						<td>{e.rsvpEnabled ? e.responses : '—'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			<input type="hidden" name="q" value={f.q} /><input
				type="hidden"
				name="type"
				value={f.typeId}
			/><input type="hidden" name="when" value={f.when} />
			<input type="hidden" name="status" value={f.status} /><input
				type="hidden"
				name="from"
				value={f.from}
			/><input type="hidden" name="to" value={f.to} />
			{#if data.page > 1}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page - 1}
				>
					Previous
				</button>{/if}
			{#if data.page < data.pages}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page + 1}
				>
					Next
				</button>{/if}
		</form>
	{/if}
</main>
