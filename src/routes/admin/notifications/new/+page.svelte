<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/notifications.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	let picked = $state<string | null>(null);
	let backed = $state(false);
	const mode = $derived(picked ?? form?.values?.mode ?? 'all');
	const review = $derived(form?.review ?? null);
	const showReview = $derived(review !== null && !backed);
	const modes = [
		{ key: 'all', label: 'All active members' },
		{ key: 'groups', label: 'Selected groups (classifications and roles)' },
		{ key: 'members', label: 'Selected members' }
	];
</script>

<svelte:head><title>New notification | Administration</title></svelte:head>

<main class="page wide">
	<h1>New notification</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	{#if showReview && review}
		<section class="card" aria-labelledby="h-review">
			<h2 id="h-review" style="margin-top:0">Check before sending</h2>
			<p>
				This will go to <strong>{review.count} member{review.count === 1 ? '' : 's'}</strong>
				({review.summary}). It cannot be recalled to different people afterwards; you can edit the
				text or withdraw it.
			</p>
			<h3>{review.values.title}</h3>
			<p class="review-box">{review.values.body}</p>
			<form method="post" action="?/send">
				<input type="hidden" name="title" value={review.values.title} />
				<input type="hidden" name="body" value={review.values.body} />
				<input type="hidden" name="mode" value={review.values.mode} />
				{#each review.values.classificationIds as id (id)}<input
						type="hidden"
						name="classification"
						value={id}
					/>{/each}
				{#each review.values.roleIds as id (id)}<input
						type="hidden"
						name="role"
						value={id}
					/>{/each}
				{#each review.values.memberIds as id (id)}<input
						type="hidden"
						name="member"
						value={id}
					/>{/each}
				<button class="btn" type="submit">Send</button>
				<button class="btn secondary" type="button" onclick={() => (backed = true)}>Back</button>
			</form>
		</section>
	{/if}

	<div hidden={showReview}>
		<form method="post" action="?/review" onsubmit={() => (backed = false)}>
			<div class="field">
				<label for="title">Title (up to {data.limits.title} characters)</label>
				<input
					id="title"
					name="title"
					type="text"
					maxlength={data.limits.title}
					required
					value={form?.values?.title ?? ''}
				/>
			</div>
			<div class="field">
				<label for="body">Message (plain text, up to {data.limits.body} characters)</label>
				<textarea id="body" name="body" rows="8" maxlength={data.limits.body} required
					>{form?.values?.body ?? ''}</textarea
				>
			</div>

			<fieldset class="audience-group">
				<legend>Send to</legend>
				{#each modes as m (m.key)}
					<div class="field">
						<label>
							<input
								type="radio"
								name="mode"
								value={m.key}
								checked={mode === m.key}
								onchange={() => (picked = m.key)}
							/>
							{m.label}
						</label>
					</div>
				{/each}
			</fieldset>

			{#if mode === 'groups'}
				<fieldset class="audience-group">
					<legend>Classifications</legend>
					<ul class="check-list">
						{#each data.options.classifications as c (c.id)}
							<li>
								<label>
									<input
										type="checkbox"
										name="classification"
										value={c.id}
										checked={form?.values?.classificationIds.includes(c.id) ?? false}
									/>
									{c.name}
								</label>
							</li>
						{/each}
					</ul>
				</fieldset>
				<fieldset class="audience-group">
					<legend>Roles</legend>
					<ul class="check-list">
						{#each data.options.roles as r (r.id)}
							<li>
								<label>
									<input
										type="checkbox"
										name="role"
										value={r.id}
										checked={form?.values?.roleIds.includes(r.id) ?? false}
									/>
									{r.name}
								</label>
							</li>
						{/each}
					</ul>
				</fieldset>
				<p class="hint">A member in any ticked classification or role receives it, once.</p>
			{:else if mode === 'members'}
				<fieldset class="audience-group">
					<legend>Members</legend>
					<ul class="check-list">
						{#each data.options.members as m (m.id)}
							<li>
								<label>
									<input
										type="checkbox"
										name="member"
										value={m.id}
										checked={form?.values?.memberIds.includes(m.id) ?? false}
									/>
									{m.name}
								</label>
							</li>
						{/each}
					</ul>
				</fieldset>
			{/if}

			<button class="btn" type="submit">Check recipients</button>
			<a href={resolve('/admin/notifications')}>Cancel</a>
		</form>
	</div>
</main>
