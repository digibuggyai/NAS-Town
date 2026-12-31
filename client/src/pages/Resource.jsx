import { Link, useParams } from 'react-router';
import PageHero from '../components/PageHero.jsx';
import { faqs, resources } from '../data/site.js';
import NotFound from './NotFound.jsx';
import BlogList from '../components/BlogList.jsx';
import Accordion from '../components/Accordion.jsx';
import Seo from '../components/Seo.jsx';
import ConfiguratorBand from '../components/ConfiguratorBand.jsx';

export default function Resource() {
  const { slug } = useParams();
  const r = resources.find((x) => x.slug === slug);
  if (!r) return <NotFound />;

  return (
    <>
      <Seo />
      <PageHero eyebrow={`Resources · ${r.name}`} title={r.h1} intro={r.intro} />

      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-10 flex flex-wrap gap-2">
          {resources.map((x) => (
            <Link key={x.slug} to={`/resources/${x.slug}`} className="chip" aria-pressed={x.slug === r.slug}>{x.name}</Link>
          ))}
        </div>
      </section>

      {r.slug === 'blog' ? (
        <BlogList />
      ) : (
        <section className="mx-auto max-w-3xl px-4 pb-28 sm:px-6">
          <Accordion
            items={faqs}
            className="grid gap-3"
            itemClass="glass rounded-lg"
            summaryClass="p-5 text-lg leading-snug font-semibold text-fg"
            answerClass="px-5 pb-5 text-[0.9375rem] leading-relaxed text-muted"
          />
          <p className="mt-10 text-center text-muted">
            Still have a question? <Link to="/about#contact" className="text-fg underline underline-offset-4">Talk to our team</Link>.
          </p>
        </section>
      )}
      <ConfiguratorBand className="py-16" />
    </>
  );
}
