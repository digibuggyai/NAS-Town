import { RAID_INFO } from './logic.js';
import { STORAGE_CSS, fitStorageText, itemTableHtml, money, storageFacts, storageProblem, storageSectionHtml } from './quoteStorage.js';
import { digibuggy, services } from '../../data/site.js';
import { printWhenReady } from './printWindow.js';
import { parentCompany, quotationSettings as Q } from '../../config/siteContent.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowHundred(n) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function belowThousand(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? belowHundred(r) : ''].filter(Boolean).join(' ');
}

export function rupeesInWords(amount) {
  let n = Math.round(amount);
  if (!n) return 'Rupees Zero Only';
  const parts = [];
  for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']]) {
    const q = Math.floor(n / size);
    if (q) parts.push(`${q >= 100 ? belowThousand(q) : belowHundred(q)} ${name}`);
    n %= size;
  }
  if (n) parts.push(belowThousand(n));
  return `Rupees ${parts.join(' ')} Only`;
}

const fmtDate = (d) => d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export function quotationOrder({ build, lines, raid, speed, line }) {
  const m = build.model;
  const memory = m.memory && m.memoryMax && !/not/i.test(m.memoryMax) ? `${m.memory}, up to ${m.memoryMax}` : m.memory;
  const expansion = m.baysWithExpansion ? `Up to ${m.baysWithExpansion} bays with an expansion unit` : m.expansionNote;
  return {
    specs: [
      ['Processor', m.cpu],
      ['Memory', memory],
      ['Network', m.network],
      ['Drives', `${build.drivesPerUnit * (build.units ?? 1)} × ${build.driveCap} TB ${build.driveLine}`],
      ['NAS warranty', m.warranty],
      ['Drive warranty', line?.warrantyYears ? `${line.warrantyYears} years` : null],
      ['Expansion', expansion],
      ['M.2 SSD slots', m.m2Slots ? String(m.m2Slots) : null],
    ].filter(([, v]) => v),
    nas: { name: `${build.model.brand} ${build.model.model}`, bays: build.model.bays, network: speed ?? null },
    drives: Array.from({ length: build.drivesPerUnit * (build.units ?? 1) }, () => ({ tb: build.driveCap, label: build.driveLine })),
    raid: RAID_INFO[raid]?.title ?? raid,
    usableTB: null,
    items: lines.filter((l) => !l.subtotal && !l.total).map((l) => ({
      name: l.label,
      detail: l.detail ?? '',
      qty: l.qty ?? 1,
      unitPrice: l.qty != null ? l.rate : l.quote,
    })),
  };
}

export { storageProblem as quotationProblem };

const PAGE_CSS = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #FFFFFF; }
  body { font-family: "Anek Latin", "Segoe UI", sans-serif; color: #0B2744; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { width: 794px; min-height: 1120px; margin: 0 auto; padding: 32px 94px 26px; display: flex; flex-direction: column; justify-content: space-between; }
  .page + .page { break-before: page; page-break-before: always; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 12px; border-bottom: 2px solid #063364; }
  .brands { display: flex; align-items: center; gap: 14px; }
  .brands .nt { height: 48px; }
  .brands .sep { width: 1px; height: 34px; background: #B9CBDC; }
  .brands .db { height: 13px; filter: brightness(0); }
  .doc { text-align: right; }
  .doc h1 { margin: 0; font-size: 21px; font-weight: 700; letter-spacing: 0.14em; color: #063364; text-transform: uppercase; }
  .doc table { margin: 3px 0 0 auto; border-collapse: collapse; font-size: 11.5px; }
  .doc td { padding: 1px 0 1px 12px; }
  .doc td:first-child { color: #48627C; }
  .who { display: flex; gap: 48px; margin: 14px 0 18px; }
  .who span { display: block; font-size: 11px; color: #48627C; }
  .who strong { display: block; margin-top: 1px; font-size: 14px; font-weight: 600; color: #0B2744; }
  .band { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-top: 14px; padding: 11px 16px; border-radius: 10px; background: #063364; color: #FFFFFF; break-inside: avoid; }
  .band strong { display: block; font-size: 13.5px; font-weight: 600; }
  .band span { display: block; margin-top: 1px; font-size: 10.5px; color: #D6E6F7; }
  .band b { font-size: 21px; font-weight: 700; color: #5FE6FA; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .ship { margin: 10px 0 0; padding: 7px 12px; border: 1.5px solid #36D6F0; border-radius: 8px; font-size: 11px; color: #0B2744; break-inside: avoid; }
  .ship strong { color: #063364; }
  .ready { display: flex; justify-content: space-between; gap: 24px; padding-top: 14px; font-size: 12px; line-height: 1.5; color: #35506B; break-inside: avoid; }
  .ready h2 { margin: 0 0 2px; font-size: 14px; font-weight: 700; color: #063364; }
  .ready p { margin: 0; }
  .ready .contact { text-align: right; white-space: nowrap; }
  .ready .contact strong { color: #063364; }
  h2.sec { margin: 20px 0 8px; font-size: 15px; font-weight: 700; color: #063364; }
  .pay { display: grid; grid-template-columns: 190px 1fr; gap: 10px; }
  .pay div { border-radius: 10px; padding: 11px 16px; }
  .pay b { display: block; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .pay span { display: block; font-size: 12px; font-weight: 600; }
  .pay .book { background: #D9F7FD; color: #063364; }
  .pay .rest { background: #063364; color: #FFFFFF; }
  .terms { display: grid; grid-template-columns: 1fr 1fr; column-gap: 28px; }
  .terms h3 { margin: 16px 0 5px; font-size: 13.5px; font-weight: 700; color: #063364; }
  .terms ul { margin: 0; padding-left: 15px; font-size: 11.5px; line-height: 1.45; color: #0B2744; }
  .terms li { margin-bottom: 3px; }
  .terms .hl { margin: 3px 0 6px -15px; padding: 6px 9px; border: 1.5px solid #36D6F0; border-radius: 7px; list-style: none; font-weight: 600; }
  .bank { display: flex; gap: 18px; align-items: center; margin-top: 18px; padding: 15px 18px; border-radius: 10px; background: #063364; color: #FFFFFF; break-inside: avoid; }
  .bank .info { flex: 1; }
  .bank h2 { margin: 0 0 9px; font-size: 14px; font-weight: 700; color: #5FE6FA; }
  .bank dl { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 7px 16px; }
  .bank dt { font-size: 10.5px; color: #C9DCF0; }
  .bank dd { margin: 0; font-size: 12.5px; font-weight: 600; word-break: break-word; }
  .bank .qr { text-align: center; font-size: 10.5px; color: #D6E6F7; }
  .bank .qr img { display: block; width: 112px; height: 112px; padding: 5px; border-radius: 7px; background: #FFFFFF; margin-bottom: 5px; }
  .sec2 { margin: 0 0 8px; font-size: 13.5px; font-weight: 700; color: #063364; }
  .glance { margin-top: 16px; break-inside: avoid; }
  .facts { margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid #B9CBDC; border-radius: 10px; overflow: hidden; }
  .facts div { padding: 7px 10px; border-right: 1px solid #DCE6F0; border-bottom: 1px solid #DCE6F0; }
  .facts div:nth-child(3n) { border-right: 0; }
  .facts dt { font-size: 10px; color: #48627C; }
  .facts dd { margin: 1px 0 0; font-size: 11.5px; font-weight: 600; color: #0B2744; line-height: 1.3; }
  .next { margin-top: 16px; break-inside: avoid; }
  .steps { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .steps li { display: flex; gap: 9px; align-items: flex-start; padding: 10px 11px; border-radius: 10px; background: #F1F6FB; }
  .steps b { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #063364; color: #5FE6FA; font-size: 11px; }
  .steps strong { display: block; font-size: 11.5px; color: #063364; }
  .steps span { display: block; margin-top: 2px; font-size: 10.5px; line-height: 1.4; color: #35506B; }
  .after { margin-top: 18px; break-inside: avoid; }
  .svc { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .svc li { padding: 9px 11px; border: 1px solid #B9CBDC; border-radius: 9px; }
  .svc strong { display: block; font-size: 11.5px; color: #063364; }
  .svc span { display: block; margin-top: 2px; font-size: 10.5px; line-height: 1.4; color: #35506B; }
  .help { margin: 10px 0 0; font-size: 11.5px; color: #35506B; }
  .help strong { color: #063364; }
  .foot { margin-top: 16px; padding-top: 10px; border-top: 1px solid #B9CBDC; font-size: 10px; line-height: 1.5; color: #35506B; }
`;

const COMPACT_TABLE_CSS = `
  .qs-items th { font-size: 10.5px; padding-bottom: 6px; }
  .qs-items td { font-size: 12px; padding: 7px 0; }
  .qs-items .qs-item-name { font-weight: 600; }
  .qs-items .qs-item-detail { font-size: 10.5px; }
  .qs-name { font-size: 15px; }
  .qs-sub { font-size: 11.5px; }
  .qs-usable-label { font-size: 12.5px; margin-top: 4px; }
  .qs-explain { font-size: 11px; }
  .qs-bar { height: 10px; }
`;

function header({ origin, title, ref, today, validUntil }) {
  return `<header class="top">
    <div class="brands">
      <img class="nt" src="${origin}/nastown-logo-full.png" alt="NASTOWN">
      <span class="sep"></span>
      <img class="db" src="${origin}/digibuggy-logo.svg" alt="DigiBuggy">
    </div>
    <div class="doc">
      <h1>${esc(title)}</h1>
      <table>
        <tr><td>Quotation no.</td><td><strong>${esc(ref)}</strong></td></tr>
        <tr><td>Date</td><td>${esc(fmtDate(today))}</td></tr>
        <tr><td>Valid until</td><td>${esc(fmtDate(validUntil))}</td></tr>
      </table>
    </div>
  </header>`;
}

export function quotationHtml(order, { ref, customer = {}, today = new Date(), origin }) {
  const validUntil = new Date(today.getTime() + Q.validDays * 86400000);
  const total = order.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
  const booking = Math.round((total * Q.bookingPercent) / 100);
  const rest = Math.round(total) - booking;
  const install = order.items.some((it) => /installation/i.test(it.name));
  const ship = `${money(Q.shipping.min)} – ${money(Q.shipping.max)}`;
  const font = (file, range) => `@font-face { font-family: "Anek Latin"; font-style: normal; font-weight: 400 700; font-display: swap; src: url("${origin}/fonts/${file}") format("woff2"); unicode-range: ${range}; }`;
  const meta = { origin, ref, today, validUntil };
  const list = (items) => `<ul>${items.filter(Boolean).join('')}</ul>`;
  const li = (text) => `<li>${text}</li>`;
  const facts = storageFacts(order);
  const specs = [...(order.specs ?? [])];
  if (facts.usable) specs.splice(4, 0, ['Capacity', `${facts.usable} TB usable of ${facts.raw} TB, ${order.raid}`]);
  const glance = specs.length && order.items.length <= 4
    ? `<section class="glance"><h2 class="sec2">Your setup at a glance</h2><dl class="facts">${specs.slice(0, 9).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`
    : '';
  const SUPPORT = [
    ['installation', 'Installation and setup', 'On site in Delhi NCR: network, storage pools and user accounts.'],
    ['amc', 'Annual maintenance (AMC)', 'Regular health checks and priority help for your NAS.'],
    ['remote-support', 'Remote support', 'Fix software and settings issues without a visit.'],
    ['on-site-support', 'On-site support', 'A technician at your office or home.'],
    ['repair', 'Repair and servicing', 'Diagnosis and repair for Synology and QNAP units.'],
    ['upgrade', 'Upgrades', 'More RAM, SSD cache or faster networking later.'],
  ];
  const support = SUPPORT.map(([slug, title, text]) => {
    const price = services.find((s) => s.slug === slug)?.price;
    return `<li><strong>${esc(title)}</strong><span>${esc(price ? `${price.replace(/^Starting from/, 'From')}. ` : '')}${esc(text)}</span></li>`;
  }).join('');
  const name = String(customer.name ?? '').trim();
  const phone = String(customer.phone ?? '').trim();
  const who = name || phone
    ? `<div class="who">
        ${name ? `<div><span>Prepared for</span><strong>${esc(name)}</strong></div>` : ''}
        ${phone ? `<div><span>Phone</span><strong>${esc(phone)}</strong></div>` : ''}
      </div>`
    : '<div style="height:18px"></div>';

  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8">
<title>NASTOWN quotation ${esc(ref)}${name ? ` for ${esc(name)}` : ''}</title>
<style>
  ${font('anek-latin.woff2', 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212')}
  ${font('anek-latin-ext.woff2', 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF')}
  ${PAGE_CSS}
  ${STORAGE_CSS}
  ${COMPACT_TABLE_CSS}
</style></head><body>
<div class="page">
  ${header({ ...meta, title: 'Quotation' })}
  ${who}

  ${storageSectionHtml(order)}
  ${itemTableHtml(order.items)}

  <div class="band">
    <div><strong>Total, including GST</strong><span>${esc(rupeesInWords(total))}</span></div>
    <b>${money(total)}</b>
  </div>
  <p class="ship"><strong>Shipping is extra: ${ship}</strong>, depending on the delivery distance. We confirm the exact amount with your order.</p>

  ${glance}

  <section class="next">
    <h2 class="sec2">What happens next</h2>
    <ol class="steps">
      <li><b>1</b><div><strong>Confirm and book</strong><span>Reply with your quotation no. and pay ${money(booking)} (${Q.bookingPercent}%) to lock this price.</span></div></li>
      <li><b>2</b><div><strong>We prepare your order</strong><span>We reserve the stock and confirm your dispatch date.</span></div></li>
      <li><b>3</b><div><strong>Pay and receive</strong><span>Pay the balance of ${money(rest)}. We dispatch your order${install ? ' and install it at your site in Delhi NCR' : ''}.</span></div></li>
    </ol>
  </section>

  <div class="ready">
    <div><h2>Ready to order?</h2><p>Reply with quotation no. <strong style="white-space:nowrap">${esc(ref)}</strong><br>and we will confirm stock and delivery.</p></div>
    <div class="contact">
      <p>WhatsApp / Call <strong>${esc(digibuggy.whatsapp)}</strong></p>
      <p><strong>${esc(Q.email)}</strong></p>
      <p>nastown.com</p>
    </div>
  </div>
</div>

<div class="page">
  ${header({ ...meta, title: 'Terms & Payment' })}

  <h2 class="sec">How you pay</h2>
  <div class="pay">
    <div class="book"><b>${money(booking)}</b><span>${Q.bookingPercent}% to book</span></div>
    <div class="rest"><b>${money(rest)}</b><span>${100 - Q.bookingPercent}% before dispatch</span></div>
  </div>

  <div class="terms">
    <section>
      <h3>Price and booking</h3>
      ${list([
        li('All prices are in Indian Rupees and include 18% GST.'),
        li(`This quotation is valid for ${Q.validDays} days only, until ${esc(fmtDate(validUntil))}.`),
        li('The booking amount locks your price. A booking is valid for 15 days.'),
        li(`Pay by NEFT, RTGS, IMPS or UPI. Credit and debit cards add ${Q.cardChargePercent}%.`),
        li(`Cancellation after payment carries a deduction of ${Q.cancellationDeductionPercent}% of the amount paid.`),
      ])}
    </section>
    <section>
      <h3>Stock and delivery</h3>
      ${list([
        li('Supply is subject to stock availability at the time of order.'),
        li('Dispatch starts only after full payment is received.'),
        `<li class="hl">Shipping is charged extra by distance: ${ship}.</li>`,
        li('Home delivery is optional and only in Delhi NCR.'),
        install ? li('On-site installation and setup is available in Delhi NCR only.') : '',
        li('If an item is unavailable, we supply an equivalent only after you approve it.'),
      ])}
    </section>
    <section>
      <h3>Warranty</h3>
      ${list([
        li('Warranty on all hardware is as per the manufacturer’s terms.'),
        li('Claims go directly to the nearest authorised service centre, and we help you coordinate.'),
        li('You receive the original invoice and warranty documents.'),
      ])}
    </section>
    <section>
      <h3>Not covered by warranty</h3>
      ${list([
        li('Impact, liquid, fire, lightning, disaster, misuse or mishandling.'),
        li('Voltage fluctuation, power surges, use without a UPS, or poor earthing.'),
        li('Unauthorised modification, or pirated or unlicensed software.'),
      ])}
    </section>
  </div>

  <div class="bank">
    <div class="info">
      <h2>Pay to ${esc(Q.bank.payee)}</h2>
      <dl>
        <div><dt>${esc(Q.bank.accountType)}</dt><dd>${esc(Q.bank.account)}</dd></div>
        <div><dt>IFSC</dt><dd>${esc(Q.bank.ifsc)}</dd></div>
        <div><dt>Bank</dt><dd>${esc(Q.bank.bank)}</dd></div>
        <div><dt>UPI ID</dt><dd>${esc(Q.bank.upi)}</dd></div>
      </dl>
    </div>
    <div class="qr"><img src="${origin}${Q.bank.qr}" alt="UPI QR code">Scan to pay by UPI</div>
  </div>

  <section class="after">
    <h2 class="sec2">Support after you buy</h2>
    <ul class="svc">${support}</ul>
    <p class="help">Questions about this quotation? WhatsApp or call <strong>${esc(digibuggy.whatsapp)}</strong>, or email <strong>${esc(Q.email)}</strong>.</p>
  </section>

  <footer class="foot">
    NASTOWN, a DigiBuggy company (${esc(parentCompany.legalName)}). GSTIN ${esc(parentCompany.gstin)}. nastown.com<br>
    ${esc(digibuggy.address)}<br>
    This is a computer-generated quotation and does not need a signature.
  </footer>
</div>
</body></html>`;
}

export function openQuotationPdf({ ref, build, lines, raid, speed, line, customer }) {
  const order = quotationOrder({ build, lines, raid, speed, line });
  const win = window.open('', '_blank');
  if (!win) return false;
  win.document.write(quotationHtml(order, { ref, customer, origin: window.location.origin }));
  win.document.close();
  const fonts = win.document.fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((done) => setTimeout(done, 1500))]).then(() => {
    fitStorageText(win.document);
    printWhenReady(win);
  });
  return true;
}
