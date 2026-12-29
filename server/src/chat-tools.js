import { toProduct, toPublicPricing } from './pricing.js';
import { useCasesOf } from './placements.js';

export const USES = ['home', 'photos', 'videos', 'business', 'surveillance', 'backup'];
const BRANDS = ['Synology', 'QNAP', 'Asustor'];
const MAX_TB = 1000;
const MAX_BUDGET = 100000000;

let engine = null;
export async function loadEngine() {
  engine ??= Promise.all([
    import('../../client/src/lib/nas/configure.js'),
    import('../../client/src/lib/nas/logic.js'),
  ]).then(([configure, logic]) => ({ ...configure, ...logic }));
  try {
    return await engine;
  } catch (e) {
    engine = null;
    throw e;
  }
}

const nullable = (type, extra = {}) => ({ type: [type, 'null'], ...extra });
const nullableEnum = (values, description) => ({ type: ['string', 'null'], enum: [...values, null], description });

export const TOOLS = [
  {
    type: 'function',
    name: 'recommend_nas',
    description: 'Works out complete NAS setups (NAS unit + hard drives + RAID) with today\'s NASTOWN prices for a customer\'s work. Needs a usable capacity in TB, a budget in rupees, or both. Returns up to 3 options, cheapest suitable first.',
    strict: true,
    parameters: {
      type: 'object',
      properties: {
        use: { type: 'string', enum: USES, description: 'What the NAS is mainly for. CCTV recording is surveillance; YouTube and film editing is videos; office file sharing is business.' },
        capacity_tb: nullable('number', { description: 'Usable storage needed in TB, with room to grow. null if unknown.' }),
        budget_inr: nullable('number', { description: 'Total budget in Indian rupees, for example 150000 for 1.5 lakh. null if not given.' }),
        brand: nullableEnum(BRANDS, 'Only if the customer asked for a brand, otherwise null.'),
        bays: nullable('integer', { description: 'Only if the customer asked for a number of drive bays, otherwise null.' }),
      },
      required: ['use', 'capacity_tb', 'budget_inr', 'brand', 'bays'],
      additionalProperties: false,
    },
  },
  {
    type: 'function',
    name: 'find_nas_units',
    description: 'Looks up NAS units NASTOWN sells, with specifications and today\'s price for the unit without drives. Use for questions about a model, for comparing models, or for listing what is available.',
    strict: true,
    parameters: {
      type: 'object',
      properties: {
        models: { type: ['array', 'null'], items: { type: 'string' }, description: 'Model names such as "DS925+" or "TS-464". null to list all units.' },
        brand: nullableEnum(BRANDS, 'Only units of this brand, or null.'),
        min_bays: nullable('integer', { description: 'Smallest number of drive bays, or null.' }),
        max_price_inr: nullable('number', { description: 'Highest price of the unit without drives, or null.' }),
      },
      required: ['models', 'brand', 'min_bays', 'max_price_inr'],
      additionalProperties: false,
    },
  },
];

const numberIn = (v, max) => (Number.isFinite(v) && v > 0 && v <= max ? v : null);
const oneOf = (v, list) => (list.includes(v) ? v : null);

function suitable(options, use, topSpeed) {
  const fits = options.filter((b) => useCasesOf(b.model).includes(use) && (use !== 'videos' || topSpeed(b.model.network) >= 2.5));
  return fits.length ? fits : options;
}

export async function recommendNas(args = {}) {
  const [E, P] = [await loadEngine(), await toPublicPricing()];
  const use = oneOf(args.use, USES) ?? 'home';
  const capacity = numberIn(args.capacity_tb, MAX_TB);
  const budget = numberIn(args.budget_inr, MAX_BUDGET);
  if (!capacity && !budget) return { result: { error: 'Ask the customer how much storage they need or what their budget is.' }, cards: [] };

  const surveillanceLine = use === 'surveillance' ? [...E.surveillanceLines(P)][0] ?? null : null;
  const answers = {
    ...E.INITIAL_ANSWERS,
    storageMode: capacity ? 'capacity' : 'budget',
    targetTB: capacity,
    budget,
    brand: oneOf(args.brand, BRANDS) ?? 'any',
    bays: Number.isInteger(args.bays) ? args.bays : null,
    use: use === 'surveillance' ? 'surveillance' : null,
    driveLine: surveillanceLine,
  };
  const d = E.derive(answers, P);
  if (d.error || !d.options.length) return { result: { error: d.error ?? 'Nothing on the price list fits these needs.' }, cards: [] };

  const ranked = suitable(d.options, use, E.topSpeed);
  const affordable = budget ? ranked.filter((b) => b.totalQuote <= budget) : ranked;
  const chosen = (affordable.length ? affordable : ranked).slice(0, 3);
  const cards = chosen.map((b) => {
    const query = new URLSearchParams({ model: b.model.slug, target: String(b.totalUsable), raid: b.raid });
    if (use === 'surveillance') {
      query.set('use', 'surveillance');
      query.set('line', b.driveLine);
    }
    return {
      title: `${b.model.brand} ${b.model.model}`,
      detail: `${b.drivesPerUnit} × ${b.driveCap} TB ${b.driveLine} · ${E.RAID_INFO[b.raid].title} · ${b.totalUsable} TB usable`,
      price: b.totalQuote,
      priceNote: 'NAS + drives, incl. GST',
      href: `/tools/configurator?${query}`,
      action: 'Open in configurator',
    };
  });
  return {
    result: {
      note: budget && !affordable.length ? `Nothing suitable fits the budget. The closest options cost more than ${E.inr(budget)}.` : null,
      options: chosen.map((b, i) => ({
        nas: cards[i].title,
        bays: b.model.bays,
        empty_bays_left: b.spareBays,
        network: b.model.network,
        cpu: b.model.cpu,
        summary: b.model.summary,
        drives: `${b.drivesPerUnit} x ${b.driveCap} TB ${b.driveLine}`,
        raid: E.RAID_INFO[b.raid].title,
        drive_failures_survived: E.RAID_INFO[b.raid].tolerance,
        usable_tb: b.totalUsable,
        total_price_inr_incl_gst: E.inr(b.totalQuote),
      })),
    },
    cards,
  };
}

const plain = (s) => String(s).toLowerCase().replace(/synology|qnap|asustor/g, '').replace(/[^a-z0-9+]/g, '');

export async function findNasUnits(args = {}) {
  const [E, P] = [await loadEngine(), await toPublicPricing()];
  const wanted = (Array.isArray(args.models) ? args.models : []).slice(0, 6).map(plain).filter((m) => m.length >= 3);
  const brand = oneOf(args.brand, BRANDS);
  const minBays = numberIn(args.min_bays, 100);
  const maxPrice = numberIn(args.max_price_inr, MAX_BUDGET);
  const found = P.models.map(toProduct).filter((p) =>
    (!wanted.length || wanted.some((w) => plain(p.shortModel).includes(w)))
    && (!brand || p.brand === brand.toLowerCase())
    && (!minBays || p.bays >= minBays)
    && (!maxPrice || p.price_inr <= maxPrice));
  if (!found.length) return { result: { error: 'NASTOWN\'s online price list has no unit like that. The team can check on WhatsApp.' }, cards: [] };
  return {
    result: {
      units: found.map((p) => ({
        nas: p.model, bays: p.bays, cpu: p.cpu, memory: p.memory, network: p.network, network_upgrade: p.networkUpgrade,
        m2_slots: p.m2_slots, bays_with_expansion: p.bays_with_expansion, warranty: p.warranty, summary: p.summary,
        price_inr_without_drives_incl_gst: p.price_inr ? E.inr(p.price_inr) : 'on request', page: `/products/${p.slug}`,
      })),
    },
    cards: wanted.length ? found.slice(0, 3).map((p) => ({
      title: p.model,
      detail: `${p.bays}-bay · ${p.network}`,
      price: p.price_inr ?? null,
      priceNote: 'NAS only, incl. GST',
      href: `/products/${p.slug}`,
      action: 'View product',
    })) : [],
  };
}

const RUNNERS = { recommend_nas: recommendNas, find_nas_units: findNasUnits };

export async function runTool(name, json) {
  const run = Object.hasOwn(RUNNERS, name) ? RUNNERS[name] : null;
  if (!run) return { result: { error: 'Unknown tool.' }, cards: [] };
  let args;
  try {
    args = JSON.parse(json);
  } catch {
    return { result: { error: 'The arguments were not valid JSON.' }, cards: [] };
  }
  return run(args && typeof args === 'object' ? args : {});
}
