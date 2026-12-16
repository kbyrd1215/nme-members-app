<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDateRange } from '#lib/events/dates.js';
	import { formatFinish } from '#lib/races/rules.js';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/races.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const f = $derived(data.filters);
	const completed = $derived(f.view === 'completed');
	const title = $derived(
		f.memberId
			? data.isMine
				? 'My race history'
				: 'Race history'
			: completed
				? 'Completed races'
				: 'Upcoming races'
	);
</script>

<svelte:head><title>{title} | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>{title}</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}

	<div class="race-tabs" role="group" aria-label="Show">
		<form method="get">
			<input type="hidden" name="member" value={f.memberId} />
			<button
				class={f.view === 'upcoming' ? 'btn' : 'btn secondary'}
				type="submit"
				name="view"
				value="upcoming"
				aria-pressed={f.view === 'upcoming'}
			>
				Upcoming
			</button>
			<button
				class={f.view === 'completed' ? 'btn' : 'btn secondary'}
				type="submit"
				name="view"
				value="completed"
				aria-pressed={f.view === 'completed'}
			>
				Completed
			</button>
		</form>
		<a class="btn secondary" href={resolve('/races/new')}>Add a race</a>
	</div>

	<form method="get" role="search" aria-label="Filter races">
		<input type="hidden" name="view" value={f.view} />
		<div class="filter-grid">
			<div class="field">
				<label for="q">Race name contains</label><input
					id="q"
					name="q"
					type="search"
					maxlength="100"
					value={f.q}
				/>
			</div>
			<div class="field">
				<label for="type">Race type</label>
				<select id="type" name="type">
					<option value="">Any type</option>
					{#each data.types as t (t.id)}<option value={t.id} selected={f.typeId === t.id}>
							{t.name}
						</option>{/each}
				</select>
			</div>
			<div class="field">
				<label for="member">Member</label>
				<select id="member" name="member">
					<option value="">Anyone</option>
					{#each data.members as m (m.id)}<option value={m.id} selected={f.memberId === m.id}>
							{m.name}
						</option>{/each}
				</select>
			</div>
			{#if completed}
				<div class="field">
					<label for="year">Year</label>
					<select id="year" name="year">
						<option value="">Any year</option>
						{#each data.years as y (y)}<option value={y} selected={f.year === y}>{y}</option>{/each}
					</select>
				</div>
			{/if}
			<div class="field">
				<label for="distance">Distance</label>
				<select id="distance" name="distance">
					<option value="">Any distance</option>
					{#each data.distances as d (d)}<option
							value={d}
							selected={f.distance.toLowerCase() === d.toLowerCase()}
						>
							{d}
						</option>{/each}
				</select>
			</div>
		</div>
		<button class="btn secondary" type="submit">Apply filters</button>
	</form>
	<!-- Clear filters: same tab, every filter reset. A separate form so it carries only the tab. -->
	<form method="get" aria-label="Clear filters">
		<input type="hidden" name="view" value={f.view} />
		<button class="btn secondary" type="submit">Clear filters</button>
	</form>

	<p class="hint" aria-live="polite">
		{data.total} race{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.rows.length === 0}
		<p>{completed ? 'No completed races match.' : 'No upcoming races match.'}</p>
	{:else}
		<table class="race-table">
			<thead>
				<tr>
					<th scope="col">Race</th><th scope="col">Dates</th><th scope="col">Location</th><th
						scope="col"
					>
						Entered
					</th>{#if completed}<th scope="col">Photos</th>{/if}
					{#if f.memberId}<th scope="col">Their entry</th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each data.rows as r (r.id)}
					<tr>
						<td>
							<TypePill label={r.typeLabel} color={r.typeColor} name={r.typeName} />
							<a href={resolve('/races/[id]', { id: r.id })}>{r.name}</a>
							{#if r.inProgress}<span class="badge">In progress</span>{/if}
							{#if r.mine}<span class="meta">You’re entered</span>{/if}
						</td>
						<td>{formatDateRange(r)}</td>
						<td>{r.location ?? ''}</td>
						<td>{r.entries}</td>
						{#if completed}<td>{r.photos}</td>{/if}
						{#if f.memberId}
							<td>
								{[
									r.theirDistance,
									r.theirFinish !== null ? formatFinish(r.theirFinish) : null,
									r.theirResult
								]
									.filter((x): x is string => typeof x === 'string' && x !== '')
									.join(' · ')}
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			<input type="hidden" name="view" value={f.view} /><input
				type="hidden"
				name="q"
				value={f.q}
			/><input type="hidden" name="type" value={f.typeId} />
			<input type="hidden" name="member" value={f.memberId} /><input
				type="hidden"
				name="year"
				value={f.year}
			/><input type="hidden" name="distance" value={f.distance} />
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
