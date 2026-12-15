<script lang="ts">
	import {
		COMMENTS_MAX,
		DISTANCE_MAX,
		DISTANCE_SUGGESTIONS,
		RESULT_MAX,
		type EntryFormValues
	} from '#lib/races/rules.js';
	import '#lib/ui/events.css';
	import '#lib/ui/races.css';

	let {
		values,
		started,
		action,
		submitLabel,
		extraDistances = []
	}: {
		values: EntryFormValues;
		started: boolean;
		action: string;
		submitLabel: string;
		extraDistances?: string[];
	} = $props();
	const listId = $props.id();
	const suggestions = $derived([...new Set([...DISTANCE_SUGGESTIONS, ...extraDistances])]);
</script>

<form method="post" {action} class="race-entry-form">
	<div class="field">
		<label for="distance-{listId}">
			Distance or category (optional, up to {DISTANCE_MAX} characters)
		</label>
		<input
			id="distance-{listId}"
			name="distance"
			type="text"
			maxlength={DISTANCE_MAX}
			list="dist-{listId}"
			value={values.distance}
		/>
		<datalist id="dist-{listId}">
			{#each suggestions as d (d)}<option value={d}></option>{/each}
		</datalist>
	</div>
	{#if started}
		<fieldset>
			<legend>Finish time (optional)</legend>
			<div class="time">
				<div class="field">
					<label for="h-{listId}">Hours</label><input
						id="h-{listId}"
						name="h"
						type="text"
						inputmode="numeric"
						maxlength="2"
						value={values.h}
					/>
				</div>
				<div class="field">
					<label for="m-{listId}">Minutes</label><input
						id="m-{listId}"
						name="m"
						type="text"
						inputmode="numeric"
						maxlength="2"
						value={values.m}
					/>
				</div>
				<div class="field">
					<label for="s-{listId}">Seconds</label><input
						id="s-{listId}"
						name="s"
						type="text"
						inputmode="numeric"
						maxlength="2"
						value={values.s}
					/>
				</div>
			</div>
		</fieldset>
		<div class="field">
			<label for="result-{listId}">
				Result (optional, up to {RESULT_MAX} characters, for example “3rd in age group” or “DNF”)
			</label>
			<input
				id="result-{listId}"
				name="result"
				type="text"
				maxlength={RESULT_MAX}
				value={values.result}
			/>
		</div>
	{/if}
	<div class="field">
		<label for="comments-{listId}">Comments (optional, up to {COMMENTS_MAX} characters)</label>
		<textarea id="comments-{listId}" name="comments" rows="3" maxlength={COMMENTS_MAX}
			>{values.comments}</textarea
		>
	</div>
	<div><button class="btn" type="submit">{submitLabel}</button></div>
</form>
