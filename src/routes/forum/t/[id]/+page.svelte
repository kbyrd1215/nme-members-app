<script lang="ts">
	import { resolve } from '$app/paths';
	import { BODY_MAX } from '#lib/forum/limits.js';
	import '#lib/ui/events.css';
	import '#lib/ui/forum.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const draft = $derived(form?.values?.body ?? '');
</script>

<svelte:head>
	<title>{data.topic.title} | Discussion forum | North Mississippi Endurance</title>
</svelte:head>

<main class="page wide">
	<p>
		<a href={resolve('/forum/c/[id]', { id: data.category.id })}>Back to {data.category.name}</a>
	</p>
	<h1>{data.topic.title}</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message && !form?.values}<p class="error" role="alert">{form.message}</p>{/if}
	<p class="hint">
		{data.total} post{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.topic.removed}
		<p class="notice" role="status">
			<strong>Removed by a moderator.</strong> Members cannot see this discussion.
		</p>
	{/if}
	{#if data.canModerate}
		<form method="post" class="mod-bar" aria-label="Moderator controls for this discussion">
			<input type="hidden" name="page" value={data.page} />
			{#if data.topic.removed}
				<button class="btn secondary" type="submit" formaction="?/restoreTopic">
					Restore discussion
				</button>
			{:else}
				<button class="btn secondary" type="submit" formaction="?/removeTopic">
					Remove discussion
				</button>
			{/if}
		</form>
	{/if}

	{#each data.posts as p (p.id)}
		<article class={p.removed ? 'post post-removed' : 'post'} id="post-{p.id}">
			<h2 class="post-head">
				{p.authorName} <span class="meta">{p.when}</span>{#if p.edited}
					<span class="meta">
						(edited{p.editedByModerator ? ' by a moderator' : ''}{p.editedWhen
							? ` ${p.editedWhen}`
							: ''})
					</span>{/if}{#if p.removed}
					<span class="meta">(removed by a moderator)</span>{/if}
			</h2>
			<p class="post-body">{p.body}</p>
			{#if p.mine && !p.removed}<p class="meta">
					<a href={resolve('/forum/t/[id]/posts/[postId]', { id: data.topic.id, postId: p.id })}>
						Edit or delete<span class="visually-hidden"> your post of {p.when}</span>
					</a>
				</p>{/if}
			{#if data.canModerate}
				<form method="post" class="mod-bar">
					<input type="hidden" name="postId" value={p.id} />
					<input type="hidden" name="page" value={data.page} />
					{#if !p.mine && !p.removed}<a
							href={resolve('/forum/t/[id]/posts/[postId]', { id: data.topic.id, postId: p.id })}
						>
							Edit as moderator<span class="visually-hidden"> the post of {p.when}</span>
						</a>{/if}
					{#if !p.isOpening}
						{#if p.removed}
							<button class="btn secondary" type="submit" formaction="?/restorePost">
								Restore<span class="visually-hidden"> the post of {p.when}</span>
							</button>
						{:else}
							<button class="btn secondary" type="submit" formaction="?/removePost">
								Remove<span class="visually-hidden"> the post of {p.when}</span>
							</button>
						{/if}
					{/if}
				</form>
			{/if}
		</article>
	{/each}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			{#if data.page > 1}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page - 1}
				>
					Earlier posts
				</button>{/if}
			{#if data.page < data.pages}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page + 1}
				>
					Later posts
				</button>{/if}
		</form>
	{/if}

	{#if !data.topic.removed}
		<section class="card" aria-labelledby="h-reply">
			<h2 id="h-reply" style="margin-top:0">Reply</h2>
			{#if form?.message && form?.values}<p class="error" role="alert">{form.message}</p>{/if}
			<form method="post" action="?/reply" class="event-form">
				<div class="field">
					<label for="body">Your reply (plain text, up to {BODY_MAX} characters)</label><textarea
						id="body"
						name="body"
						rows="5"
						maxlength={BODY_MAX}
						required>{draft}</textarea
					>
				</div>
				<div><button class="btn" type="submit">Post reply</button></div>
			</form>
		</section>
	{/if}
</main>
