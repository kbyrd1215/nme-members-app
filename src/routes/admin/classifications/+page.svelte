<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const notices: Record<string, string> = {
		retired: 'Classification retired.',
		restored: 'Classification restored.'
	};
	const notice = $derived(notices[page.url.searchParams.get('notice') ?? ''] ?? null);
</script>

<svelte:head><title>Classifications | Administration</title></svelte:head>

<main class="page wide">
	<h1>Classifications</h1>
	<p>
		A classification says what a person is in the club. It decides which sections of the application
		they can open. Roles are separate.
	</p>
	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<table class="simple">
		<thead>
			<tr>
				<th scope="col">Name</th><th scope="col">Description</th><th scope="col">Members</th><th
					scope="col"
				>
					Two-factor
				</th><th scope="col">Status</th><th scope="col">
					<span class="visually-hidden">Actions</span>
				</th>
			</tr>
		</thead>
		<tbody>
			{#each data.classifications as c (c.id)}
				<tr>
					<td>
						<a href={resolve('/admin/classifications/[id]', { id: c.id })}>
							{c.name}
						</a>{#if c.isSystem}
							<span class="badge">built in</span>{/if}
					</td>
					<td>{c.description || '—'}</td>
					<td>{c.memberCount}</td>
					<td>{c.requires2fa ? 'Required' : 'Optional'}</td>
					<td><span class="badge">{c.retiredAt ? 'retired' : 'active'}</span></td>
					<td>
						{#if c.retiredAt}
							<form method="post" action="?/restore">
								<input type="hidden" name="id" value={c.id} /><button
									class="btn secondary"
									type="submit"
								>
									Restore
								</button>
							</form>
						{:else if !c.isSystem}
							<form
								method="post"
								action="?/retire"
								onsubmit={(e) => {
									if (!confirm(`Retire ${c.name}? It can be restored later.`)) e.preventDefault();
								}}
							>
								<input type="hidden" name="id" value={c.id} /><button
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
		<h2 id="h-new" style="margin-top:0">New classification</h2>
		<p class="hint">It starts with no sections open. Choose its sections on the next screen.</p>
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
					with this classification must use two-factor sign-in
				</label>
			</div>
			<button class="btn" type="submit">Create</button>
		</form>
	</section>
</main>
