<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/events.css';
	import '#lib/ui/sponsors.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Sponsors | Administration</title></svelte:head>

<main class="page wide">
	<h1>Sponsors</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p><a class="btn" href={resolve('/admin/sponsors/new')}>Add a sponsor</a></p>

	<form method="get" class="search-box" role="search">
		<div class="field">
			<label for="q">Search by name</label><input
				id="q"
				name="q"
				type="search"
				maxlength="100"
				value={data.q}
			/>
		</div>
		<button class="btn secondary" type="submit">Search</button>
	</form>
	{#if data.q}<form method="get">
			<button class="btn secondary" type="submit">Clear search</button>
		</form>{/if}

	<p class="hint">
		Sponsors show to members in this order. Hidden sponsors keep their place but members cannot see
		them.
	</p>
	<table class="simple">
		<thead>
			<tr>
				<th scope="col">Order</th><th scope="col">Sponsor</th><th scope="col">Logo</th><th
					scope="col"
				>
					Status
				</th><th scope="col">Move</th>
			</tr>
		</thead>
		<tbody>
			{#each data.sponsors as s (s.id)}
				<tr>
					<td>{s.position}</td>
					<td><a href={resolve('/admin/sponsors/[id]', { id: s.id })}>{s.name}</a></td>
					<td>{s.hasLogo ? 'Yes' : 'No'}</td>
					<td>{s.hidden ? 'Hidden' : 'Shown'}</td>
					<td>
						<form method="post" action="?/move" style="display:inline-flex;gap:0.5rem">
							<input type="hidden" name="id" value={s.id} />
							<button class="btn secondary" type="submit" name="direction" value="up">
								Move up<span class="visually-hidden"> {s.name}</span>
							</button>
							<button class="btn secondary" type="submit" name="direction" value="down">
								Move down<span class="visually-hidden"> {s.name}</span>
							</button>
						</form>
					</td>
				</tr>
			{:else}
				<tr>
					<td colspan="5">
						{data.q ? 'No sponsors match that search.' : 'There are no sponsors yet.'}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</main>
