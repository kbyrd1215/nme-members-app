<script lang="ts">
	import '#lib/ui/events.css';
	import '#lib/ui/forum.css';

	type Values = {
		name: string;
		description: string;
		sortOrder: string;
		viewAll: boolean;
		viewClassificationIds: readonly string[];
		viewRoleIds: readonly string[];
		startRoleIds: readonly string[];
		moderateRoleIds: readonly string[];
	};
	type Option = { id: string; name: string };

	let {
		values,
		classifications,
		roles,
		action,
		submitLabel
	}: {
		values: Values;
		classifications: Option[];
		roles: Option[];
		action: string;
		submitLabel: string;
	} = $props();
</script>

<form method="post" {action} class="event-form">
	<div class="field">
		<label for="name">Name (up to 60 characters)</label><input
			id="name"
			name="name"
			type="text"
			maxlength="60"
			required
			value={values.name}
		/>
	</div>
	<div class="field">
		<label for="description">Description (optional, up to 200 characters)</label><input
			id="description"
			name="description"
			type="text"
			maxlength="200"
			value={values.description}
		/>
	</div>
	<div class="field">
		<label for="sortOrder">Order (0 to 999, lower shows first)</label><input
			id="sortOrder"
			name="sortOrder"
			type="number"
			min="0"
			max="999"
			value={values.sortOrder}
		/>
	</div>

	<fieldset>
		<legend>Who can view this category</legend>
		<p>
			<label>
				<input type="radio" name="visibility" value="all" checked={values.viewAll} /> Everyone who can
				open the forum
			</label>
		</p>
		<p>
			<label>
				<input type="radio" name="visibility" value="listed" checked={!values.viewAll} /> Only the classifications
				and roles ticked below (nobody, if none are ticked)
			</label>
		</p>
		<div class="access-grid">
			<fieldset>
				<legend>Classifications</legend>
				<ul>
					{#each classifications as c (c.id)}<li>
							<label>
								<input
									type="checkbox"
									name="viewClassificationIds"
									value={c.id}
									checked={values.viewClassificationIds.includes(c.id)}
								/>
								{c.name}
							</label>
						</li>{/each}
				</ul>
			</fieldset>
			<fieldset>
				<legend>Roles</legend>
				<ul>
					{#each roles as r (r.id)}<li>
							<label>
								<input
									type="checkbox"
									name="viewRoleIds"
									value={r.id}
									checked={values.viewRoleIds.includes(r.id)}
								/>
								{r.name}
							</label>
						</li>{/each}
				</ul>
			</fieldset>
		</div>
	</fieldset>

	<div class="access-grid">
		<fieldset>
			<legend>Who may start discussions</legend>
			<p class="hint">
				Tick no roles to let everyone who can view the category start discussions. Tick roles to
				limit it to them.
			</p>
			<ul>
				{#each roles as r (r.id)}<li>
						<label>
							<input
								type="checkbox"
								name="startRoleIds"
								value={r.id}
								checked={values.startRoleIds.includes(r.id)}
							/>
							{r.name}
						</label>
					</li>{/each}
			</ul>
		</fieldset>
		<fieldset>
			<legend>Moderators</legend>
			<p class="hint">A moderator must also be able to view the category.</p>
			<ul>
				{#each roles as r (r.id)}<li>
						<label>
							<input
								type="checkbox"
								name="moderateRoleIds"
								value={r.id}
								checked={values.moderateRoleIds.includes(r.id)}
							/>
							{r.name}
						</label>
					</li>{/each}
			</ul>
		</fieldset>
	</div>
	<div><button class="btn" type="submit">{submitLabel}</button></div>
</form>
