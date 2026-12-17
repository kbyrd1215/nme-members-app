<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/forum.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Removed items | {data.category.name} | Discussion forum</title></svelte:head>

<main class="page wide">
	<p>
		<a href={resolve('/forum/c/[id]', { id: data.category.id })}>Back to {data.category.name}</a>
	</p>
	<h1>Removed items in {data.category.name}</h1>
	<p class="hint">Members cannot see these. Restoring puts them back exactly where they were.</p>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<h2>Removed discussions</h2>
	{#if data.topics.length === 0}
		<p>None.</p>
	{:else}
		<ul class="plain">
			{#each data.topics as t (t.id)}
				<li>
					<a href={resolve('/forum/t/[id]', { id: t.id })}>{t.title}</a>
					<span class="meta">started by {t.authorName}; removed {t.removedWhen}</span>
					<form method="post" action="?/restoreTopic" style="display:inline">
						<input type="hidden" name="topicId" value={t.id} />
						<button class="btn secondary" type="submit">
							Restore<span class="visually-hidden"> the discussion {t.title}</span>
						</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}

	<h2>Removed replies</h2>
	{#if data.replies.length === 0}
		<p>None.</p>
	{:else}
		<ul class="plain">
			{#each data.replies as r (r.id)}
				<li>
					Reply by {r.authorName} in
					<a href={resolve('/forum/t/[id]', { id: r.topicId })}>{r.topicTitle}</a>
					<span class="meta">removed {r.removedWhen}</span>
					<form method="post" action="?/restorePost" style="display:inline">
						<input type="hidden" name="topicId" value={r.topicId} />
						<input type="hidden" name="postId" value={r.id} />
						<button class="btn secondary" type="submit">
							Restore<span class="visually-hidden">
								the reply by {r.authorName} in {r.topicTitle}
							</span>
						</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</main>
