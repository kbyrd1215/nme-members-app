<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDateRange } from '#lib/events/dates.js';
	import { emptyEntryForm, formatFinish } from '#lib/races/rules.js';
	import EntryFields from '#lib/ui/EntryFields.svelte';
	import PhotoUploader from '#lib/ui/PhotoUploader.svelte';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/races.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const r = $derived(data.race);
	const values = $derived(form?.values ?? data.myValues ?? emptyEntryForm());
</script>

<svelte:head><title>{r.name} | Races | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/races')}>All races</a></p>
	<h1>{r.name}</h1>
	<p class="event-summary">
		<TypePill label={r.typeLabel} color={r.typeColor} name={r.typeName} />
		{#if data.inProgress}<span class="badge">In progress</span>{:else if data.started}<span
				class="badge"
			>
				Completed
			</span>{:else}<span class="badge">Upcoming</span>{/if}
	</p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<dl class="event-facts">
		<dt>When</dt>
		<dd>{formatDateRange(r)}</dd>
		{#if r.location}<dt>Where</dt>
			<dd>{r.location}</dd>{/if}
		{#if r.websiteUrl}<dt>Website</dt>
			<dd>
				<a href={r.websiteUrl} target="_blank" rel="noopener noreferrer external">
					{r.websiteUrl}<span class="visually-hidden"> (opens in a new tab)</span>
				</a>
			</dd>{/if}
		<dt>Added by</dt>
		<dd>{r.createdByName}</dd>
	</dl>
	{#if data.canEdit}<p>
			<a href={resolve('/races/[id]/edit', { id: r.id })}>Edit this race</a>
		</p>{/if}

	<section class="card" aria-labelledby="h-mine">
		<h2 id="h-mine" style="margin-top:0">{data.mine ? 'My entry' : 'Join this race'}</h2>
		{#if !data.mine}
			<p class="hint">
				{data.started
					? 'Add yourself to this race to record how it went.'
					: 'Add yourself so other members can see you are going.'}
			</p>
		{/if}
		<EntryFields
			{values}
			started={data.started}
			action="?/saveMine"
			submitLabel={data.mine ? 'Save my entry' : 'Join this race'}
			extraDistances={data.distances}
		/>
		{#if data.mine}
			<form method="post" action="?/leave">
				<button class="btn secondary" type="submit">Leave this race</button>
			</form>
		{/if}
	</section>

	<section aria-labelledby="h-entries">
		<h2 id="h-entries">{data.started ? 'Who ran it' : 'Who is going'} ({data.entries.length})</h2>
		{#if data.entries.length === 0}
			<p>No one has joined yet.</p>
		{:else}
			<table class="race-table">
				<thead>
					<tr>
						<th scope="col">Member</th><th scope="col">Distance</th>
						{#if data.started}<th scope="col">Finish time</th><th scope="col">Result</th>{/if}
						<th scope="col">Comments</th>
						{#if data.canManage}<th scope="col">
								<span class="visually-hidden">Manage</span>
							</th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each data.entries as e (e.memberId)}
						<tr>
							<th scope="row">
								{e.name}
								{#if e.mine}
									<span class="meta">(you)</span>{/if}{#if e.addedByName}
									<span class="meta">(Added by {e.addedByName})</span>{/if}
							</th>
							<td>{e.distance ?? ''}</td>
							{#if data.started}<td>
									{e.finishSeconds !== null ? formatFinish(e.finishSeconds) : ''}
								</td><td>{e.result ?? ''}</td>{/if}
							<td>{e.comments ?? ''}</td>
							{#if data.canManage}<td>
									<a
										href={resolve('/races/[id]/entries/[memberId]', {
											id: r.id,
											memberId: e.memberId
										})}
									>
										Edit<span class="visually-hidden"> entry of {e.name}</span>
									</a>
								</td>{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	{#if data.started && data.album}
		<section aria-labelledby="h-photos">
			<h2 id="h-photos">Photographs ({data.album.total})</h2>
			{#if data.album.items.length === 0}
				<p>No photographs yet.</p>
			{:else}
				<ul class="photo-grid">
					{#each data.album.items as ph (ph.id)}
						<li>
							<a href={resolve('/races/[id]/photos/[photoId]', { id: r.id, photoId: ph.id })}>
								{#if ph.thumbUrl}
									<img
										src={ph.thumbUrl}
										alt=""
										width="200"
										height="200"
										loading="lazy"
										referrerpolicy="no-referrer"
									/>
								{:else}
									<span class="none">Photo</span>
								{/if}
								<span class="visually-hidden">Photograph by {ph.byName}, {ph.on}</span>
							</a>
						</li>
					{/each}
				</ul>
				{#if data.album.pages > 1}
					<form method="get" class="pager" aria-label="Photograph pages">
						{#if data.album.page > 1}<button
								class="btn secondary"
								type="submit"
								name="photos"
								value={data.album.page - 1}
							>
								Newer photographs
							</button>{/if}
						{#if data.album.page < data.album.pages}<button
								class="btn secondary"
								type="submit"
								name="photos"
								value={data.album.page + 1}
							>
								Older photographs
							</button>{/if}
					</form>
				{/if}
			{/if}
		</section>
		<PhotoUploader raceId={r.id} left={data.photosLeft} enabled={data.photosEnabled} />
	{/if}

	{#if data.canManage}
		<section class="card" aria-labelledby="h-add">
			<h2 id="h-add" style="margin-top:0">Add a member to this race</h2>
			<p class="hint">For managers. The member sees “Added by” on their entry and can remove it.</p>
			<form method="post" action="?/addMember" class="event-form">
				<div class="field">
					<label for="memberId">Member</label>
					<select id="memberId" name="memberId" required>
						<option value="" disabled selected>Choose a member</option>
						{#each data.picker as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
					</select>
				</div>
				<div><button class="btn secondary" type="submit">Add member</button></div>
			</form>
		</section>
	{/if}
</main>
