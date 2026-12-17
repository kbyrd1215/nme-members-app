<script lang="ts">
	import { resolve } from '$app/paths';
	import { BODY_MAX, TITLE_MAX } from '#lib/forum/limits.js';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? { title: data.topic.title, body: data.post.body });
</script>

<svelte:head><title>Edit your post | {data.topic.title} | Discussion forum</title></svelte:head>

<main class="page">
	<p><a href={resolve('/forum/t/[id]', { id: data.topic.id })}>Back to the discussion</a></p>
	<h1>{data.asModerator ? 'Edit as moderator' : 'Edit your post'}</h1>
	{#if data.asModerator}<p class="hint">
			This is another member's post. Saving replaces the text and marks the post "edited by a
			moderator". The earlier text is not kept.
		</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<form method="post" action="?/save" class="event-form">
		{#if data.post.isOpening}
			<div class="field">
				<label for="title">Title (up to {TITLE_MAX} characters)</label><input
					id="title"
					name="title"
					type="text"
					maxlength={TITLE_MAX}
					required
					value={values.title}
				/>
			</div>
		{/if}
		<div class="field">
			<label for="body">Your post (plain text, up to {BODY_MAX} characters)</label><textarea
				id="body"
				name="body"
				rows="8"
				maxlength={BODY_MAX}
				required>{values.body}</textarea
			>
		</div>
		<div><button class="btn" type="submit">Save changes</button></div>
	</form>

	{#if !data.asModerator}
		<section class="card" aria-labelledby="h-del">
			<h2 id="h-del" style="margin-top:0">
				{data.post.isOpening ? 'Delete this discussion' : 'Delete this reply'}
			</h2>
			{#if data.canDelete}
				<p>
					Deleting is permanent.{data.post.isOpening
						? ' You can delete a discussion only while nobody has replied.'
						: ''}
				</p>
				<form method="post" action="?/delete">
					<p>
						<label>
							<input type="checkbox" name="confirm" value="yes" /> I understand and want to delete
							this {data.post.isOpening ? 'discussion' : 'reply'}
						</label>
					</p>
					<button class="btn secondary" type="submit">Delete</button>
				</form>
			{:else}
				<p class="hint">
					Someone has replied to this discussion, so only a moderator can remove it.
				</p>
			{/if}
		</section>
	{/if}
</main>
