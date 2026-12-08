<script lang="ts">
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();
</script>

<nav class="sitebar" aria-label="Administration">
	<strong>Administration</strong>
	<a href={resolve('/admin/members')}>Members</a>
	{#if data.nav.configure}
		<a href={resolve('/admin/classifications')}>Classifications</a>
		<a href={resolve('/admin/roles')}>Roles &amp; permissions</a>
	{/if}
	{#if data.nav.audit}<a href={resolve('/admin/audit')}>Audit log</a>{/if}
</nav>

{@render children()}
