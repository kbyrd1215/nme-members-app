<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/profiles.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const m = $derived(data.me);
	const err = (section: string) => (form?.section === section ? form.message : null);
	// After a failed save, show what the member typed; otherwise show what is stored.
	const v = $derived(form?.section === 'details' && form.values ? form.values : null);
	const links = $derived(
		Array.from(
			{ length: data.maxLinks },
			(_, i) => (v ? v.links[i] : m.links[i]) ?? { label: '', url: '' }
		)
	);
</script>

<svelte:head><title>Edit profile | North Mississippi Endurance</title></svelte:head>

<main class="page">
	<p><a href={resolve('/profile')}>← My profile</a></p>
	<h1>Edit profile</h1>
	<p>
		Your name and classification are managed by a club administrator. Ask an administrator if either
		needs a correction.
	</p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}

	<section class="card" aria-labelledby="h-details">
		<h2 id="h-details" style="margin-top:0">Your details</h2>
		{#if err('details')}<p class="error" role="alert">{err('details')}</p>{/if}
		<form method="post" action="?/details">
			<div class="field">
				<label for="phone">Phone number</label>
				<input
					id="phone"
					name="phone"
					type="tel"
					autocomplete="tel"
					value={v ? v.phone : m.phone}
					aria-describedby="phone-hint"
				/>
				<p id="phone-hint" class="hint">Digits, spaces and + ( ) - . only.</p>
			</div>
			<fieldset class="plain">
				<legend>Mailing address</legend>
				<div class="field">
					<label for="line1">Street address</label><input
						id="line1"
						name="line1"
						type="text"
						autocomplete="address-line1"
						value={v ? v.address.line1 : m.address.line1}
					/>
				</div>
				<div class="field">
					<label for="line2">Second address line</label><input
						id="line2"
						name="line2"
						type="text"
						autocomplete="address-line2"
						value={v ? v.address.line2 : m.address.line2}
					/>
				</div>
				<div class="field">
					<label for="city">City</label><input
						id="city"
						name="city"
						type="text"
						autocomplete="address-level2"
						value={v ? v.address.city : m.address.city}
					/>
				</div>
				<div class="field">
					<label for="region">State or region</label><input
						id="region"
						name="region"
						type="text"
						autocomplete="address-level1"
						value={v ? v.address.region : m.address.region}
					/>
				</div>
				<div class="field">
					<label for="postalCode">Postal code</label><input
						id="postalCode"
						name="postalCode"
						type="text"
						autocomplete="postal-code"
						value={v ? v.address.postalCode : m.address.postalCode}
					/>
				</div>
			</fieldset>
			<fieldset class="plain">
				<legend>Links (up to {data.maxLinks})</legend>
				<p class="hint">
					For example Strava or Instagram. Addresses must start with https://. The label is
					optional.
				</p>
				{#each links as l, i (i)}
					<div class="rowgrid">
						<div class="field">
							<label for={`label${i}`}>Label {i + 1}</label><input
								id={`label${i}`}
								name={`label${i}`}
								type="text"
								maxlength="30"
								value={l.label}
							/>
						</div>
						<div class="field">
							<label for={`url${i}`}>Web address {i + 1}</label><input
								id={`url${i}`}
								name={`url${i}`}
								type="url"
								inputmode="url"
								placeholder="https://"
								value={l.url}
							/>
						</div>
					</div>
				{/each}
			</fieldset>
			<button class="btn" type="submit">Save details</button>
		</form>
	</section>

	<section class="card" aria-labelledby="h-priv">
		<h2 id="h-priv" style="margin-top:0">Who can see what</h2>
		<p class="hint">
			Your name, classification and join date are always visible to other active members. Each item
			below is visible only to you unless you choose to share it with all active members.
		</p>
		{#if err('privacy')}<p class="error" role="alert">{err('privacy')}</p>{/if}
		<form method="post" action="?/privacy">
			{#each [['showEmail', 'Email address', m.show.email], ['showPhone', 'Phone number', m.show.phone], ['showAddress', 'Mailing address', m.show.address], ['showSocial', 'Links', m.show.social]] as [name, label, current] (name)}
				<div class="field">
					<label for={name}>{label}</label>
					<select id={name} {name}>
						<option value="private" selected={current === 'private'}>Only me</option>
						<option value="members" selected={current === 'members'}>All active members</option>
					</select>
				</div>
			{/each}
			<button class="btn" type="submit">Save privacy choices</button>
		</form>
	</section>

	<section class="card" aria-labelledby="h-opt">
		<h2 id="h-opt" style="margin-top:0">Club contact permissions</h2>
		<p class="hint">
			The club does not currently send promotional messages. These choices record your permission
			for the future, and they are all off until you turn them on. They are separate from who can
			see your details above. Account messages, such as invitations, password resets and security
			notices, are always sent and do not depend on these choices.
		</p>
		{#if err('optins')}<p class="error" role="alert">{err('optins')}</p>{/if}
		<form method="post" action="?/optins">
			<div class="field">
				<label>
					<input type="checkbox" name="optInEmail" checked={m.optIn.email} /> The club may contact
					me by email at {m.email}
				</label>
			</div>
			<div class="field">
				<label>
					<input
						type="checkbox"
						name="optInPhone"
						checked={m.optIn.phone}
						disabled={!m.hasPhone && !m.optIn.phone}
					/> The club may contact me by phone, including text messages
				</label>
				{#if !m.hasPhone}<p class="hint">Save a phone number first.</p>{/if}
			</div>
			<div class="field">
				<label>
					<input
						type="checkbox"
						name="optInMail"
						checked={m.optIn.mail}
						disabled={!m.hasAddress && !m.optIn.mail}
					/> The club may contact me by postal mail
				</label>
				{#if !m.hasAddress}<p class="hint">Save a mailing address (street and city) first.</p>{/if}
			</div>
			<button class="btn" type="submit">Save contact permissions</button>
		</form>
	</section>
</main>
