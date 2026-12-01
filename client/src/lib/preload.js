let fromPage;

function pageStore() {
  if (fromPage !== undefined) return fromPage;
  fromPage = null;
  const el = typeof document === 'undefined' ? null : document.getElementById('nastown-data');
  if (el) {
    try { fromPage = { data: JSON.parse(el.textContent), missing: new Set(), used: new Set() }; } catch { fromPage = null; }
  }
  return fromPage;
}

const store = () => globalThis.__NASTOWN_PRELOAD__ ?? pageStore();

export function preloaded(path) {
  const s = store();
  if (!s) return undefined;
  s.used?.add(path);
  if (!(path in s.data)) s.missing.add(path);
  return s.data[path];
}

export const productsPath = (params = {}) => `/products?${new URLSearchParams(params)}`;
export const blogPath = (params = {}) => `/blog?${new URLSearchParams(params)}`;
