<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatWhen } from '#lib/ui/format.js';
	import '#lib/ui/notifications.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const n = $derived(data.n);
</script>

<svelte:head><title>{n.title} | Notifications | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/notifications')}>All notifications</a></p>
	<h1>{n.title}</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<dl class="facts">
		<dt>Sent to</dt>
		<dd>{n.audienceSummary}</dd>
		<dt>From</dt>
		<dd>{n.sender}</dd>
		<dt>Sent</dt>
		<dd>{formatWhen(n.createdAt)}{n.editedAt ? `; edited ${formatWhen(n.editedAt)}` : ''}</dd>
		<dt>Read</dt>
		<dd>{n.read} of {n.recipients} recipients</dd>
		<dt>Status</dt>
		<dd>{n.withdrawnAt ? `Withdrawn ${formatWhen(n.withdrawnAt)}` : 'Visible to recipients'}</dd>
	</dl>

	{#if n.withdrawnAt}
		<section class="card" aria-labelledby="h-msg">
			<h2 id="h-msg" style="margin-top:0">Message</h2>
			<p class="review-box">{n.body}</p>
			<p class="hint">
				A withdrawn notification can no longer be edited. To say something new, send a new
				notification.
			</p>
		</section>
	{:else}
		<section class="card" aria-labelledby="h-edit">
			<h2 id="h-edit" style="margin-top:0">Edit</h2>
			<p class="hint">
				Editing changes the text for everyone who received it. The recipients cannot be changed;
				send a new notification to reach different people.
			</p>
			<form method="post" action="?/edit">
				<div class="field">
					<label for="title">Title</label>
					<input
						id="title"
						name="title"
						type="text"
						maxlength={data.limits.title}
						required
						value={n.title}
					/>
				</div>
				<div class="field">
					<label for="body">Message</label>
					<textarea id="body" name="body" rows="8" maxlength={data.limits.body} required
						>{n.body}</textarea
					>
				</div>
				<button class="btn" type="submit">Save changes</button>
			</form>
		</section>
		<section class="card" aria-labelledby="h-wd">
			<h2 id="h-wd" style="margin-top:0">Withdraw</h2>
			<p class="hint">
				Recipients will no longer see it or count it as unread. The record is kept for the audit
				trail.
			</p>
			<form
				method="post"
				action="?/withdraw"
				onsubmit={(e) => {
					if (!confirm('Withdraw this notification? Recipients will no longer see it.'))
						e.preventDefault();
				}}
			>
				<button class="btn secondary" type="submit">Withdraw notification</button>
			</form>
		</section>
	{/if}
</main>
