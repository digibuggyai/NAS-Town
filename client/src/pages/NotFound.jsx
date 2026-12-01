import { Link } from 'react-router';
import { ArrowRight, MessageCircle, Phone } from 'lucide-react';
import PageHero from '../components/PageHero.jsx';
import Seo from '../components/Seo.jsx';
import { digibuggy } from '../data/site.js';

const POPULAR = [
  ['NAS products and prices', '/products'],
  ['Build your NAS (configurator)', '/tools/configurator'],
  ['NAS for your work', '/solutions'],
  ['Installation and support', '/services'],
  ['Blog and guides', '/resources/blog'],
  ['Frequently asked questions', '/resources/faq'],
];

export default function NotFound({ title = 'Page not found', intro = "The page you were looking for doesn't exist or has moved. These links should get you where you're going." }) {
  return (
    <>
      <Seo title={`${title} | NASTOWN`} description={intro} noindex />
      <PageHero eyebrow="404" title={title} intro={intro}>
        <Link to="/" className="btn btn-primary">Back to Home</Link>
        <Link to="/tools/configurator" className="btn btn-secondary">Build your NAS</Link>
      </PageHero>
      <section className="mx-auto grid max-w-7xl gap-6 px-4 pb-24 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <nav aria-label="Popular pages" className="glass rounded-xl p-6">
          <h2 className="text-lg font-bold">Popular pages</h2>
          <ul className="mt-4 grid gap-1 sm:grid-cols-2">
            {POPULAR.map(([label, to]) => (
              <li key={to}>
                <Link to={to} className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-[0.95rem] hover:bg-surface">
                  {label} <ArrowRight className="size-4 shrink-0 text-accent" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="glass rounded-xl p-6">
          <h2 className="text-lg font-bold">Talk to us</h2>
          <p className="mt-2 text-sm text-muted">Tell us what you need and a person from our team replies.</p>
          <div className="mt-4 grid gap-2">
            <a href={digibuggy.whatsappHref} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp"><MessageCircle className="size-4" /> WhatsApp us</a>
            <a href={digibuggy.telHref} className="btn btn-secondary"><Phone className="size-4" /> Call {digibuggy.whatsapp}</a>
          </div>
        </div>
      </section>
    </>
  );
}
