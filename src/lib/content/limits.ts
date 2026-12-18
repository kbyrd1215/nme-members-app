// Browser-safe limits for articles (Phase 9b, decision P9-06). The server rules use the same numbers.
export const TITLE_MAX = 120;
export const EXCERPT_MAX = 200;
export const NEWS_BODY_MAX = 5000;
export const BLOG_BODY_MAX = 20000;
export const LINK_LABEL_MAX = 60;
export const MAX_LINKS = 3;
export const COVER_ALT_MAX = 150;
export const LIST_PAGE_SIZE = 10;
export const ADMIN_PAGE_SIZE = 25;
export type ArticleKind = 'news' | 'blog';
export const bodyMax = (kind: ArticleKind): number =>
	kind === 'news' ? NEWS_BODY_MAX : BLOG_BODY_MAX;
export const kindName = (kind: ArticleKind): string => (kind === 'news' ? 'News' : 'Blog');
