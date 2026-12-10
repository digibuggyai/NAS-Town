import { Link } from 'react-router';
import { Check } from 'lucide-react';
import PageHero from '../components/PageHero.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Reveal from '../components/Reveal.jsx';
import FinalCta from '../sections/FinalCta.jsx';
import { useProducts } from '../lib/hooks.js';
import { solutions } from '../data/site.js';
import { solutions as home } from '../data/home.js';
import Seo from '../components/Seo.jsx';

function SolutionSection({ s, index, products }) {
  const Icon = s.icon;
  const card = home.cards.find((c) => c.slug === s.slug);
  const picks = products.filter((p) => p.pages?.includes(`solution:${s.slug}`)).slice(0, 4);
  const build = s.slug === 'surveillance' ? '/tools/configurator?use=surveillance' : '/tools/configurator';

  return (
    <section id={s.slug} aria-labelledby={`${s.slug}-title`} className="scroll-mt-28 border-t border-line py-14 md:py-20">
      <div className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <Reveal>
          <p className="mono text-sm font-semibold text-accent">0{index + 1} · NAS for {s.name}</p>
          <h2 id={`${s.slug}-title`} className="mt-3 font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight font-bold tracking-tight">{s.h1}</h2>
          <p className="mt-4 text-lg leading-relaxed text-body">{s.intro}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {s.points.map((pt) => (
              <li key={pt} className="flex gap-2.5 text-[0.95rem]"><Check className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden /> <span>{pt}</span></li>
            ))}
          </ul>
          {card?.setup && (
            <p className="mono mt-6 text-sm text-subtle"><span className="font-medium text-muted">Typical setup:</span> {card.setup}</p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={build} className="btn btn-primary">Build my NAS</Link>
            <Link to="/finder" className="btn btn-secondary">Find my NAS</Link>
          </div>
        </Reveal>
        <Reveal delay={100}>
          {card?.image ? (
            <img
              src={card.image}
              srcSet={`${card.image.replace('.webp', '-480.webp')} 480w, ${card.image} 800w`}
              sizes="(min-width: 1024px) 560px, 92vw"
              alt={card.alt}
              width="800"
              height="600"
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              className="aspect-[4/3] w-full rounded-[24px] object-cover"
            />
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-[24px] bg-gradient-to-br from-[#e8eeff] to-[#c9d6ff]">
              <Icon className="size-20 text-accent-strong" strokeWidth={1.4} aria-hidden />
            </div>
          )}
        </Reveal>
      </div>

      {picks.length > 0 && (
        <div className="mt-10">
          <h3 className="text-lg font-bold">Recommended for {s.name.toLowerCase()}</h3>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {picks.map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </div>
      )}
    </section>
  );
}

export default function SolutionsIndex() {
  const { data } = useProducts();
  const products = data ?? [];

  return (
    <>
      <Seo />
      <PageHero eyebrow={home.eyebrow} title="NAS for the Way You Work" intro={home.body.join(' ')}>
        <nav aria-label="Jump to a solution" className="flex flex-wrap gap-2">
          {solutions.map((s) => (
            <a key={s.slug} href={`#${s.slug}`} className="chip">NAS for {s.name}</a>
          ))}
        </nav>
      </PageHero>
      <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
        {solutions.map((s, i) => <SolutionSection key={s.slug} s={s} index={i} products={products} />)}
      </div>
      <FinalCta />
    </>
  );
}
