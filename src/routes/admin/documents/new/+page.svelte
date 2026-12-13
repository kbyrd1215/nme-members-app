<script lang="ts">
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import {
		ACCEPT_ATTRIBUTE,
		MAX_DOCUMENT_BYTES,
		contentTypeForName
	} from '#lib/documents/files.js';
	import { DATE_LABELS, KIND_LABELS, type DocKind } from '#lib/documents/kinds.js';
	import { sendDocument } from '#lib/documents/upload-client.js';
	import '#lib/ui/events.css';
	import '#lib/ui/documents.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	// Starting values only: the form owns these after the page loads.
	let kind = $state<DocKind>(untrack(() => data.kinds[0] ?? 'general'));
	let title = $state('');
	let documentDate = $state(untrack(() => data.today));
	let description = $state('');
	let restricted = $state(false);
	let classificationIds = $state<string[]>([]);
	let file = $state<File | null>(null);
	let busy = $state(false);
	let message = $state('');

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		message = '';
		if (!file) return void (message = 'Choose a file.');
		if (!contentTypeForName(file.name))
			return void (message = 'Only PDF, Word (.docx) and Excel (.xlsx) files can be uploaded.');
		if (file.size > MAX_DOCUMENT_BYTES) return void (message = 'That file is larger than 25 MB.');
		busy = true;
		try {
			const id = await sendDocument(file, {
				kind,
				fields: {
					title,
					documentDate,
					description,
					restricted: kind === 'general' && restricted,
					classificationIds: kind === 'general' && restricted ? classificationIds : []
				}
			});
			location.assign(`${resolve('/admin/documents/[id]', { id })}?notice=created`);
		} catch (err) {
			message = err instanceof Error ? err.message : 'The upload failed.';
			busy = false;
		}
	}
	function toggle(id: string, on: boolean) {
		classificationIds = on ? [...classificationIds, id] : classificationIds.filter((x) => x !== id);
	}
</script>

<svelte:head><title>New document | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/documents')}>All documents</a></p>
	<h1>New document</h1>
	<p class="hint">The document is saved as a draft. Members cannot see it until you publish it.</p>
	{#if !data.storageReady}<p class="error" role="alert">
			File storage is not set up, so uploads are not available.
		</p>{/if}
	{#if message}<p class="error" role="alert">{message}</p>{/if}

	<form class="doc-form" onsubmit={submit}>
		<div class="field">
			<label for="kind">Kind</label>
			<select id="kind" bind:value={kind}>
				{#each data.kinds as k (k)}<option value={k}>{KIND_LABELS[k]}</option>{/each}
			</select>
		</div>
		<div class="field">
			<label for="title">Title (up to 120 characters)</label><input
				id="title"
				type="text"
				maxlength="120"
				required
				bind:value={title}
			/>
		</div>
		<div class="field">
			<label for="date">{DATE_LABELS[kind]}</label><input
				id="date"
				type="date"
				required
				bind:value={documentDate}
			/>
		</div>
		<div class="field">
			<label for="description">Description (optional, up to 500 characters)</label><textarea
				id="description"
				rows="3"
				maxlength="500"
				bind:value={description}></textarea>
		</div>
		<div class="field">
			<label for="file">File</label>
			<input
				id="file"
				type="file"
				accept={ACCEPT_ATTRIBUTE}
				required
				onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
			/>
			<ul class="doc-limits hint">
				<li>PDF, Word (.docx) or Excel (.xlsx)</li>
				<li>Up to 25 MB</li>
			</ul>
		</div>
		{#if kind === 'general'}
			<fieldset>
				<legend>Who can see this document</legend>
				<p>
					<label>
						<input
							type="radio"
							name="vis"
							checked={!restricted}
							onchange={() => (restricted = false)}
						/> Everyone who can open Club Documents
					</label>
				</p>
				<p>
					<label>
						<input
							type="radio"
							name="vis"
							checked={restricted}
							onchange={() => (restricted = true)}
						/> Only these classifications
					</label>
				</p>
				<ul class="swatches">
					{#each data.classifications as c (c.id)}
						<li>
							<label>
								<input
									type="checkbox"
									checked={classificationIds.includes(c.id)}
									onchange={(e) => toggle(c.id, e.currentTarget.checked)}
								/>
								{c.name}
							</label>
						</li>
					{/each}
				</ul>
			</fieldset>
		{/if}
		<div>
			<button class="btn" type="submit" disabled={busy || !data.storageReady}>
				{busy ? 'Uploading…' : 'Upload and save draft'}
			</button>
		</div>
	</form>
</main>
