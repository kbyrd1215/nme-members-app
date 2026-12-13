<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		ACCEPT_ATTRIBUTE,
		MAX_DOCUMENT_BYTES,
		contentTypeForName,
		formatSize
	} from '#lib/documents/files.js';
	import { DATE_LABELS, KIND_LABELS } from '#lib/documents/kinds.js';
	import { sendDocument } from '#lib/documents/upload-client.js';
	import { formatDateLong } from '#lib/events/dates.js';
	import { formatWhen } from '#lib/ui/format.js';
	import '#lib/ui/events.css';
	import '#lib/ui/documents.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const d = $derived(data.d);
	const v = $derived(
		form?.values ?? {
			kind: d.kind,
			title: d.title,
			documentDate: d.documentDate,
			description: d.description ?? '',
			restricted: d.classificationIds.length > 0,
			classificationIds: d.classificationIds
		}
	);

	let file = $state<File | null>(null);
	let busy = $state(false);
	let message = $state('');
	async function replace(e: SubmitEvent) {
		e.preventDefault();
		message = '';
		if (!file) return void (message = 'Choose a file.');
		if (!contentTypeForName(file.name))
			return void (message = 'Only PDF, Word (.docx) and Excel (.xlsx) files can be uploaded.');
		if (file.size > MAX_DOCUMENT_BYTES) return void (message = 'That file is larger than 25 MB.');
		busy = true;
		try {
			await sendDocument(file, { kind: d.kind, documentId: d.id });
			location.assign(`${resolve('/admin/documents/[id]', { id: d.id })}?notice=version`);
		} catch (err) {
			message = err instanceof Error ? err.message : 'The upload failed.';
			busy = false;
		}
	}
</script>

<svelte:head><title>{d.title} | Documents | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/documents')}>All documents</a></p>
	<h1>{d.title}</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p>
		{KIND_LABELS[d.kind]} · {formatDateLong(d.documentDate)} ·
		<span class="badge">{d.published ? 'Published' : 'Draft'}</span>
	</p>

	<section class="card" aria-labelledby="h-pub">
		<h2 id="h-pub" style="margin-top:0">Publishing</h2>
		{#if d.published}
			<p class="hint">
				Members who may see this kind of document can open it. Unpublishing hides it from members
				and keeps every version.
			</p>
			<form method="post" action="?/unpublish">
				<button class="btn secondary" type="submit">Unpublish</button>
			</form>
		{:else}
			<p class="hint">This is a draft. Only people who manage this kind of document can see it.</p>
			<form method="post" action="?/publish">
				<button class="btn" type="submit">Publish</button>
			</form>
		{/if}
	</section>

	<section class="card" aria-labelledby="h-edit">
		<h2 id="h-edit" style="margin-top:0">Details</h2>
		<form method="post" action="?/save" class="doc-form">
			<input type="hidden" name="kind" value={d.kind} />
			<div class="field">
				<label for="title">Title (up to 120 characters)</label><input
					id="title"
					name="title"
					type="text"
					maxlength="120"
					required
					value={v.title}
				/>
			</div>
			<div class="field">
				<label for="documentDate">{DATE_LABELS[d.kind]}</label><input
					id="documentDate"
					name="documentDate"
					type="date"
					required
					value={v.documentDate}
				/>
			</div>
			<div class="field">
				<label for="description">Description (optional, up to 500 characters)</label><textarea
					id="description"
					name="description"
					rows="3"
					maxlength="500">{v.description}</textarea
				>
			</div>
			{#if d.kind === 'general'}
				<fieldset>
					<legend>Who can see this document</legend>
					<p>
						<label>
							<input type="radio" name="visibility" value="all" checked={!v.restricted} /> Everyone who
							can open Club Documents
						</label>
					</p>
					<p>
						<label>
							<input type="radio" name="visibility" value="restricted" checked={v.restricted} /> Only
							these classifications
						</label>
					</p>
					<ul class="swatches">
						{#each data.classifications as c (c.id)}
							<li>
								<label>
									<input
										type="checkbox"
										name="classificationIds"
										value={c.id}
										checked={v.classificationIds.includes(c.id)}
									/>
									{c.name}
								</label>
							</li>
						{/each}
					</ul>
				</fieldset>
			{/if}
			<div><button class="btn" type="submit">Save changes</button></div>
		</form>
	</section>

	<section class="card" aria-labelledby="h-files">
		<h2 id="h-files" style="margin-top:0">Files and versions</h2>
		<p class="hint">
			Members always get the current version. Older versions stay here for managers.
		</p>
		<table class="doc-versions">
			<thead>
				<tr>
					<th scope="col">Version</th><th scope="col">File</th><th scope="col">Size</th><th
						scope="col"
					>
						Uploaded
					</th><th scope="col">By</th>
				</tr>
			</thead>
			<tbody>
				{#each d.versions as ver, i (ver.version)}
					<tr>
						<td>{ver.version}{i === 0 ? ' (current)' : ''}</td>
						<td>
							<a
								href={`${resolve('/admin/documents/[id]/download', { id: d.id })}?version=${ver.version}`}
								rel="external"
							>
								{ver.fileName}<span class="visually-hidden">
									(version {ver.version}, download)
								</span>
							</a>
						</td>
						<td>{formatSize(ver.sizeBytes)}</td>
						<td>{formatWhen(ver.uploadedAt)}</td>
						<td>{ver.uploader}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<h3>Replace file</h3>
		<p class="hint">
			Adds a new version and makes it current. To undo a mistake, upload the right file as the next
			version.
		</p>
		{#if message}<p class="error" role="alert">{message}</p>{/if}
		<form class="doc-form" onsubmit={replace}>
			<div class="field">
				<label for="file">New file (PDF, Word or Excel, up to 25 MB)</label>
				<input
					id="file"
					type="file"
					accept={ACCEPT_ATTRIBUTE}
					required
					onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
				/>
			</div>
			<div>
				<button class="btn secondary" type="submit" disabled={busy || !data.storageReady}>
					{busy ? 'Uploading…' : 'Upload new version'}
				</button>
			</div>
		</form>
	</section>

	<section class="card" aria-labelledby="h-del">
		<h2 id="h-del" style="margin-top:0">Delete</h2>
		<p class="hint">
			Deleting is permanent and removes {d.versions.length} version{d.versions.length === 1
				? ''
				: 's'} and the stored file{d.versions.length === 1 ? '' : 's'}. Unpublishing is the
			reversible alternative.
		</p>
		<form
			method="post"
			action="?/delete"
			onsubmit={(ev) => {
				if (
					!confirm(
						`Delete this document permanently, with its ${d.versions.length} version${d.versions.length === 1 ? '' : 's'}?`
					)
				)
					ev.preventDefault();
			}}
		>
			<button class="btn secondary" type="submit">Delete document</button>
		</form>
	</section>
</main>
