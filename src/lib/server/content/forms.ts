import { formString } from '../forms.js';
import { MAX_LINKS } from '../../content/limits.js';
import type { ArticleInput } from './rules.js';

/** Reads the article form in one place so "create" and "save" accept exactly the same fields. */
export function readArticleForm(f: FormData): ArticleInput {
	const links: { label: string; url: string }[] = [];
	for (let i = 1; i <= MAX_LINKS + 1; i++)
		links.push({ label: formString(f, `linkLabel${i}`), url: formString(f, `linkUrl${i}`) });
	return {
		title: formString(f, 'title'),
		excerpt: formString(f, 'excerpt'),
		body: formString(f, 'body'),
		authorId: formString(f, 'authorId'),
		publishedOn: formString(f, 'publishedOn'),
		links
	};
}
