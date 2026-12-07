<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>New member | Administration</title>
</svelte:head>

<main class="page">
	<p><a href={resolve('/admin/members')}>← Members</a></p>
	<h1>New member</h1>
	<p>The member receives an email with a link, valid for 72 hours, to choose their own password.</p>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<form method="post">
		<div class="field">
			<label for="firstName">First name</label>
			<input
				id="firstName"
				name="firstName"
				type="text"
				autocomplete="off"
				required
				value={form?.values?.firstName ?? ''}
			/>
		</div>
		<div class="field">
			<label for="lastName">Last name</label>
			<input
				id="lastName"
				name="lastName"
				type="text"
				autocomplete="off"
				required
				value={form?.values?.lastName ?? ''}
			/>
		</div>
		<div class="field">
			<label for="email">Email address</label>
			<input
				id="email"
				name="email"
				type="email"
				autocomplete="off"
				required
				value={form?.values?.email ?? ''}
			/>
		</div>
		<div class="field">
			<label for="classification">Classification</label>
			<select id="classification" name="classification" required>
				{#each data.classifications as c (c.key)}
					<option
						value={c.key}
						selected={(form?.values?.classification ?? 'general_member') === c.key}
					>
						{c.name}
					</option>
				{/each}
			</select>
		</div>
		<fieldset class="field">
			<legend><strong>Roles</strong> (optional)</legend>
			{#each data.roles as r (r.key)}
				<div>
					<label>
						<input type="checkbox" name="roles" value={r.key} disabled={!r.assignable} />
						{r.name}
					</label>
					<span class="hint">
						{r.description}{r.assignable ? '' : ' (you cannot grant this role)'}
					</span>
				</div>
			{/each}
		</fieldset>
		<button class="btn" type="submit">Create and send invitation</button>
	</form>
</main>
