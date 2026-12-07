<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	console.log(data.members);
</script>

<svelte:head>
	<title>Members | Administration</title>
</svelte:head>

<main class="page wide">
	<h1>Members</h1>
	<form method="get" class="row" role="search">
		<div class="field">
			<label for="q">Search name or email</label>
			<input id="q" name="q" type="search" value={data.q} />
		</div>
		<div class="field">
			<label for="status">Status</label>
			<select id="status" name="status">
				<option value="" selected={data.status === ''}>All</option>
				<option value="active" selected={data.status === 'active'}>Active</option>
				<option value="invited" selected={data.status === 'invited'}>Invited</option>
				<option value="deactivated" selected={data.status === 'deactivated'}>Deactivated</option>
			</select>
		</div>
		<div class="field"><button class="btn secondary" type="submit">Filter</button></div>
		{#if data.canCreate}<div class="field">
				<a class="btn" href={resolve('/admin/members/new')}>New member</a>
			</div>{/if}
	</form>

	<table class="simple">
		<caption class="hint" style="text-align:left">
			{data.members.length} member{data.members.length === 1 ? '' : 's'}
		</caption>
		<thead>
			<tr>
				<th scope="col">Name</th><th scope="col">Email</th><th scope="col">Classification</th><th
					scope="col"
				>
					Roles
				</th><th scope="col">Status</th>
			</tr>
		</thead>
		<tbody>
			{#each data.members as m (m.id)}
				<tr>
					<td>
						<a href={resolve('/admin/members/[id]', { id: m.id })}>{m.name}</a>
						{#if m.anonymous}<span class="badge">shown as anonymous</span>{/if}
					</td>
					<td>{m.email}</td>
					<td>{m.classification}</td>
					<td>{m.roles.join(', ') || '—'}</td>
					<td><span class="badge">{m.status}</span></td>
				</tr>
			{:else}
				<tr><td colspan="5">No members match.</td></tr>
			{/each}
		</tbody>
	</table>
</main>
