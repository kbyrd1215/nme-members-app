<script lang="ts">
	import { resolve } from '$app/paths';
	import LogoUploader from '#lib/ui/LogoUploader.svelte';
	import SponsorForm from '#lib/ui/SponsorForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const s = $derived(data.s);
	const values = $derived(
		form?.values ?? {
			name: s.name,
			description: s.description,
			websiteUrl: s.websiteUrl,
			notes: s.notes
		}
	);
</script>

<svelte:head><title>{s.name} | Sponsors | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/sponsors')}>All sponsors</a></p>
	<h1>{s.name}</h1>
	{#if s.hidden}<p class="badge">Hidden from members</p>{/if}
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<SponsorForm {values} action="?/save" submitLabel="Save changes" />

	<section class="card" aria-labelledby="h-logo">
		<h2 id="h-logo" style="margin-top:0">Logo</h2>
		{#if data.logoUrl}
			<p>
				<img
					src={data.logoUrl}
					alt="Current logo of {s.name}"
					style="max-width:240px;max-height:160px"
				/>
			</p>
		{:else if s.hasLogo}
			<p class="hint">A logo is saved but cannot be shown right now.</p>
		{:else}
			<p class="hint">No logo yet.</p>
		{/if}
		<LogoUploader sponsorId={s.id} enabled={data.uploadsEnabled} hasLogo={s.hasLogo} />
		{#if s.hasLogo}
			<form method="post" action="?/removeLogo">
				<button class="btn secondary" type="submit">Remove the logo</button>
			</form>
		{/if}
	</section>

	<section class="card" aria-labelledby="h-vis">
		<h2 id="h-vis" style="margin-top:0">Showing to members</h2>
		{#if s.hidden}
			<form method="post" action="?/show">
				<button class="btn" type="submit">Show this sponsor</button>
			</form>
		{:else}
			<p class="hint">
				Hiding keeps the sponsor and its place in the order, but members cannot see it or open its
				page.
			</p>
			<form method="post" action="?/hide">
				<button class="btn secondary" type="submit">Hide this sponsor</button>
			</form>
		{/if}
	</section>

	<section class="card" aria-labelledby="h-del">
		<h2 id="h-del" style="margin-top:0">Delete</h2>
		<p>
			Deleting is permanent and removes the logo. Use Hide instead if you may want this sponsor
			back.
		</p>
		<form method="post" action="?/delete">
			<p>
				<label>
					<input type="checkbox" name="confirm" value="yes" /> I understand and want to delete this sponsor
				</label>
			</p>
			<button class="btn secondary" type="submit">Delete sponsor</button>
		</form>
	</section>
</main>
