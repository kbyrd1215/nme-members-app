<script lang="ts">
	import '#lib/ui/events.css';
	import type { RaceFormValues } from '#lib/races/rules.js';

	let {
		values,
		types,
		action,
		submitLabel,
		confirming = false
	}: {
		values: RaceFormValues;
		types: { id: string; name: string }[];
		action: string;
		submitLabel: string;
		confirming?: boolean;
	} = $props();
</script>

<form method="post" {action} class="event-form">
	{#if confirming}<input type="hidden" name="confirm" value="1" />{/if}
	<div class="field">
		<label for="name">Race name (up to 120 characters)</label>
		<input id="name" name="name" type="text" maxlength="120" required value={values.name} />
	</div>
	<div class="field">
		<label for="raceTypeId">Race type</label>
		<select id="raceTypeId" name="raceTypeId" required>
			<option value="" disabled selected={values.raceTypeId === ''}>Choose a type</option>
			{#each types as t (t.id)}
				<option value={t.id} selected={values.raceTypeId === t.id}>{t.name}</option>
			{/each}
		</select>
	</div>
	<div class="two">
		<div class="field">
			<label for="startsOn">First day</label>
			<input id="startsOn" name="startsOn" type="date" required value={values.startsOn} />
		</div>
		<div class="field">
			<label for="endsOn">Last day (only for races over several days)</label>
			<input id="endsOn" name="endsOn" type="date" value={values.endsOn} />
		</div>
	</div>
	<div class="field">
		<label for="location">Location (optional, up to 120 characters)</label>
		<input id="location" name="location" type="text" maxlength="120" value={values.location} />
	</div>
	<div class="field">
		<label for="websiteUrl">
			Website or registration page (optional, must start with https://)
		</label>
		<input id="websiteUrl" name="websiteUrl" type="url" maxlength="500" value={values.websiteUrl} />
	</div>
	<div><button class="btn" type="submit">{submitLabel}</button></div>
</form>
