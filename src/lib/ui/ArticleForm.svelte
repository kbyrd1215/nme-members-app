<script lang="ts">
	import {
		EXCERPT_MAX,
		LINK_LABEL_MAX,
		MAX_LINKS,
		TITLE_MAX,
		bodyMax,
		type ArticleKind
	} from '#lib/content/limits.js';
	import ArticleBody from '#lib/ui/ArticleBody.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/content.css';

	type Values = {
		title: string;
		excerpt: string;
		body: string;
		authorId: string;
		publishedOn: string;
		links: { label: string; url: string }[];
	};
	type Props = {
		kind: ArticleKind;
		values: Values;
		authors: { id: string; name: string }[];
		published: boolean;
		today: string;
		action: string;
	};
	let { kind, values, authors, published, today, action }: Props = $props();

	let previewText = $state<string | null>(null);
	let body = $derived(values.body);
	const slots = $derived(
		Array.from({ length: MAX_LINKS }, (_, i) => values.links[i] ?? { label: '', url: '' })
	);
</script>

<form method="post" {action} class="event-form">
	<input type="hidden" name="kind" value={kind} />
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
	<div class="field">
		<label for="excerpt">
			Short summary for the list (optional, up to {EXCERPT_MAX} characters; if empty, the first paragraph
			is used)
		</label><input
			id="excerpt"
			name="excerpt"
			type="text"
			maxlength={EXCERPT_MAX}
			value={values.excerpt}
		/>
	</div>
	<div class="field">
		<label for="body">Text (up to {bodyMax(kind).toLocaleString('en-US')} characters)</label>
		<textarea id="body" name="body" rows="14" maxlength={bodyMax(kind)} bind:value={body}
		></textarea>
	</div>

	<details class="card">
		<summary>How to format the text</summary>
		<ul class="format-help">
			<li>A blank line starts a new paragraph.</li>
			<li>
				<code>## Heading</code> or <code>### Smaller heading</code> at the start of a line makes a heading.
			</li>
			<li><code>**bold**</code> and <code>*italic*</code>.</li>
			<li>
				<code>- item</code> at the start of each line makes a bulleted list; <code>1. item</code> makes
				a numbered list.
			</li>
			<li><code>[label](https://example.org)</code> makes a link. Only https addresses work.</li>
			<li>Anything else, including HTML, is shown exactly as typed.</li>
		</ul>
	</details>

	<p>
		<button class="btn secondary" type="button" onclick={() => (previewText = body)}>
			Preview the text
		</button>
	</p>
	{#if previewText !== null}
		<section class="preview" aria-labelledby="h-preview" aria-live="polite">
			<h2 id="h-preview" style="margin-top:0">Preview</h2>
			<p class="hint">This is how the text will look to members.</p>
			<ArticleBody text={previewText} />
		</section>
	{/if}

	<div class="field">
		<label for="authorId">Author</label>
		<select id="authorId" name="authorId" required>
			{#each authors as a (a.id)}<option value={a.id} selected={a.id === values.authorId}>
					{a.name}
				</option>{/each}
		</select>
	</div>
	<div class="field">
		<label for="publishedOn">Publication date (optional; today if empty; not in the future)</label>
		<input id="publishedOn" name="publishedOn" type="date" max={today} value={values.publishedOn} />
	</div>

	{#if kind === 'news'}
		<fieldset>
			<legend>Links (optional, up to {MAX_LINKS})</legend>
			{#each slots as l, i (i)}
				<div class="field">
					<label for="linkLabel{i + 1}">
						Link {i + 1} label (up to {LINK_LABEL_MAX} characters)
					</label><input
						id="linkLabel{i + 1}"
						name="linkLabel{i + 1}"
						type="text"
						maxlength={LINK_LABEL_MAX}
						value={l.label}
					/>
				</div>
				<div class="field">
					<label for="linkUrl{i + 1}">Link {i + 1} address (starts with https://)</label><input
						id="linkUrl{i + 1}"
						name="linkUrl{i + 1}"
						type="url"
						maxlength="300"
						value={l.url}
					/>
				</div>
			{/each}
		</fieldset>
	{/if}

	<div class="actions">
		{#if published}
			<button class="btn" type="submit">Save changes</button>
		{:else}
			<button class="btn secondary" type="submit">Save as draft</button>
			<button class="btn" type="submit" name="publish" value="1">Save and publish</button>
		{/if}
	</div>
</form>
