<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const r = $derived(data.role);
	const held = $derived(new Set(r.permissionKeys));
</script>

<svelte:head><title>{r.name} | Roles</title></svelte:head>

<main class="page">
	<p><a href={resolve('/admin/roles')}>← Roles &amp; permissions</a></p>
	<h1>
		{r.name}
		{#if r.retiredAt}<span class="badge">retired</span>{/if}{#if r.locked}<span class="badge">
				locked
			</span>{/if}
	</h1>
	{#if r.locked}<p>
			The System Administrator role always holds every permission and cannot be edited, renamed or
			retired.
		</p>{/if}
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<section class="card" aria-labelledby="h-det">
		<h2 id="h-det" style="margin-top:0">Details</h2>
		<form method="post" action="?/details">
			<div class="field">
				<label for="name">Name</label><input
					id="name"
					name="name"
					type="text"
					required
					value={r.name}
					disabled={r.locked}
				/>
			</div>
			<div class="field">
				<label for="desc">Description</label><input
					id="desc"
					name="description"
					type="text"
					value={r.description}
					disabled={r.locked}
				/>
			</div>
			<div class="field">
				<label>
					<input
						type="checkbox"
						name="requires2fa"
						checked={r.requires2fa}
						disabled={r.locked || r.twoFactorLocked}
					/> Members with this role must use two-factor sign-in
				</label>
				{#if r.twoFactorLocked}<p class="hint">Always required for this administrator role.</p>{/if}
				{#if r.twoFactorLocked && !r.locked}<input
						type="hidden"
						name="requires2fa"
						value="on"
					/>{/if}
			</div>
			{#if !r.locked}<button class="btn" type="submit">Save details</button>{/if}
		</form>
	</section>

	<section class="card" aria-labelledby="h-perm">
		<h2 id="h-perm" style="margin-top:0">Permissions</h2>
		<p class="hint">
			You can add only permissions that you hold yourself. A change applies to everyone holding the
			role on their next click.
		</p>
		<form method="post" action="?/permissions">
			{#each data.groups as g (g.name)}
				<fieldset class="plain">
					<legend>{g.name}</legend>
					{#each g.items as p (p.key)}
						{@const has = held.has(p.key)}
						<div>
							<label>
								<input
									type="checkbox"
									name="permissions"
									value={p.key}
									checked={has}
									disabled={r.locked || (!p.canGrant && !has)}
								/>
								<code>{p.key}</code>
							</label>
							<span class="hint">
								{p.description}{!p.canGrant && !has ? ' (you do not hold this permission)' : ''}
							</span>
						</div>
					{/each}
				</fieldset>
			{/each}
			{#if !r.locked}<button class="btn" type="submit">Save permissions</button>{/if}
		</form>
	</section>

	<section class="card" aria-labelledby="h-hold">
		<h2 id="h-hold" style="margin-top:0">Members with this role ({r.holders.length})</h2>
		{#if r.holders.length === 0}
			<p>No one holds this role.</p>
		{:else}
			<ul>
				{#each r.holders as h (h.memberId)}
					<li>
						<a href={resolve('/admin/members/[id]', { id: h.memberId })}>
							{h.firstName}
							{h.lastName}
						</a> <span class="badge">{h.status}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>
