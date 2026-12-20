<script lang="ts">
	import { resolve } from '$app/paths';
	import { eventsByDay, monthName, splitChips, WEEKDAYS } from '#lib/events/calendar.js';
	import { formatDateLong, formatTimeRange } from '#lib/events/dates.js';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/calendar.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();

	const byDay = $derived(
		eventsByDay(data.events, data.weeks[0][0].date, data.weeks[data.weeks.length - 1][6].date)
	);
	const agendaDays = $derived(
		[...byDay.entries()].filter(([d, list]) => d.slice(0, 7) === data.month.key && list.length > 0)
	);
	const dayNumber = (d: string) => Number(d.slice(8, 10));
	// Spoken after the visible text of a chip, so the accessible name starts with what is shown (WCAG 2.5.3).
	const when = (e: { startTime: string | null; draft: boolean }) =>
		`${e.startTime ? formatTimeRange(e.startTime, null) : 'all day'}${e.draft ? ', draft' : ''}`;
	const years = $derived(
		Array.from({ length: 11 }, (_, i) => data.month.year - 5 + i).filter(
			(y) => y >= 2000 && y <= 2100
		)
	);
</script>

<svelte:head>
	<title>{data.month.title} | Calendar | North Mississippi Endurance</title>
</svelte:head>

<main class="page wide">
	<h1>Calendar</h1>

	<div class="cal-bar">
		<form method="get" class="cal-nav" aria-label="Change month">
			<input type="hidden" name="view" value={data.view} />
			<button class="btn secondary" type="submit" name="month" value={data.prev}>← Previous</button>
			<button class="btn secondary" type="submit" name="month" value={data.next}>Next →</button>
			<button class="btn secondary" type="submit" name="month" value="">Today</button>
		</form>
		<form method="get" class="cal-nav" aria-label="Go to a month">
			<input type="hidden" name="view" value={data.view} />
			<label for="cal-m" class="visually-hidden">Month</label>
			<select id="cal-m" name="m">
				{#each Array.from({ length: 12 }, (_, i) => i + 1) as m (m)}<option
						value={m}
						selected={m === data.month.number}
					>
						{monthName(m)}
					</option>{/each}
			</select>
			<label for="cal-y" class="visually-hidden">Year</label>
			<select id="cal-y" name="y">
				{#each years as y (y)}<option value={y} selected={y === data.month.year}>{y}</option>{/each}
			</select>
			<button class="btn secondary" type="submit">Go</button>
		</form>
		<form method="get" class="cal-nav" aria-label="Layout">
			<input type="hidden" name="month" value={data.month.key} />
			<button
				class="btn secondary"
				type="submit"
				name="view"
				value="grid"
				aria-pressed={data.view === 'grid'}
			>
				Month grid
			</button>
			<button
				class="btn secondary"
				type="submit"
				name="view"
				value="agenda"
				aria-pressed={data.view === 'agenda'}
			>
				Agenda list
			</button>
		</form>
	</div>

	<h2 class="cal-title" aria-live="polite">{data.month.title}</h2>

	{#if data.types.length > 0}
		<ul class="cal-legend" aria-label="Event types">
			{#each data.types as t (t.id)}<li>
					<TypePill label={t.shortLabel} color={t.color} name={t.name} />
					{t.name}
				</li>{/each}
		</ul>
	{/if}

	<div class="cal cal-view-{data.view}">
		<table class="cal-table" aria-label="{data.month.title} calendar">
			<thead>
				<tr>
					{#each WEEKDAYS as d (d)}<th scope="col">
							<span class="cal-wd-long">{d}</span><span class="cal-wd-short" aria-hidden="true">
								{d.slice(0, 3)}
							</span>
						</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each data.weeks as week, wi (wi)}
					<tr>
						{#each week as day (day.date)}
							{@const chips = splitChips(byDay.get(day.date) ?? [])}
							<td class:out={!day.inMonth} class:today={day.date === data.today}>
								<span class="cal-num">
									<span class="visually-hidden">{formatDateLong(day.date)}</span><span
										aria-hidden="true"
									>
										{dayNumber(day.date)}
									</span>{#if day.date === data.today}<span class="visually-hidden">
											(today)
										</span>{/if}
								</span>
								{#each chips.shown as e (e.id)}
									<a
										class="cal-chip pill-{e.typeColor}"
										class:draft={e.draft}
										href={resolve('/calendar/[id]', { id: e.id })}
									>
										<span class="cal-chip-label">{e.typeLabel}</span>
										<span class="cal-chip-title">{e.title}</span><span class="visually-hidden">
											, {when(e)}
										</span>
									</a>
								{/each}
								{#if chips.more > 0}
									<form method="get" class="cal-more">
										<input type="hidden" name="month" value={data.month.key} />
										<button type="submit" name="view" value="agenda" class="linkish">
											+{chips.more} more<span class="visually-hidden">
												on {formatDateLong(day.date)}, open the agenda list
											</span>
										</button>
									</form>
								{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>

		<div class="cal-agenda">
			{#if agendaDays.length === 0}
				<p>No events in {data.month.title}.</p>
			{:else}
				{#each agendaDays as [date, list] (date)}
					<section id="day-{date}" class:today={date === data.today} aria-labelledby="ag-{date}">
						<h3 id="ag-{date}">{formatDateLong(date)}{date === data.today ? ' (today)' : ''}</h3>
						<ul>
							{#each list as e (e.id)}
								<li>
									<TypePill label={e.typeLabel} color={e.typeColor} name={e.typeName} />
									<a href={resolve('/calendar/[id]', { id: e.id })}>{e.title}</a>
									{#if e.draft}<span class="badge">Draft</span>{/if}
									<span class="meta">
										{e.startTime ? formatTimeRange(e.startTime, e.endTime) : 'All day'}{e.location
											? ` · ${e.location}`
											: ''}
									</span>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			{/if}
		</div>
	</div>

	{#if data.events.length === 0}<p class="hint">Nothing is scheduled in this view.</p>{/if}
	{#if data.canManage}<p class="hint"><a href={resolve('/admin/events')}>Manage events</a></p>{/if}
</main>
