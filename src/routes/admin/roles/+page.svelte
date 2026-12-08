<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const notices: Record<string, string> = { retired: 'Role retired.', restored: 'Role restored.' };
	const notice = $derived(notices[page.url.searchParams.get('notice') ?? ''] ?? null);
	const chosen = $derived(new Set(form?.values?.permissionKeys ?? []));
</script>

<svelte:head><title>Roles &amp; permissions | Administration</title></svelte:head>

<main class="page wide">
	<h1>Roles &amp; permissions</h1>
	<p>
		A role is a named set of permissions. A member can hold several roles. Permissions are defined
		by the application; you build roles from them.
	</p>
	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<table class="simple">
		<thead>
			<tr>
				<th scope="col">Role</th><th scope="col">Description</th><th scope="col">Permissions</th><th
					scope="col"
				>
					Members
				</th><th scope="col">Two-factor</th><th scope="col">Status</th><th scope="col">
					<span class="visually-hidden">Actions</span>
				</th>
			</tr>
		</thead>
		<tbody>
			{#each data.roles as r (r.id)}
				<tr>
					<td>
						<a href={resolve('/admin/roles/[id]', { id: r.id })}>{r.name}</a>{#if r.isSystem}
							<span class="badge">built in</span>{/if}
					</td>
					<td>{r.description || '—'}</td>
					<td>{r.permissionCount}</td>
					<td>{r.holderCount}</td>
					<td>{r.requires2fa ? 'Required' : 'Optional'}</td>
					<td><span class="badge">{r.retiredAt ? 'retired' : 'active'}</span></td>
					<td>
						{#if r.retiredAt}
							<form method="post" action="?/restore">
								<input type="hidden" name="id" value={r.id} /><button
									class="btn secondary"
									type="submit"
								>
									Restore
								</button>
							</form>
						{:else if !r.isSystem}
							<form
								method="post"
								action="?/retire"
								onsubmit={(e) => {
									if (!confirm(`Retire ${r.name}? It can be restored later.`)) e.preventDefault();
								}}
							>
								<input type="hidden" name="id" value={r.id} /><button
									class="btn secondary"
									type="submit"
								>
									Retire
								</button>
							</form>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>

	<section class="card" aria-labelledby="h-new">
		<h2 id="h-new" style="margin-top:0">New role</h2>
		<form method="post" action="?/create">
			<div class="field">
				<label for="name">Name</label><input
					id="name"
					name="name"
					type="text"
					required
					value={form?.values?.name ?? ''}
				/>
			</div>
			<div class="field">
				<label for="desc">Description</label><input
					id="desc"
					name="description"
					type="text"
					value={form?.values?.description ?? ''}
				/>
			</div>
			<div class="field">
				<label>
					<input type="checkbox" name="requires2fa" checked={form?.values?.requires2fa ?? false} /> Members
					with this role must use two-factor sign-in
				</label>
			</div>
			{#each data.groups as g (g.name)}
				<fieldset class="plain">
					<legend>{g.name}</legend>
					{#each g.items as p (p.key)}
						<div>
							<label>
								<input
									type="checkbox"
									name="permissions"
									value={p.key}
									checked={chosen.has(p.key)}
									disabled={!p.canGrant}
								/> <code>{p.key}</code>
							</label>
							<span class="hint">
								{p.description}{p.canGrant ? '' : ' (you do not hold this permission)'}
							</span>
						</div>
					{/each}
				</fieldset>
			{/each}
			<button class="btn" type="submit">Create role</button>
		</form>
	</section>
</main>
