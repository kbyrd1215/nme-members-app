<script lang="ts">
	import { resolve } from '$app/paths';
	import { RSVP_LABELS, type RsvpChoice } from '#lib/events/calendar.js';
	import { formatDateRange, formatTimeRange } from '#lib/events/dates.js';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/calendar.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const e = $derived(data.e);
	const choices: RsvpChoice[] = ['going', 'maybe', 'not_going'];
</script>

<svelte:head><title>{e.title} | Calendar | North Mississippi Endurance</title></svelte:head>

<main class="page">
	<p><a href={resolve('/calendar')}>Back to the calendar</a></p>
	<h1>{e.title}</h1>
	<p class="event-summary">
		<TypePill label={e.typeLabel} color={e.typeColor} name={e.typeName} />
		{#if e.draft}<span class="badge">Draft: members cannot see this yet</span>{/if}
	</p>

	<dl class="event-facts">
		<dt>When</dt>
		<dd>
			{formatDateRange(e)}{e.startTime
				? `, ${formatTimeRange(e.startTime, e.endTime)} (Central Time)`
				: ', all day'}
		</dd>
		{#if e.location}<dt>Where</dt>
			<dd>{e.location}</dd>{/if}
		{#if e.organizer}<dt>Organizer</dt>
			<dd>{e.organizer}</dd>{/if}
		{#if e.websiteUrl}<dt>Website</dt>
			<dd>
				<a href={e.websiteUrl} target="_blank" rel="noopener noreferrer external">
					{e.websiteUrl}<span class="visually-hidden"> (opens in a new tab)</span>
				</a>
			</dd>{/if}
	</dl>

	{#if e.description}<section aria-labelledby="h-desc">
			<h2 id="h-desc">About this event</h2>
			<p class="event-text">{e.description}</p>
		</section>{/if}
	{#if e.extraInfo}<section aria-labelledby="h-extra">
			<h2 id="h-extra">Additional information</h2>
			<p class="event-text">{e.extraInfo}</p>
		</section>{/if}

	{#if data.rsvp}
		<section class="card" aria-labelledby="h-rsvp">
			<h2 id="h-rsvp" style="margin-top:0">RSVP</h2>
			{#if data.saved}<p class="notice" role="status">Your response was saved.</p>{/if}
			{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

			{#if data.rsvpOpen}
				<p class="hint">
					{data.rsvp.mine
						? `Your response: ${RSVP_LABELS[data.rsvp.mine]}. You can change it until the event ends.`
						: 'You have not responded yet.'}
				</p>
				<div class="rsvp-buttons">
					{#each choices as c (c)}
						<form method="post" action="?/rsvp">
							<input type="hidden" name="response" value={c} />
							<button
								class={data.rsvp.mine === c ? 'btn' : 'btn secondary'}
								type="submit"
								aria-pressed={data.rsvp.mine === c}
							>
								{RSVP_LABELS[c]}
							</button>
						</form>
					{/each}
					{#if data.rsvp.mine}
						<form method="post" action="?/withdraw">
							<button class="btn secondary" type="submit">Withdraw my response</button>
						</form>
					{/if}
				</div>
			{:else if e.draft}
				<p class="hint">Members cannot respond until the event is published.</p>
			{:else}
				<p class="hint">
					RSVP has closed.{data.rsvp.mine
						? ` Your response was: ${RSVP_LABELS[data.rsvp.mine]}.`
						: ''}
				</p>
			{/if}

			<div class="rsvp-lists">
				<div>
					<h3>Going ({data.rsvp.going.length})</h3>
					<ul>
						{#each data.rsvp.going as n, i (i)}<li>{n}</li>{/each}
					</ul>
				</div>
				<div>
					<h3>Maybe ({data.rsvp.maybe.length})</h3>
					<ul>
						{#each data.rsvp.maybe as n, i (i)}<li>{n}</li>{/each}
					</ul>
				</div>
				<div>
					<h3>Can’t go ({data.rsvp.notGoingCount})</h3>
					{#if data.canManage}<ul>
							{#each data.rsvp.notGoingNames as n, i (i)}<li>{n}</li>{/each}
						</ul>{/if}
				</div>
			</div>
		</section>
	{/if}

	{#if data.canManage}<p>
			<a href={resolve('/admin/events/[id]', { id: e.id })}>Edit this event</a>
		</p>{/if}
</main>
