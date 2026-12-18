<script lang="ts">
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();
</script>

<nav class="sitebar" aria-label="Administration">
	<strong>Administration</strong>
	{#if data.nav.members}<a href={resolve('/admin/members')}>Members</a>{/if}
	{#if data.nav.notifications}<a href={resolve('/admin/notifications')}>Notifications</a>{/if}
	{#if data.nav.quotes}<a href={resolve('/admin/quotes')}>Quotes</a>{/if}
	{#if data.nav.events}<a href={resolve('/admin/events')}>Events</a>{/if}
	{#if data.nav.eventTypes}<a href={resolve('/admin/event-types')}>Event types</a>{/if}
	{#if data.nav.raceTypes}<a href={resolve('/admin/race-types')}>Race types</a>{/if}
	{#if data.nav.forum}<a href={resolve('/admin/forum')}>Forum</a>{/if}
	{#if data.nav.content}<a href={resolve('/admin/content')}>News and Blog</a>{/if}
	{#if data.nav.sponsors}<a href={resolve('/admin/sponsors')}>Sponsors</a>{/if}
	{#if data.nav.documents}<a href={resolve('/admin/documents')}>Documents</a>{/if}
	{#if data.nav.configure}
		<a href={resolve('/admin/classifications')}>Classifications</a>
		<a href={resolve('/admin/roles')}>Roles &amp; permissions</a>
	{/if}
	{#if data.nav.audit}<a href={resolve('/admin/audit')}>Audit log</a>{/if}
</nav>

{@render children()}
