<script lang="ts">
	import { resolve } from '$app/paths';
	import { RSVP_LABELS } from '#lib/events/calendar.js';
	import { formatDateRange, formatTimeRange } from '#lib/events/dates.js';
	import { formatWhen } from '#lib/ui/format.js';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/dashboard.css';
	import '#lib/ui/events.css';
	import '#lib/ui/content.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const excerpt = (s: string) => (s.length > 140 ? `${s.slice(0, 140).trimEnd()}…` : s);
</script>

<svelte:head>
	<title>Home | North Mississippi Endurance</title>
</svelte:head>

<main class="page wide">
	<h1>Welcome, {data.firstName}</h1>

	<div
		class={data.showSetup || data.showEvents || data.showRaces || data.showForum || data.showNews
			? 'dash'
			: 'dash dash-single'}
	>
		{#if data.showSetup || data.showEvents || data.showRaces || data.showForum || data.showNews}
			<div class="dash-main">
				{#if data.showSetup}<section class="card" aria-labelledby="h-setup">
						<h2 id="h-setup" style="margin-top:0">Set up your profile</h2>
						<p>Take a minute to make the directory work for you:</p>
						<ul>
							<li>Add a photograph.</li>
							<li>
								Choose who can see your email, phone, address and social links. Everything is
								private until you change it.
							</li>
							<li>Choose your contact permissions. All are off until you turn them on.</li>
						</ul>
						<div class="row-actions">
							<a class="btn" href={resolve('/profile/edit')}>Open my profile settings</a>
							<form method="post" action="?/dismissSetup">
								<button class="btn secondary" type="submit">Dismiss</button>
							</form>
						</div>
					</section>{/if}

				{#if data.showEvents}
					<section class="card" aria-labelledby="h-events">
						<h2 id="h-events" style="margin-top:0">Upcoming events</h2>
						{#if data.events.length === 0}
							<p>No upcoming events.</p>
						{:else}
							<ul class="dash-notes">
								{#each data.events as e (e.id)}
									<li>
										<TypePill label={e.typeLabel} color={e.typeColor} name={e.typeName} />
										<a href={resolve('/calendar/[id]', { id: e.id })}>{e.title}</a>
										{#if e.draft}<span class="badge">Draft</span>{/if}
										{#if e.rsvpEnabled && !e.draft}<span class="meta">
												{e.myRsvp
													? `Your RSVP: ${RSVP_LABELS[e.myRsvp]}`
													: 'RSVP open: you have not responded'}
											</span>{/if}
										<span class="meta">
											{formatDateRange(e)}{e.startTime
												? ` · ${formatTimeRange(e.startTime, e.endTime)}`
												: ' · All day'}{e.location ? ` · ${e.location}` : ''}
										</span>
									</li>
								{/each}
							</ul>
						{/if}
						<p><a href={resolve('/calendar')}>Open the calendar</a></p>
					</section>
				{/if}

				{#if data.showNews}
					<section class="card" aria-labelledby="h-news">
						<h2 id="h-news" style="margin-top:0">Recent news &amp; blog</h2>
						{#if data.news.length === 0}
							<p>No news yet.</p>
						{:else}
							<ul class="dash-notes">
								{#each data.news as n (n.id)}
									<li class="news-panel-item">
										<span class="badge">{n.kind === 'news' ? 'News' : 'Blog'}</span>
										<a href={resolve('/news/a/[id]', { id: n.id })}>{n.title}</a>
										<span class="meta">{n.dateText}</span>
										{#if n.excerpt}<span class="dash-excerpt">{excerpt(n.excerpt)}</span>{/if}
									</li>
								{/each}
							</ul>
						{/if}
						<p>
							<a href={resolve('/news')}>All news</a> · <a href={resolve('/news/blog')}>Blog</a>
						</p>
					</section>
				{/if}

				{#if data.showRaces}
					<section class="card" aria-labelledby="h-races">
						<h2 id="h-races" style="margin-top:0">Upcoming member races</h2>
						{#if data.races.length === 0}
							<p>No upcoming races.</p>
						{:else}
							<ul class="dash-notes">
								{#each data.races as r (r.id)}
									<li>
										<TypePill label={r.typeLabel} color={r.typeColor} name={r.typeName} />
										<a href={resolve('/races/[id]', { id: r.id })}>{r.name}</a>
										{#if r.mine}<span class="meta">You’re entered</span>{/if}
										<span class="meta">
											{formatDateRange(r)}{r.location ? ` · ${r.location}` : ''}
										</span>
									</li>
								{/each}
							</ul>
						{/if}
						<p><a href={resolve('/races')}>All races</a></p>
					</section>
				{/if}

				{#if data.showForum}
					<section class="card" aria-labelledby="h-forum">
						<h2 id="h-forum" style="margin-top:0">Recent discussions</h2>
						{#if data.discussions.length === 0}
							<p>No discussions yet.</p>
						{:else}
							<ul class="dash-notes">
								{#each data.discussions as d (d.id)}
									<li>
										<a href={resolve('/forum/t/[id]', { id: d.id })}>{d.title}</a>
										<span class="meta">
											{d.categoryName} · {d.lastPosterName} · {d.lastActivity}
										</span>
									</li>
								{/each}
							</ul>
						{/if}
						<p><a href={resolve('/forum')}>Open the forum</a></p>
					</section>
				{/if}
			</div>
		{/if}

		<div class="dash-side">
			<section class="card" aria-labelledby="h-notes">
				<h2 id="h-notes" style="margin-top:0">Notifications</h2>
				<p class="hint">
					{data.unread === 0 ? 'No unread notifications.' : `${data.unread} unread`}
				</p>
				{#if data.latest.length === 0}
					<p>Nothing yet.</p>
				{:else}
					<ul class="dash-notes">
						{#each data.latest as n (n.id)}
							<li>
								<strong>{n.title}</strong>
								{#if !n.read}<span class="badge">Unread</span>{/if}
								<span class="meta">{formatWhen(n.createdAt)} · From {n.sender}</span>
								<span class="dash-excerpt">{excerpt(n.body)}</span>
							</li>
						{/each}
					</ul>
				{/if}
				<p><a href={resolve('/notifications')}>All notifications</a></p>
			</section>

			<section class="card" aria-labelledby="h-short">
				<h2 id="h-short" style="margin-top:0">Shortcuts</h2>
				<ul class="dash-links">
					{#each data.shortcuts as s (s.href)}
						<li><a href={resolve(s.href)}>{s.label}</a></li>
					{/each}
				</ul>
			</section>

			{#if data.quote}
				<figure class="quote">
					<blockquote><p>{data.quote.text}</p></blockquote>
					{#if data.quote.author}<figcaption>— {data.quote.author}</figcaption>{/if}
				</figure>
			{/if}
		</div>
	</div>
</main>
