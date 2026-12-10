import { abs } from '../src/lib/seo.js';
import { digibuggy, faqs, solutions } from '../src/data/site.js';
import { parentCompany } from '../src/config/siteContent.js';

const plain = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const shortTitle = (t) => plain(t).replace(/\s*\|\s*NASTOWN.*$/, '');
const inr = (n) => `₹${Math.round(Number(n)).toLocaleString('en-IN')}`;

export function llmsText({ siteUrl, pages, products, posts }) {
  const link = (p) => `- [${shortTitle(p.title)}](${abs(p.path, siteUrl)}): ${plain(p.description)}`;
  const group = (prefix) => pages.filter((p) => !p.noindex && p.path.startsWith(`${prefix}/`));
  const section = (title, list) => (list.length ? [`## ${title}`, '', ...list, ''] : []);
  return [
    '# NASTOWN',
    '',
    `> NASTOWN sells, configures, installs and supports NAS (network attached storage) in India: Synology and QNAP NAS units with hard drives, GST-inclusive prices, on-site installation in Delhi NCR, annual maintenance (AMC), repair and data recovery. NASTOWN is a ${parentCompany.name} company (${parentCompany.legalName}), with a NAS Experience Zone at ${digibuggy.address}.`,
    '',
    `- Website: ${siteUrl}/`,
    `- Phone and WhatsApp: ${digibuggy.whatsapp}`,
    `- Email: ${digibuggy.email}`,
    `- Address: ${digibuggy.address}`,
    `- Online NAS configurator with live GST-inclusive prices: ${siteUrl}/tools/configurator`,
    '',
    ...section('NAS units and prices (GST inclusive, NAS only, drives extra)', products.map((p) =>
      `- [${plain(p.model)}](${siteUrl}/products/${p.slug}): ${p.bays}-bay, ${plain(p.network)}${p.price_inr ? `, ${inr(p.price_inr)}` : ''}. ${plain(p.summary)}`)),
    ...section('NAS by use', solutions.map((s) => `- [NAS for ${s.name}](${siteUrl}/solutions#${s.slug}): ${plain(s.intro)}`)),
    ...section('NAS by capacity', group('/nas').map(link)),
    ...section('Brands', group('/brands').map(link)),
    ...section('Services', group('/services').map(link)),
    ...section('Guides and articles', posts.map((post) => `- [${plain(post.title)}](${siteUrl}/blog/${post.slug}): ${plain(post.excerpt)}`)),
    ...section('Frequently asked questions', faqs.flatMap((f) => [`### ${plain(f.q)}`, '', plain(f.a), ''])),
    `Prices change with the market; the configurator and product pages always show the current price. For a formal quotation, message ${digibuggy.whatsapp} on WhatsApp.`,
    '',
  ].join('\n');
}
