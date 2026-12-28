import { RAID_INFO } from './logic.js';
import { STORAGE_CSS, fitStorageText, itemTableHtml, money, storageProblem, storageSectionHtml } from './quoteStorage.js';
import { digibuggy } from '../../data/site.js';
import { printWhenReady } from './printWindow.js';
import { parentCompany } from '../../config/siteContent.js';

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

export function quotationTerms({ validUntil, install }) {
  return [
    'All prices are in Indian Rupees and inclusive of GST.',
    'Supply is subject to stock availability at the time of order.',
    'Warranty on all hardware is as per the manufacturer’s terms.',
    install ? 'On-site installation and setup is available in Delhi NCR only.' : null,
    `This quotation is valid until ${fmtDate(validUntil)}.`,
  ].filter(Boolean);
}


export function quotationOrder({ build, lines, raid, speed }) {
  return {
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
  .page { width: 794px; min-height: 1120px; margin: 0 auto; padding: 32px 94px 24px; display: flex; flex-direction: column; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 14px; border-bottom: 2px solid #063364; }
  .brands { display: flex; align-items: center; gap: 16px; }
  .brands .nt { height: 54px; }
  .brands .sep { width: 1px; height: 38px; background: #B9CBDC; }
  .brands .db { height: 15px; filter: brightness(0); }
  .doc { text-align: right; }
  .doc h1 { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: 0.16em; color: #063364; }
  .doc table { margin: 4px 0 0 auto; border-collapse: collapse; font-size: 12.5px; }
  .doc td { padding: 1px 0 1px 12px; }
  .doc td:first-child { color: #48627C; }
  .greet { margin: 14px 0 16px; font-size: 14px; line-height: 1.45; color: #35506B; }
  .greet strong { color: #0B2744; font-weight: 600; }
  .totals { display: flex; justify-content: space-between; gap: 24px; margin-top: 14px; padding-top: 12px; border-top: 2px solid #063364; break-inside: avoid; }
  .words { flex: 1; font-size: 13px; color: #48627C; }
  .words strong { display: block; margin-top: 2px; font-size: 14px; font-weight: 600; color: #0B2744; line-height: 1.35; }
  .sum { width: 250px; border-collapse: collapse; font-size: 14px; }
  .sum td + td { text-align: right; font-variant-numeric: tabular-nums; }
  .sum .grand td { padding: 9px 12px; background: #063364; color: #FFFFFF; font-size: 17px; font-weight: 700; }
  .lower { display: flex; gap: 24px; margin-top: 14px; break-inside: avoid; }
  .label { font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #48627C; margin: 0 0 6px; }
  .terms { flex: 1; font-size: 12.5px; line-height: 1.45; color: #35506B; }
  .terms ol { margin: 0; padding-left: 16px; }
  .order { width: 236px; border: 1px solid #B9CBDC; border-radius: 10px; padding: 12px 14px; font-size: 12.5px; line-height: 1.45; color: #35506B; }
  .order p { margin: 0 0 4px; }
  .order strong { color: #0B2744; }
  .foot { margin-top: auto; padding-top: 12px; border-top: 1px solid #B9CBDC; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; font-size: 11px; line-height: 1.5; color: #35506B; }
  .foot .by { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .foot .by img { height: 11px; filter: brightness(0); opacity: 0.8; }
  .spacer { height: 12px; }
`;

export function quotationHtml(order, { ref, today = new Date(), validDays = 7, origin }) {
  const validUntil = new Date(today.getTime() + validDays * 86400000);
  const total = order.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
  const install = order.items.some((it) => /installation/i.test(it.name));
  const font = (file, range) => `@font-face { font-family: "Anek Latin"; font-style: normal; font-weight: 400 700; font-display: swap; src: url("${origin}/fonts/${file}") format("woff2"); unicode-range: ${range}; }`;

  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8">
<title>NASTOWN quotation ${esc(ref)}</title>
<style>
  ${font('anek-latin.woff2', 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212')}
  ${font('anek-latin-ext.woff2', 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF')}
  ${PAGE_CSS}
  ${STORAGE_CSS}
</style></head><body>
<div class="page">
  <header class="top">
    <div class="brands">
      <img class="nt" src="${origin}/nastown-logo-full.png" alt="NASTOWN">
      <span class="sep"></span>
      <img class="db" src="${origin}/digibuggy-logo.svg" alt="DigiBuggy">
    </div>
    <div class="doc">
      <h1>QUOTATION</h1>
      <table>
        <tr><td>Quotation no.</td><td><strong>${esc(ref)}</strong></td></tr>
        <tr><td>Date</td><td>${esc(fmtDate(today))}</td></tr>
        <tr><td>Valid until</td><td>${esc(fmtDate(validUntil))}</td></tr>
      </table>
    </div>
  </header>

  <p class="greet"><strong>Dear Customer,</strong> here is our quotation for your NAS storage setup. All prices include GST.</p>

  ${storageSectionHtml(order)}
  ${itemTableHtml(order.items)}

  <div class="totals">
    <div class="words"><p class="label">Amount in words</p><strong>${esc(rupeesInWords(total))}</strong></div>
    <table class="sum">
      <tr class="grand"><td>Total (incl. GST)</td><td>${money(total)}</td></tr>
    </table>
  </div>

  <div class="lower">
    <div class="terms">
      <p class="label">Terms &amp; conditions</p>
      <ol>${quotationTerms({ validUntil, install }).map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
    </div>
    <div class="order">
      <p class="label">Ready to order?</p>
      <p>Reply with quotation no. <strong style="white-space:nowrap">${esc(ref)}</strong> and we will confirm stock and delivery.</p>
      <p>WhatsApp / Call: <strong>${esc(digibuggy.whatsapp)}</strong><br>Email: <strong>${esc(digibuggy.email)}</strong></p>
    </div>
  </div>

  <div class="spacer"></div>
  <footer class="foot">
    <span>NASTOWN, a DigiBuggy company (${esc(parentCompany.legalName)}) · ${esc(digibuggy.address)} · nastown.com<br>This is a computer-generated quotation and does not need a signature.</span>
    <span class="by">NASTOWN by <img src="${origin}/digibuggy-logo.svg" alt="DigiBuggy"></span>
  </footer>
</div>
</body></html>`;
}

export function openQuotationPdf({ ref, build, price, lines, raid, speed, validDays = 7 }) {
  const order = quotationOrder({ build, price, lines, raid, speed });
  const win = window.open('', '_blank');
  if (!win) return false;
  win.document.write(quotationHtml(order, { ref, validDays, origin: window.location.origin }));
  win.document.close();
  const fonts = win.document.fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((done) => setTimeout(done, 1500))]).then(() => {
    fitStorageText(win.document);
    printWhenReady(win);
  });
  return true;
}
