<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { HELP_EMAIL, HELP_HREF } from '#lib/help.js';
	import '#lib/ui/ui.css';
	import '#lib/ui/notifications.css';
	import { unreadBadge } from '#lib/ui/unread.js';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();

	// Data tables stack on narrow screens (see ui.css); each cell is labelled with its column heading for that layout.
	function labelCells() {
		for (const table of document.querySelectorAll<HTMLTableElement>(
			'#content table.simple, #content table.doc-versions, #content table.race-table'
		)) {
			const names = [...table.querySelectorAll<HTMLTableCellElement>('thead th')].map((th) =>
				th.innerText.trim()
			);
			for (const row of table.querySelectorAll('tbody tr')) {
				let col = 0;
				for (const cell of row.children) {
					if (!(cell instanceof HTMLTableCellElement)) continue;
					const name = names[col];
					if (
						cell.tagName === 'TD' &&
						cell.colSpan === 1 &&
						name &&
						!cell.hasAttribute('data-label')
					)
						cell.dataset.label = name;
					col += cell.colSpan;
				}
			}
		}
	}

	// A saved, uploaded or removed message arrives with a new page, and a screen reader does not read a message that was already on the
	// page when it loaded. Move focus to the message so it is read, and so the next Tab continues from there, not from the top (WCAG 4.1.3).
	async function afterPageChange() {
		await tick();
		labelCells();
		const message = document.querySelector<HTMLElement>(
			'#content .notice[role="status"], #content .error[role="alert"]'
		);
		if (message) {
			message.tabIndex = -1;
			message.focus();
		}
	}
	const changeKey = $derived(`${page.url.href}|${page.form ? 'form' : ''}`);
	$effect(() => {
		if (changeKey) void afterPageChange();
	});
</script>

{#if data.me}
	<a class="skip-link" href="#content">Skip to the page content</a>
	<header>
		<nav class="sitebar" aria-label="Main">
			<a href={resolve('/')} class="grow"><strong>North Mississippi Endurance</strong></a>
			{#if data.me.canDirectory}<a href={resolve('/directory')}>Directory</a>{/if}
			<a href={resolve('/notifications')}>
				Notifications
				{#if data.me.unread > 0}
					<span class="bell-badge">{unreadBadge(data.me.unread)}</span><span
						class="visually-hidden"
					>
						unread
					</span>
				{/if}
			</a>
			<a href={resolve('/profile')}>My profile</a>
			{#if data.me.canAdmin}<a href={resolve('/admin')}>Admin</a>{/if}
			<a href={resolve('/account/security')}>Account security</a>
			<span>{data.me.name}</span>
			<form method="post" action="/logout">
				<button class="linklike" type="submit">Sign out</button>
			</form>
		</nav>
	</header>
{/if}

<div id="content" tabindex="-1">
	{@render children()}
</div>

<footer class="helpbar">
	<p>
		Need help? Email the club administrators at <a href={HELP_HREF} rel="external">{HELP_EMAIL}</a>.
	</p>
</footer>
