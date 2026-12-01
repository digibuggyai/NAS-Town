import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api, formatPostDate, mediaUrl } from '../../lib/api.js';
import { compressImage } from '../../lib/compressImage.js';
import { SITE_URL } from '../Seo.jsx';
import PostSeoFields, { schemaProblem } from './PostSeoFields.jsx';
const RichEditor = lazy(() => import('./RichEditor.jsx'));

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const today = () => new Date().toISOString().slice(0, 10);
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const EMPTY = {
  title: '', slug: '', category: '', excerpt: '', body: '', coverImage: '', coverAlt: '', published: true, publishedAt: today(),
  metaTitle: '', metaDescription: '', metaKeywords: '', faqs: [], schemaJson: '',
};

const HEAVY_BYTES = 300 * 1024;

function OptimiseImages() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      const heavy = (await api.blogImageSizes()).filter((img) => img.bytes > HEAVY_BYTES);
      if (!heavy.length) { setStatus('All images are already light.'); return; }
      let saved = 0;
      let done = 0;
      for (const img of heavy) {
        setStatus(`Optimising ${done + 1} of ${heavy.length}…`);
        const res = await fetch(mediaUrl(`/api/blog/images/${img.id}`), { cache: 'reload' });
        const original = new File([await res.blob()], `image-${img.id}`, { type: img.mime });
        const smaller = await compressImage(original);
        if (smaller.size < img.bytes) {
          await api.replaceBlogImage(img.id, smaller);
          saved += img.bytes - smaller.size;
        }
        done += 1;
      }
      setStatus(`Optimised ${done} image${done === 1 ? '' : 's'}, saving ${(saved / 1024 / 1024).toFixed(1)} MB.`);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="flex items-center gap-2">
      {status && <span role="status" className="text-xs text-muted">{status}</span>}
      <button type="button" onClick={run} disabled={busy} title="Shrink uploaded images over 300 KB so posts load fast on phones" className="btn btn-secondary !py-2 !text-sm">
        {busy && <Loader2 className="size-4 animate-spin" />} Optimise large images
      </button>
    </span>
  );
}

export default function BlogManager() {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = () => api.adminPosts().then(setPosts).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function remove(p) {
    if (!confirm(`Delete "${p.title}"? This can't be undone.`)) return;
    try { await api.deletePost(p.id); load(); } catch (e) { alert(e.message); }
  }

  async function togglePublished(p) {
    try { await api.updatePost(p.id, { published: !p.published }); load(); } catch (e) { alert(e.message); }
  }

  if (editing) {
    return <PostEditor post={editing} onDone={() => { setEditing(null); load(); }} />;
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Blog</h1>
          <p className="mt-1 text-sm text-muted">Published posts appear on the homepage ("From the blog") and the Blog page, newest first.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OptimiseImages />
          <button onClick={() => setEditing({})} className="btn btn-primary !py-2 !text-sm"><Plus className="size-4" /> New post</button>
        </div>
      </div>

      {error && <p className="mt-6 text-error">{error}</p>}
      {!posts && !error && <Loader2 className="mt-6 size-5 animate-spin text-muted" />}
      {posts?.length === 0 && (
        <div className="panel mt-6 p-10 text-center">
          <p className="font-medium">No posts yet</p>
          <p className="mt-1 text-sm text-muted">Write your first post and it will show on the homepage.</p>
        </div>
      )}

      <ul className="mt-6 grid gap-3">
        {posts?.map((p) => (
          <li key={p.id} className="panel flex flex-wrap items-center gap-4 p-3 sm:flex-nowrap">
            <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-surface">
              {p.coverImage && <img src={mediaUrl(p.coverImage)} alt="" className="size-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{p.title}</p>
              <p className="text-xs text-subtle">
                {p.category ? `${p.category} · ` : ''}{formatPostDate(p.publishedAt)} · {p.readMins} min read · /blog/{p.slug}
              </p>
            </div>
            <button
              onClick={() => togglePublished(p)}
              title={p.published ? 'Click to unpublish' : 'Click to publish'}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${p.published ? 'bg-[#dcfce7] text-[#166534]' : 'bg-surface text-subtle ring-1 ring-line'}`}
            >
              {p.published ? 'Published' : 'Draft'}
            </button>
            <div className="flex items-center">
              {p.published && (
                <a href={`/blog/${p.slug}`} target="_blank" rel="noopener" aria-label="View on site" className="rounded-full p-2 text-muted hover:bg-surface hover:text-fg"><ExternalLink className="size-4" /></a>
              )}
              <button onClick={() => setEditing(p)} aria-label="Edit" className="rounded-full p-2 text-muted hover:bg-surface hover:text-fg"><Pencil className="size-4" /></button>
              <button onClick={() => remove(p)} aria-label="Delete" className="rounded-full p-2 text-subtle hover:bg-error/10 hover:text-error"><Trash2 className="size-4" /></button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PostEditor({ post, onDone }) {
  const isNew = !post.id;
  const pretty = (j) => { try { if (!j) return ''; const d = JSON.parse(j); return JSON.stringify(Array.isArray(d) && d.length === 1 ? d[0] : d, null, 2); } catch { return j; } };
  const [f, setF] = useState({ ...EMPTY, ...post, publishedAt: post.publishedAt ?? today(), faqs: post.faqs ?? [], schemaJson: pretty(post.schemaJson) });
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [stats, setStats] = useState({ words: 0, mins: 1 });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);
  const set = (patch) => setF((s) => ({ ...s, ...patch }));

  async function upload(file) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError('Cover must be a JPG, PNG, WebP or AVIF image.');
    if (file.size > MAX_BYTES) return setError('Cover image must be 3 MB or smaller.');
    setError('');
    setUploading(true);
    try {
      const { url } = await api.uploadBlogImage(file);
      set({ coverImage: url, coverAlt: f.coverAlt || f.title });
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    const bad = schemaProblem(f.schemaJson);
    if (bad) return setError(`Custom schema: ${bad}`);
    if ((f.faqs ?? []).some((x) => (x.q.trim() === '') !== (x.a.trim() === ''))) return setError('Each FAQ needs both a question and an answer.');
    setBusy(true);
    setError('');
    const data = {
      title: f.title, slug: f.slug || slugify(f.title), category: f.category, excerpt: f.excerpt, body: f.body,
      coverImage: f.coverImage || '', coverAlt: f.coverAlt, published: f.published, publishedAt: f.publishedAt,
      metaTitle: f.metaTitle, metaDescription: f.metaDescription, metaKeywords: f.metaKeywords,
      faqs: (f.faqs ?? []).filter((x) => x.q.trim() || x.a.trim()), schemaJson: f.schemaJson,
    };
    try {
      if (isNew) await api.createPost(data);
      else await api.updatePost(post.id, data);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }


  return (
    <form onSubmit={save}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button type="button" onClick={onDone} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> All posts</button>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={f.published} onChange={(e) => set({ published: e.target.checked })} className="size-4 accent-[#3a67ff]" />
            Published
          </label>
          <button disabled={busy || uploading} className="btn btn-primary !py-2 !text-sm">
            {busy && <Loader2 className="size-4 animate-spin" />}{isNew ? 'Create post' : 'Save changes'}
          </button>
        </div>
      </div>
      <h1 className="mt-4 text-2xl font-medium tracking-tight">{isNew ? 'New post' : 'Edit post'}</h1>
      {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid content-start gap-4">
          <label>
            <span className="mb-1 block text-sm text-muted">Title *</span>
            <input
              required
              value={f.title}
              onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
              className="field text-lg font-medium"
              placeholder="e.g. How to choose drives for your NAS"
            />
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Excerpt <span className="text-subtle">(shown on cards, 1–2 sentences)</span></span>
            <textarea rows={2} maxLength={400} value={f.excerpt ?? ''} onChange={(e) => set({ excerpt: e.target.value })} className="field resize-y" />
          </label>
          <div>
            <span className="mb-1 flex justify-between text-sm text-muted">
              <span>Article</span>
              <span className="text-subtle">{stats.words} words · ~{stats.mins} min read</span>
            </span>
            <Suspense fallback={<div className="field grid min-h-[29rem] place-items-center text-sm text-muted">Loading the editor…</div>}>
              <RichEditor value={f.body} onChange={(body) => set({ body })} onStats={setStats} />
            </Suspense>
            <span className="mt-1 block text-xs text-subtle">
              Paste from Google Docs, Word, a web page or ChatGPT and the formatting is kept. This is exactly how the post will look.
            </span>
          </div>
          <PostSeoFields f={f} set={set} siteUrl={SITE_URL} />
        </div>

        <aside className="grid content-start gap-4">
          <div>
            <span className="mb-1 block text-sm text-muted">Cover image</span>
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]); }}
              className={`relative aspect-[16/10] overflow-hidden rounded-2xl border-2 border-dashed transition-colors ${drag ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface'}`}
            >
              {f.coverImage ? (
                <>
                  <img src={mediaUrl(f.coverImage)} alt="" className="size-full object-cover" />
                  <button type="button" onClick={() => set({ coverImage: '' })} aria-label="Remove cover" className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"><X className="size-4" /></button>
                </>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="grid size-full place-items-center text-center text-sm text-muted">
                  <span>
                    <ImagePlus className="mx-auto size-7 text-accent" />
                    <span className="mt-2 block font-medium text-fg">Click or drop an image</span>
                    <span className="block text-xs">JPG, PNG, WebP · max 3 MB · landscape works best</span>
                  </span>
                </button>
              )}
              {uploading && <div className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="size-6 animate-spin text-accent" /></div>}
            </div>
            <input ref={fileRef} type="file" accept={TYPES.join(',')} className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
            {f.coverImage && (
              <button type="button" onClick={() => fileRef.current?.click()} className="link mt-2 text-sm">Replace image</button>
            )}
          </div>
          <label>
            <span className="mb-1 block text-sm text-muted">Image alt text <span className="text-subtle">(describes the image for Google and screen readers)</span></span>
            <input value={f.coverAlt ?? ''} onChange={(e) => set({ coverAlt: e.target.value })} className="field !py-2 text-sm" placeholder="What the picture shows" />
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Category</span>
            <input value={f.category ?? ''} onChange={(e) => set({ category: e.target.value })} className="field !py-2 text-sm" placeholder="e.g. Buying guide" list="blog-categories" />
            <datalist id="blog-categories">
              {['Buying guide', 'Photography', 'Video', 'Business', 'Security', 'How-to', 'News'].map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Publish date</span>
            <input type="date" value={f.publishedAt} onChange={(e) => set({ publishedAt: e.target.value })} className="field !py-2 text-sm" />
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Web address</span>
            <div className="flex items-center rounded-xl border border-line-strong bg-raised pl-3 text-sm text-subtle focus-within:border-accent">
              /blog/
              <input value={f.slug} onChange={(e) => { setSlugTouched(true); set({ slug: slugify(e.target.value) }); }} className="min-w-0 flex-1 bg-transparent py-2 pr-3 text-fg outline-none" />
            </div>
          </label>
        </aside>
      </div>
    </form>
  );
}
