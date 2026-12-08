<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/ui.css';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();
</script>

{#if data.me}
	<header class="sitebar">
		<a href={resolve('/')} class="grow"><strong>North Mississippi Endurance</strong></a>
		{#if data.me.canDirectory}<a href={resolve('/directory')}>Directory</a>{/if}
		<a href={resolve('/profile')}>My profile</a>
		{#if data.me.canAdmin}<a href={resolve('/admin/members')}>Admin</a>{/if}
		<a href={resolve('/account/security')}>Account security</a>
		<span>{data.me.name}</span>
		<form method="post" action="/logout">
			<button class="linklike" type="submit">Sign out</button>
		</form>
	</header>
{/if}

{@render children()}
