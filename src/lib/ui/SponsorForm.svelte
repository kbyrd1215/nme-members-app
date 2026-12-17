<script lang="ts">
	import { DESCRIPTION_MAX, NAME_MAX, NOTES_MAX } from '#lib/sponsors/limits.js';
	import '#lib/ui/events.css';

	type Values = { name: string; description: string; websiteUrl: string; notes: string };
	let { values, action, submitLabel }: { values: Values; action: string; submitLabel: string } =
		$props();
</script>

<form method="post" {action} class="event-form">
	<div class="field">
		<label for="name">Name (up to {NAME_MAX} characters)</label><input
			id="name"
			name="name"
			type="text"
			maxlength={NAME_MAX}
			required
			value={values.name}
		/>
	</div>
	<div class="field">
		<label for="description">
			Description for members (optional, up to {DESCRIPTION_MAX} characters)
		</label><textarea id="description" name="description" rows="5" maxlength={DESCRIPTION_MAX}
			>{values.description}</textarea
		>
	</div>
	<div class="field">
		<label for="websiteUrl">Website (optional, starts with https://)</label><input
			id="websiteUrl"
			name="websiteUrl"
			type="url"
			maxlength="500"
			value={values.websiteUrl}
		/>
	</div>
	<div class="field">
		<label for="notes">Internal notes (optional, up to {NOTES_MAX} characters)</label>
		<textarea id="notes" name="notes" rows="3" maxlength={NOTES_MAX}>{values.notes}</textarea>
		<p class="hint">
			Only people who manage sponsors can see these notes, for example a contact name and phone
			number. Members never see them.
		</p>
	</div>
	<div><button class="btn" type="submit">{submitLabel}</button></div>
</form>
