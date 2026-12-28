const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const tb = (x) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 10) / 10));

const LAYOUTS = {
  2: { cols: 2, rows: 1, w: 102, h: 262, gap: 10, cap: 16, label: 11 },
  4: { cols: 4, rows: 1, w: 76, h: 262, gap: 10, cap: 16, label: 11 },
  5: { cols: 5, rows: 1, w: 60, h: 262, gap: 8.5, cap: 14, label: 10.5 },
  6: { cols: 3, rows: 2, w: 104.6, h: 126, gap: 10, cap: 16, label: 11 },
  8: { cols: 4, rows: 2, w: 76, h: 126, gap: 10, cap: 16, label: 11 },
};

const ONE_FAILS = (p) => `${tb(p)} TB is kept for protection, so one drive can fail and your data stays.`;
const RAIDS = {
  basic: { label: 'Basic', min: 1, max: 1, usable: (n, s) => s, text: () => 'No protection. If the drive fails, its data is lost.' },
  raid0: { label: 'RAID 0', min: 2, usable: (n, s) => n * s, text: () => 'No protection. If a drive fails, data is lost.' },
  jbod: { label: 'JBOD', min: 2, usable: (n, s) => n * s, text: () => 'No protection. If a drive fails, data is lost.' },
  raid1: { label: 'RAID 1', min: 2, usable: (n, s) => s, text: () => 'Every drive holds a full copy, so your data stays if one drive fails.' },
  raid5: { label: 'RAID 5', min: 3, usable: (n, s) => (n - 1) * s, text: ONE_FAILS },
  shr: { label: 'SHR', min: 2, usable: (n, s) => (n - 1) * s, text: ONE_FAILS },
  raid6: { label: 'RAID 6', min: 4, usable: (n, s) => (n - 2) * s, text: (p) => `${tb(p)} TB is kept for protection, so two drives can fail and your data stays.` },
  shr2: { label: 'SHR-2', min: 4, usable: (n, s) => (n - 2) * s, text: (p) => `${tb(p)} TB is kept for protection, so two drives can fail and your data stays.` },
  raid10: { label: 'RAID 10', min: 4, even: true, usable: (n, s) => (n * s) / 2, text: () => 'Drives are mirrored in pairs, so one drive can fail and your data stays.' },
};

const raidRule = (raid) => RAIDS[String(raid ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')] ?? null;

const SHORT_LABELS = { 'ironwolf pro': 'IW Pro', 'wd ultrastar': 'WD Ultra', 'synology plus': 'Syn Plus', 'synology enterprise': 'Syn Ent' };
export const shortDriveLabel = (name) => {
  const clean = String(name ?? '').trim();
  return SHORT_LABELS[clean.toLowerCase()] ?? (clean.length > 9 ? clean.slice(0, 8) : clean);
};

export function storageFacts(order) {
  const bays = Number(order?.nas?.bays);
  const drives = Array.isArray(order?.drives) ? order.drives : [];
  const layout = LAYOUTS[bays];
  if (!layout) return { problem: `This quotation layout supports 2, 4, 5, 6 or 8 bays. The NAS has ${order?.nas?.bays ?? 'no'} bays.` };
  const n = drives.length;
  if (n > bays) return { problem: `${n} drives do not fit in a ${bays}-bay NAS.` };
  if (n === 0) return { layout, bays, n, empty: true };
  const sizes = drives.map((d) => Number(d.tb));
  if (sizes.some((s) => !(s > 0))) return { problem: 'Every drive needs a capacity in TB.' };
  const rule = raidRule(order.raid);
  if (!rule) return { problem: `Unknown RAID type "${order.raid ?? ''}". Use Basic, RAID 0, JBOD, RAID 1, RAID 5, SHR, RAID 6, SHR-2 or RAID 10.` };
  if (n < rule.min) return { problem: `${rule.label} needs at least ${rule.min} drive${rule.min > 1 ? 's' : ''}; this quotation has ${n}.` };
  if (rule.max && n > rule.max) return { problem: `${rule.label} uses exactly ${rule.max} drive; this quotation has ${n}.` };
  if (rule.even && n % 2) return { problem: `${rule.label} needs an even number of drives; this quotation has ${n}.` };
  const raw = sizes.reduce((a, b) => a + b, 0);
  const same = sizes.every((s) => s === sizes[0]);
  let usable;
  if (order.usableTB != null && order.usableTB !== '') usable = Number(order.usableTB);
  else if (!same) return { problem: 'The drives are different sizes, so usable capacity cannot be worked out. Enter the usable TB for this quotation.' };
  else usable = rule.usable(n, sizes[0]);
  if (!(usable > 0) || usable > raw) return { problem: `Usable capacity (${usable} TB) must be more than 0 and not more than the ${raw} TB of drives.` };
  const protection = Math.round((raw - usable) * 100) / 100;
  const setup = same
    ? rule === RAIDS.basic ? `1 × ${tb(sizes[0])} TB, single drive.` : `${n} × ${tb(sizes[0])} TB in ${rule.label}.`
    : `${n} drives, ${tb(raw)} TB in total, in ${rule.label}.`;
  return { layout, bays, n, raw, usable, protection, explanation: `${setup} ${rule.text(protection)}` };
}

export const storageProblem = (order) => storageFacts(order).problem ?? null;

export const STORAGE_CSS = `
  .qs-storage { width: 606px; height: 262px; display: flex; gap: 32px; color: #0B2744; -webkit-print-color-adjust: exact; print-color-adjust: exact; break-inside: avoid; }
  .qs-bays { display: grid; align-content: start; flex: none; }
  .qs-bay { box-sizing: border-box; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; }
  .qs-cap { line-height: 1.2; white-space: nowrap; }
  .qs-cap b { display: block; font-weight: 700; }
  .qs-cap span { display: block; }
  .qs-slot { display: block; box-sizing: border-box; width: 8px; border-radius: 4px; }
  .qs-light { display: block; box-sizing: border-box; border-radius: 50%; }
  .qs-filled { background: #063364; color: #FFFFFF; }
  .qs-filled .qs-slot, .qs-filled .qs-light { background: #5FE6FA; }
  .qs-free { background: #FFFFFF; border: 2px dashed #6F8BA6; color: #48627C; }
  .qs-free .qs-slot, .qs-free .qs-light { border: 2px solid #9DB3C8; background: transparent; }
  .qs-summary { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
  .qs-name { margin: 0; font-size: 21px; font-weight: 700; color: #063364; line-height: 1.2; }
  .qs-sub { margin: 4px 0 0; font-size: 15px; color: #35506B; line-height: 1.3; }
  .qs-usable { margin: 0; font-size: 58px; font-weight: 700; color: #063364; line-height: 0.86; white-space: nowrap; }
  .qs-usable-label { margin: 6px 0 0; font-size: 17px; font-weight: 600; color: #063364; }
  .qs-none { margin: 0; font-size: 22px; font-weight: 700; color: #063364; line-height: 1.1; }
  .qs-bar { display: flex; gap: 4px; height: 14px; }
  .qs-bar span { display: block; border-radius: 3px; min-width: 6px; }
  .qs-bar .qs-use { background: #36D6F0; }
  .qs-bar .qs-protect { background: #93C0FB; }
  .qs-explain { margin: 0; font-size: 14px; line-height: 1.35; color: #35506B; }
  .qs-error { width: 606px; box-sizing: border-box; border: 2px solid #C62828; border-radius: 12px; padding: 16px 18px; color: #8E1B1B; font-size: 15px; line-height: 1.4; }
  .qs-items { width: 606px; margin-top: 24px; border-collapse: collapse; color: #0B2744; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .qs-items th { font-size: 14px; font-weight: 600; color: #48627C; text-align: right; padding: 0 0 8px; border-bottom: 2px solid #063364; }
  .qs-items th:first-child, .qs-items td:first-child { text-align: left; }
  .qs-items td { padding: 11px 0; text-align: right; vertical-align: top; font-size: 18px; font-variant-numeric: tabular-nums; border-bottom: 1px solid #B9CBDC; }
  .qs-items tr:last-child td { border-bottom: 0; }
  .qs-items tr { break-inside: avoid; page-break-inside: avoid; }
  .qs-items thead { display: table-header-group; }
  .qs-items .qs-item-name { display: block; font-weight: 600; line-height: 1.25; }
  .qs-items .qs-item-detail { display: block; margin-top: 2px; font-size: 14px; color: #35506B; line-height: 1.3; }
  .qs-items td + td { padding-left: 10px; white-space: nowrap; }
  .qs-items .qs-amount { font-weight: 600; }
`;

function bayHtml(layout, drive) {
  const oneRow = layout.rows === 1;
  const slot = oneRow ? 110 : 26;
  const light = oneRow ? 24 : 14;
  const pad = oneRow ? 'padding: 16px 0 18px' : 'padding: 10px 0';
  const top = drive
    ? `<b style="font-size:${layout.cap}px">${esc(tb(Number(drive.tb)))} TB</b><span style="font-size:${layout.label}px">${esc(shortDriveLabel(drive.label))}</span>`
    : `<b style="font-size:${layout.cap}px">Free</b><span style="font-size:${layout.label}px">bay</span>`;
  return `<div class="qs-bay ${drive ? 'qs-filled' : 'qs-free'}" style="width:${layout.w}px;height:${layout.h}px;${pad}">
      <div class="qs-cap">${top}</div>
      <i class="qs-slot" style="height:${slot}px"></i>
      <i class="qs-light" style="width:${light}px;height:${light}px"></i>
    </div>`;
}

export function storageSectionHtml(order) {
  const facts = storageFacts(order);
  if (facts.problem) return `<div class="qs-error" role="alert"><strong>This quotation cannot be drawn:</strong> ${esc(facts.problem)}</div>`;
  const { layout, bays } = facts;
  const drives = order.drives ?? [];
  const cells = Array.from({ length: bays }, (_, i) => bayHtml(layout, drives[i])).join('');
  const nas = order.nas;
  const sub = nas.network ? `${bays} bays, ${esc(nas.network)} network` : `${bays} bays`;
  const capacity = facts.empty
    ? '<p class="qs-none">Drives not included</p>'
    : `<div><p class="qs-usable" data-fit>${esc(tb(facts.usable))} TB</p><p class="qs-usable-label">usable storage</p></div>
      <div class="qs-bar" aria-hidden="true">${facts.protection > 0
        ? `<span class="qs-use" style="flex:${facts.usable} 1 0"></span><span class="qs-protect" style="flex:${facts.protection} 1 0"></span>`
        : '<span class="qs-use" style="flex:1 1 0"></span>'}</div>
      <p class="qs-explain">${esc(facts.explanation)}</p>`;
  return `<section class="qs-storage" aria-label="NAS storage">
    <div class="qs-bays" style="grid-template-columns:repeat(${layout.cols}, ${layout.w}px);column-gap:${layout.gap}px;row-gap:10px">${cells}</div>
    <div class="qs-summary">
      <div><p class="qs-name">${esc(nas.name)}</p><p class="qs-sub">${sub}</p></div>
      ${capacity}
    </div>
  </section>`;
}

export function itemTableHtml(items) {
  const rows = (items ?? []).map((it) => {
    const qty = Number(it.qty) || 0;
    const unit = Number(it.unitPrice) || 0;
    return `<tr>
      <td><span class="qs-item-name">${esc(it.name)}</span>${it.detail ? `<span class="qs-item-detail">${esc(it.detail)}</span>` : ''}</td>
      <td>${qty}</td>
      <td>${money(unit)}</td>
      <td class="qs-amount">${money(qty * unit)}</td>
    </tr>`;
  }).join('');
  return `<table class="qs-items">
    <colgroup><col style="width:52%"><col style="width:8%"><col style="width:20%"><col style="width:20%"></colgroup>
    <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Unit price</th><th scope="col">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export function fitStorageText(doc) {
  for (const el of doc.querySelectorAll('.qs-usable[data-fit]')) {
    let size = 58;
    el.style.fontSize = `${size}px`;
    while (el.scrollWidth > el.clientWidth && size > 28) {
      size -= 2;
      el.style.fontSize = `${size}px`;
    }
  }
}
