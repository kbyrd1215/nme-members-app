<script lang="ts">
	import '#lib/ui/events.css';
	let { label, color, name }: { label: string; color: string; name: string } = $props();
</script>

<span class="pill pill-{color}" title={name}>{label}</span><span class="visually-hidden">
	({name})
</span>
