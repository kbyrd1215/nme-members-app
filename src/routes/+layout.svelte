<script lang="ts">
	import { resolve } from '$app/paths';
	import { HELP_EMAIL, HELP_HREF } from '#lib/help.js';
	import '#lib/ui/ui.css';
	import '#lib/ui/notifications.css';
	import { unreadBadge, unreadLabel } from '#lib/ui/unread.js';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();
</script>

{#if data.me}
	<a class="skip-link" href="#content">Skip to the page content</a>
	<header>
		<nav class="sitebar" aria-label="Main">
			<a href={resolve('/')} class="grow"><strong>North Mississippi Endurance</strong></a>
			{#if data.me.canDirectory}<a href={resolve('/directory')}>Directory</a>{/if}
			<a href={resolve('/notifications')} aria-label={unreadLabel(data.me.unread)}>
				Notifications{#if data.me.unread > 0}<span class="bell-badge" aria-hidden="true">
						{unreadBadge(data.me.unread)}
					</span>{/if}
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
