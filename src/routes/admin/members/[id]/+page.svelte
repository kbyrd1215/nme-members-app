<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/profiles.css';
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

	{#if data.can.edit}
		<section class="card" aria-labelledby="h-join">
			<h2 id="h-join" style="margin-top:0">Date joined the club</h2>
			<p class="hint">
				The date this person became a club member. Only correct it if it was entered wrongly.
			</p>
			<form method="post" action="?/setJoinedOn" class="row">
				<div class="field">
					<label for="joinedOn">Join date</label>
					<input
						id="joinedOn"
						name="joinedOn"
						type="date"
						required
						min="1900-01-01"
						value={m.joinedOn ?? ''}
					/>
				</div>
				<button class="btn" type="submit">Save</button>
			</form>
			{#if !m.joinedOn}<p class="hint">
					No join date is recorded yet, so nothing is shown on this member’s profile.
				</p>{/if}
		</section>
	{/if}

	{#if data.can.edit && data.photoUrl}
		<section class="card" aria-labelledby="h-photo">
			<h2 id="h-photo" style="margin-top:0">Photograph</h2>
			<img
				class="avatar-img avatar-lg"
				src={data.photoUrl}
				alt="This member’s photograph"
				width="96"
				height="96"
				referrerpolicy="no-referrer"
			/>
			<p class="hint">
				Visible to all active members. Remove it if it is not appropriate; the member can upload
				another.
			</p>
			<form method="post" action="?/removePhoto">
				<button class="btn secondary" type="submit">Remove photograph</button>
			</form>
		</section>
	{/if}

	{#if data.contact}
		<section class="card" aria-labelledby="h-contact">
			<h2 id="h-contact" style="margin-top:0">Contact details (private)</h2>
			<p class="hint">
				Visible to administrators only. This does not change what other members see: they see a
				detail only if the member chose to share it.
			</p>
			<dl class="facts">
				<dt>Phone</dt>
				<dd>{data.contact.phone ?? 'Not set'}</dd>
				<dt>Address</dt>
				<dd>
					{#if data.contact.address.length}{#each data.contact.address as line, i (i)}{line}<br
							/>{/each}{:else}Not set{/if}
				</dd>
				<dt>Links</dt>
				<dd>
					{#if data.contact.social.length}
						{#each data.contact.social as l, i (i)}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link, validated as https on save -->
							<a href={l.url} target="_blank" rel="noopener noreferrer nofollow">
								{l.label}<span class="visually-hidden"> (opens in a new tab)</span>
							</a><br />
						{/each}
					{:else}Not set{/if}
				</dd>
			</dl>
			<h3>Contact permissions (set by the member only)</h3>
			<dl class="facts">
				{#each [['Email', data.contact.optIns.email], ['Phone', data.contact.optIns.phone], ['Mail', data.contact.optIns.mail]] as [label, o] (label)}
					<dt>{label}</dt>
					<dd>
						{typeof o === 'object' && o.on ? 'Opted in' : 'Not opted in'}{typeof o === 'object' &&
						o.at
							? ` (changed ${o.at.slice(0, 10)})`
							: ''}
					</dd>
				{/each}
			</dl>
		</section>
	{/if}

	{#if data.effective}
		<section class="card" aria-labelledby="h-eff">
			<h2 id="h-eff" style="margin-top:0">Effective access</h2>
			<p class="hint">
				What this member can open right now, worked out by the same rules the server applies.
			</p>
			<p>
				<strong>Classification:</strong>
				{data.effective.classification.name}.
				<strong>Roles:</strong>
				{data.effective.roles.length ? data.effective.roles.map((r) => r.name).join(', ') : 'none'}.
			</p>
			<table class="simple">
				<thead>
					<tr>
						<th scope="col">Section</th><th scope="col">Access</th><th scope="col">Because</th>
					</tr>
				</thead>
				<tbody>
					{#each data.effective.sections as s (s.key)}
						<tr>
							<td>{s.name}</td>
							<td>{s.open ? 'Can open' : 'Closed'}</td>
							<td>
								{s.via === 'classification'
									? 'Their classification'
									: s.via === 'exception'
										? 'A personal exception'
										: '—'}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<p>
				<strong>Permissions:</strong>
				{data.effective.permissionKeys.length ? data.effective.permissionKeys.join(', ') : 'none'}
			</p>
		</section>

		{#if data.can.grantException}
			<section class="card" aria-labelledby="h-exc">
				<h2 id="h-exc" style="margin-top:0">Exceptions</h2>
				<p class="hint">
					Open one section for this member regardless of their classification. A reason is required
					and recorded in the audit log. You can grant only sections you can open yourself.
				</p>
				{#if data.effective.exceptions.length}
					<ul>
						{#each data.effective.exceptions as e (e.sectionKey)}
							<li>
								<strong>{e.sectionName}</strong> — {e.reason}
								<span class="hint">(by {e.grantedByName}, {e.grantedAt.slice(0, 10)})</span>
								<form method="post" action="?/removeException" style="display:inline">
									<input type="hidden" name="section" value={e.sectionKey} />
									<button class="btn secondary" type="submit">Remove</button>
								</form>
							</li>
						{/each}
					</ul>
				{:else}
					<p>No exceptions.</p>
				{/if}
				{#if data.grantable.length}
					<form method="post" action="?/grantException">
						<div class="field">
							<label for="exc-section">Section</label>
							<select id="exc-section" name="section" required>
								{#each data.grantable as g (g.key)}<option value={g.key}>{g.name}</option>{/each}
							</select>
						</div>
						<div class="field">
							<label for="exc-reason">Reason</label><input
								id="exc-reason"
								name="reason"
								type="text"
								required
								minlength="5"
								maxlength="300"
							/>
						</div>
						<button class="btn" type="submit">Grant access</button>
					</form>
				{/if}
			</section>
		{/if}
	{/if}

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
