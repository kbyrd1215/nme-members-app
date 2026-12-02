// Replace the contents of svelte.config.js with this file, or merge the "adapter" and "csp" parts.
// If "sv create" generated a different preprocess import, keep the one it generated.
import adapter from '@sveltejs/adapter-netlify';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter(),
		// Content Security Policy. SvelteKit adds nonces and hashes for its own scripts ("auto" mode).
		// 'unsafe-inline' for styles is needed because Svelte injects small inline styles.
		// Phase 6 and 7 will add the R2 file domain to img-src and connect-src for uploads.
		csp: {
			mode: 'auto',
			directives: {
				'default-src': ['self'],
				'script-src': ['self'],
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'data:', 'blob:'],
				'font-src': ['self', 'data:'],
				'connect-src': ['self'],
				'object-src': ['none'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'frame-ancestors': ['none']
			}
		}
	}
};

export default config;
