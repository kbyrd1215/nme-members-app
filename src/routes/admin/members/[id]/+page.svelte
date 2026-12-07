<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const m = $derived(data.member);
	const fullName = $derived(`${m.firstName} ${m.lastName}`);
	const held = $derived(new Set(m.roleKeys));
</script>

<svelte:head>
	<title>{fullName} | Administration</title>
</svelte:head>

<main class="page">
	<p><a href={resolve('/admin/members')}>← Members</a></p>
	<h1>{fullName}</h1>
	<p>
		{m.email} · <span class="badge">{m.status}</span>
		{#if m.anonymized}<span class="badge">shown as anonymous to other members</span>{/if}
		{#if m.twoFactorEnabled}<span class="badge">two-factor on</span>{/if}
		{#if data.isSelf}<span class="badge">this is you</span>{/if}
	</p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	{#if data.can.edit}
		<section class="card" aria-labelledby="h-name">
			<h2 id="h-name" style="margin-top:0">Name</h2>
			<form method="post" action="?/updateName" class="row">
				<div class="field">
					<label for="fn">First name</label><input
						id="fn"
						name="firstName"
						type="text"
						required
						value={m.firstName}
					/>
				</div>
				<div class="field">
					<label for="ln">Last name</label><input
						id="ln"
						name="lastName"
						type="text"
						required
						value={m.lastName}
					/>
				</div>
				<div class="field"><button class="btn secondary" type="submit">Save name</button></div>
			</form>
		</section>
	{/if}

	{#if data.can.classify}
		<section class="card" aria-labelledby="h-class">
			<h2 id="h-class" style="margin-top:0">Classification</h2>
			<form method="post" action="?/setClassification" class="row">
				<div class="field">
					<label for="cls">Classification</label>
					<select id="cls" name="classification">
						{#each data.classifications as c (c.key)}<option
								value={c.key}
								selected={c.key === m.classificationKey}
							>
								{c.name}
							</option>{/each}
					</select>
				</div>
				<div class="field">
					<button class="btn secondary" type="submit">Save classification</button>
				</div>
			</form>
		</section>
	{/if}

	<section class="card" aria-labelledby="h-roles">
		<h2 id="h-roles" style="margin-top:0">Roles</h2>
		{#if data.can.assignRole && !data.isSelf}
			<form method="post" action="?/setRoles">
				{#each data.roles as r (r.key)}
					<div>
						<label>
							<input
								type="checkbox"
								name="roles"
								value={r.key}
								checked={held.has(r.key)}
								disabled={!r.assignable}
							/>
							{r.name}
						</label>
						{#if !r.assignable}<span class="hint"> (you cannot change this role)</span>{/if}
						<!-- A disabled box is not submitted, so keep the roles this admin may not change. -->
						{#if !r.assignable && held.has(r.key)}<input
								type="hidden"
								name="roles"
								value={r.key}
							/>{/if}
					</div>
				{/each}
				<p><button class="btn secondary" type="submit">Save roles</button></p>
			</form>
		{:else}
			<p>
				{data.roles
					.filter((r) => held.has(r.key))
					.map((r) => r.name)
					.join(', ') || 'No roles.'}
			</p>
			{#if data.isSelf}<p class="hint">
					You cannot change your own roles. Ask another administrator.
				</p>{/if}
		{/if}
	</section>

	<section class="card" aria-labelledby="h-acct">
		<h2 id="h-acct" style="margin-top:0">Account</h2>
		<div class="row">
			{#if m.status === 'invited' && data.can.resend}
				<form method="post" action="?/resendInvite">
					<button class="btn secondary" type="submit">Resend invitation</button>
				</form>
			{/if}
			{#if m.status !== 'deactivated' && data.can.deactivate && !data.isSelf}
				<form method="post" action="?/deactivate">
					<button class="btn secondary" type="submit">Deactivate</button>
				</form>
			{/if}
			{#if m.status === 'deactivated' && data.can.reactivate}
				<form method="post" action="?/reactivate">
					<button class="btn secondary" type="submit">Reactivate</button>
				</form>
			{/if}
			{#if m.twoFactorEnabled && data.can.reset2fa && !data.isSelf}
				<form method="post" action="?/reset2fa">
					<button class="btn secondary" type="submit">Reset two-factor</button>
				</form>
			{/if}
		</div>
		<p class="hint">
			Deactivating signs the member out everywhere and keeps their history. Reactivating emails them
			a link to choose a password.
		</p>
	</section>

	{#if data.can.anonymize}
		<section class="card" aria-labelledby="h-anon">
			<h2 id="h-anon" style="margin-top:0">Display as anonymous</h2>
			<p>
				Other members see “Anonymous member” instead of this person’s name, including on past posts
				and results. You and the member still see the real name. This can be reversed.
			</p>
			{#if m.anonymized}
				<form method="post" action="?/removeAnonymity">
					<button class="btn secondary" type="submit">Show under their own name again</button>
				</form>
			{:else}
				<form method="post" action="?/anonymize">
					<button class="btn secondary" type="submit">Show as anonymous</button>
				</form>
			{/if}
		</section>
	{/if}

	{#if data.can.delete && !data.isSelf}
		<section class="card" aria-labelledby="h-del">
			<h2 id="h-del" style="margin-top:0">Delete</h2>
			{#if m.hasHistory}
				<p>
					This member has history in the application, so they cannot be deleted. Deactivate them, or
					show them as anonymous.
				</p>
			{:else}
				<p>This member never signed in, so the account can be deleted. This cannot be undone.</p>
				<form method="post" action="?/delete">
					<button class="btn danger" type="submit">Delete this account</button>
				</form>
			{/if}
		</section>
	{/if}
</main>
