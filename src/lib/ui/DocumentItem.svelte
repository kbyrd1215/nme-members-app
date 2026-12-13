<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatSize } from '#lib/documents/files.js';
	import { VIEW_QUERY } from '#lib/documents/present.js';
	import type { DocKind } from '#lib/documents/kinds.js';
	import { formatDateLong } from '#lib/events/dates.js';
	import '#lib/ui/documents.css';

	type Doc = {
		id: string;
		kind: DocKind;
		title: string;
		documentDate: string;
		description: string | null;
		size: number;
		canView: boolean;
	};
	let { doc, dateLabel }: { doc: Doc; dateLabel: string } = $props();

	// Each section has its own download route, which checks that section itself.
	function base(kind: DocKind, id: string): string {
		if (kind === 'minutes') return resolve('/board/minutes/[id]/download', { id });
		if (kind === 'financial') return resolve('/board/financial-statements/[id]/download', { id });
		return resolve('/documents/[id]/download', { id });
	}
</script>

<li class="doc-item">
	<strong>{doc.title}</strong>
	<span class="meta">{dateLabel}: {formatDateLong(doc.documentDate)} · {formatSize(doc.size)}</span>
	{#if doc.description}<span class="doc-desc">{doc.description}</span>{/if}
	<span class="doc-actions">
		{#if doc.canView}<a
				class="btn secondary"
				href={`${base(doc.kind, doc.id)}${VIEW_QUERY}`}
				target="_blank"
				rel="noopener noreferrer external"
			>
				View<span class="visually-hidden"> {doc.title} (PDF, opens in a new tab)</span>
			</a>{/if}
		<a class="btn secondary" href={base(doc.kind, doc.id)} rel="external">
			Download<span class="visually-hidden"> {doc.title}</span>
		</a>
	</span>
</li>
