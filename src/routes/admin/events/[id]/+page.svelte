<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDateRange, formatTimeRange } from '#lib/events/dates.js';
	import type { EventFormValues } from '#lib/events/form.js';
	import EventForm from '#lib/ui/EventForm.svelte';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const e = $derived(data.e);
	const values = $derived<EventFormValues>(
		form?.values ?? {
			title: e.title,
			eventTypeId: e.eventTypeId,
			startsOn: e.startsOn,
			startTime: e.startTime ?? '',
			endsOn: e.endsOn ?? '',
			endTime: e.endTime ?? '',
			location: e.location ?? '',
			organizer: e.organizer ?? '',
			description: e.description ?? '',
			extraInfo: e.extraInfo ?? '',
			websiteUrl: e.websiteUrl ?? '',
			rsvpEnabled: e.rsvpEnabled
		}
	);
</script>

<svelte:head><title>{e.title} | Events | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/events')}>All events</a></p>
	<h1>{e.title}</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<p class="event-summary">
		<TypePill label={e.typeLabel} color={e.typeColor} name={e.typeName} />
		{formatDateRange(e)}, {formatTimeRange(e.startTime, e.endTime)} (Central Time) ·
		<span class="badge">{e.published ? 'Published' : 'Draft'}</span>
	</p>

	<section class="card" aria-labelledby="h-pub">
		<h2 id="h-pub" style="margin-top:0">Publishing</h2>
		{#if e.published}
			<p class="hint">
				Members can see this event. Unpublishing hides it from members and keeps every RSVP.
			</p>
			<form method="post" action="?/unpublish">
				<button class="btn secondary" type="submit">Unpublish</button>
			</form>
		{:else}
			<p class="hint">This is a draft. Only Event Managers can see it.</p>
			<form method="post" action="?/publish">
				<button class="btn" type="submit">Publish</button>
			</form>
		{/if}
	</section>

	<section class="card" aria-labelledby="h-edit">
		<h2 id="h-edit" style="margin-top:0">Details</h2>
		<EventForm {values} types={data.types} action="?/save" submitLabel="Save changes" />
	</section>

	{#if e.rsvpEnabled}
		<section class="card" aria-labelledby="h-rsvp">
			<h2 id="h-rsvp" style="margin-top:0">RSVPs</h2>
			<div class="rsvp-lists">
				<div>
					<h3>Going ({data.rsvps.going.length})</h3>
					<ul>
						{#each data.rsvps.going as n, i (i)}<li>{n}</li>{/each}
					</ul>
				</div>
				<div>
					<h3>Maybe ({data.rsvps.maybe.length})</h3>
					<ul>
						{#each data.rsvps.maybe as n, i (i)}<li>{n}</li>{/each}
					</ul>
				</div>
				<div>
					<h3>Can’t go ({data.rsvps.notGoing.length})</h3>
					<ul>
						{#each data.rsvps.notGoing as n, i (i)}<li>{n}</li>{/each}
					</ul>
				</div>
			</div>
		</section>
	{/if}

	<section class="card" aria-labelledby="h-dup">
		<h2 id="h-dup" style="margin-top:0">Duplicate</h2>
		<p class="hint">
			Makes a new draft with the same details on another date. RSVPs are not copied.
		</p>
		<form method="post" action="?/duplicate">
			<div class="field">
				<label for="newDate">Date for the copy</label><input
					id="newDate"
					name="newDate"
					type="date"
					required
				/>
			</div>
			<button class="btn secondary" type="submit">Create copy</button>
		</form>
	</section>

	{#if data.canDelete}
		<section class="card" aria-labelledby="h-del">
			<h2 id="h-del" style="margin-top:0">Delete</h2>
			<p class="hint">
				Deleting is permanent{e.responses > 0
					? ` and removes the ${e.responses} RSVP${e.responses === 1 ? '' : 's'} for this event`
					: ''}. Unpublishing is the reversible alternative.
			</p>
			<form
				method="post"
				action="?/delete"
				onsubmit={(ev) => {
					if (
						!confirm(
							`Delete this event permanently${e.responses > 0 ? ` and its ${e.responses} RSVP${e.responses === 1 ? '' : 's'}` : ''}?`
						)
					)
						ev.preventDefault();
				}}
			>
				<button class="btn secondary" type="submit">Delete event</button>
			</form>
		</section>
	{/if}
</main>
