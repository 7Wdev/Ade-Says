import type { SearchIndexDocument } from '../../../types/search';

/** Connects the static archive and search field without rebuilding the article cards. */
export function installBlogSearch(root: HTMLElement) {
  const indexUrl = root.dataset.indexUrl;
  const initialCount = Number(root.dataset.articleCount);
  const input = root.querySelector<HTMLInputElement>('#blog-search');
  const count = root.querySelector<HTMLElement>('[data-search-count]');
  const loading = root.querySelector<HTMLElement>('[data-search-loading]');
  const error = root.querySelector<HTMLElement>('[data-search-error]');
  const archive = root.closest('.blog-page');
  const cards = Array.from(archive?.querySelectorAll<HTMLElement>('[data-blog-results] [data-post-id]') ?? []);
  const empty = archive?.querySelector<HTMLElement>('[data-blog-empty]');

  if (!indexUrl || !input || !count || !loading || !error || !empty) return;

  let search: ((query: string) => string[]) | undefined;
  let pending: Promise<void> | undefined;
  let paintFrame = 0;

  const renderResults = (query: string, ids: string[]) => {
    const order = new Map(ids.map((id, index) => [id, index]));
    for (const card of cards) {
      const position = order.get(card.dataset.postId ?? '');
      card.hidden = Boolean(query) && position === undefined;
      card.style.order = query && position !== undefined ? String(position) : '';
    }

    const visibleCount = query ? ids.length : initialCount;
    count.textContent = `${visibleCount} ${visibleCount === 1 ? 'article' : 'articles'}`;
    empty.hidden = !query || ids.length > 0;
  };

  const loadIndex = async () => {
    const [response, { searchPosts }] = await Promise.all([
      fetch(indexUrl, { credentials: 'same-origin' }),
      import('../../../lib/search/search-ranking'),
    ]);
    if (!response.ok) throw new Error(`Search index request failed with ${response.status}`);
    const documents = await response.json() as SearchIndexDocument[];
    return (query: string) => searchPosts(query, documents).map(({ post }) => post.meta.id);
  };

  const update = async () => {
    const query = input.value.trim();
    loading.hidden = Boolean(search);
    count.hidden = !loading.hidden;
    error.hidden = true;

    try {
      if (!search) await (pending ??= loadIndex().then((rank) => { search = rank; }));
      if (query !== input.value.trim()) return;
      renderResults(query, query && search ? search(query) : []);
      count.hidden = false;
    } catch {
      pending = undefined;
      if (query !== input.value.trim()) return;
      renderResults('', []);
      error.hidden = false;
    } finally {
      if (query === input.value.trim()) loading.hidden = true;
    }
  };

  input.addEventListener('focus', () => {
    if (!search && !pending) void update();
  });
  input.addEventListener('input', () => {
    window.cancelAnimationFrame(paintFrame);
    paintFrame = window.requestAnimationFrame(() => void update());
  });
  if (input.value || document.activeElement === input) void update();
}
