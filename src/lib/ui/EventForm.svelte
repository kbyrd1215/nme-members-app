<script lang="ts">
	import '#lib/ui/events.css';
	import type { EventFormValues } from '#lib/events/form.js';

	let {
		values,
		types,
		action,
		submitLabel
	}: {
		values: EventFormValues;
		types: { id: string; name: string }[];
		action: string;
		submitLabel: string;
	} = $props();
</script>

<form method="post" {action} class="event-form">
	<div class="field">
		<label for="title">Title (up to 120 characters)</label>
		<input id="title" name="title" type="text" maxlength="120" required value={values.title} />
	</div>
	<div class="field">
		<label for="eventTypeId">Event type</label>
		<select id="eventTypeId" name="eventTypeId" required>
			<option value="" disabled selected={values.eventTypeId === ''}>Choose a type</option>
			{#each types as t (t.id)}
				<option value={t.id} selected={values.eventTypeId === t.id}>{t.name}</option>
			{/each}
		</select>
	</div>
	<div class="two">
		<div class="field">
			<label for="startsOn">Date</label>
			<input id="startsOn" name="startsOn" type="date" required value={values.startsOn} />
		</div>
		<div class="field">
			<label for="endsOn">End date (multi-day events only)</label>
			<input id="endsOn" name="endsOn" type="date" value={values.endsOn} />
		</div>
	</div>
	<div class="two">
		<div class="field">
			<label for="startTime">Start time (Central Time; leave empty for an all-day event)</label>
			<input id="startTime" name="startTime" type="time" value={values.startTime} />
		</div>
		<div class="field">
			<label for="endTime">End time (optional)</label>
			<input id="endTime" name="endTime" type="time" value={values.endTime} />
		</div>
	</div>
	<div class="field">
		<label for="location">Location (optional)</label>
		<input id="location" name="location" type="text" maxlength="200" value={values.location} />
	</div>
	<div class="field">
		<label for="organizer">Organizer or contact (optional)</label>
		<input id="organizer" name="organizer" type="text" maxlength="200" value={values.organizer} />
	</div>
	<div class="field">
		<label for="description">Description (optional, plain text, up to 4,000 characters)</label>
		<textarea id="description" name="description" rows="6" maxlength="4000"
			>{values.description}</textarea
		>
	</div>
	<div class="field">
		<label for="extraInfo">Additional information (optional, up to 2,000 characters)</label>
		<textarea id="extraInfo" name="extraInfo" rows="4" maxlength="2000">{values.extraInfo}</textarea
		>
	</div>
	<div class="field">
		<label for="websiteUrl">Website (optional, must start with https://)</label>
		<input id="websiteUrl" name="websiteUrl" type="url" maxlength="500" value={values.websiteUrl} />
	</div>
	<div class="field">
		<label>
			<input type="checkbox" name="rsvpEnabled" checked={values.rsvpEnabled} /> Let members RSVP to this
			event
		</label>
	</div>
	<div><button class="btn" type="submit">{submitLabel}</button></div>
</form>
