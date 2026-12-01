import { sendMail } from './mailer.js';

const SITE = (process.env.SITE_URL || 'https://nastown.com').replace(/\/+$/, '');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ROLE_TEXT = {
  admin: 'Admin: prices, products, leads, blog and staff accounts',
  sales: 'Sales admin: the sales configurator (with floor prices) and leads',
  blog: 'Blog admin: writing, editing and publishing blog posts',
};

export async function emailStaffInvite({ email, name, role, password, invitedBy, expiresAt, reset = false }) {
  const first = String(name || '').trim().split(/\s+/)[0] || 'there';
  const signIn = `${SITE}/admin`;
  const expires = new Date(expiresAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const subject = reset ? 'Your new NASTOWN staff password' : 'Your NASTOWN staff account';
  const row = (k, v) => `<tr><td style="padding:8px 14px 8px 0;color:#64748b;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:8px 0">${v}</td></tr>`;
  const step = (n, text) => `<tr><td style="padding:6px 12px 6px 0;vertical-align:top"><span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#e8eeff;color:#1d4ed8;font-size:12px;font-weight:700;text-align:center;line-height:22px">${n}</span></td><td style="padding:6px 0;font-size:14px;line-height:1.5">${text}</td></tr>`;

  const html = `<!doctype html><html><body style="margin:0;background:#f5f7fb;font-family:Segoe UI,Arial,sans-serif;color:#1e293b">
<div style="max-width:600px;margin:0 auto;padding:24px">
  <p style="font-size:18px;font-weight:700;letter-spacing:2px;color:#0f172a;margin:0 0 16px">NASTOWN</p>
  <div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:24px">
    <h2 style="margin:0 0 8px;font-size:20px">Hi ${esc(first)}, ${reset ? 'here is your new temporary password' : 'welcome to the NASTOWN staff panel'}</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155">${esc(invitedBy)} ${reset ? 'has reset your sign-in.' : 'has created a staff account for you.'} Use these details to sign in:</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px;background:#f8fafc;border-radius:10px">
      ${row('Sign-in page', `<a href="${signIn}" style="color:#1d4ed8">${esc(signIn.replace(/^https?:\/\//, ''))}</a>`)}
      ${row('Email', esc(email))}
      ${row('Temporary password', `<span style="font-family:Consolas,monospace;font-size:16px;font-weight:700;letter-spacing:1px">${esc(password)}</span>`)}
      ${row('Access', esc(ROLE_TEXT[role] ?? role))}
      ${row('Valid until', `${esc(expires)} (72 hours)`)}
    </table>
    <h3 style="margin:22px 0 6px;font-size:15px">At your first sign-in</h3>
    <table style="border-collapse:collapse">
      ${step(1, 'Install an authenticator app on your phone: Google Authenticator or Microsoft Authenticator.')}
      ${step(2, 'Sign in with the email and temporary password above.')}
      ${step(3, 'Scan the QR code with the app and type the 6-digit code it shows.')}
      ${step(4, 'Save your 10 recovery codes somewhere safe. They get you in if you lose your phone.')}
      ${step(5, 'Choose your own password: at least 12 characters with letters and numbers.')}
    </table>
    <p style="margin:22px 0 0"><a href="${signIn}" style="background:#1d4ed8;color:#fff;text-decoration:none;padding:11px 20px;border-radius:999px;font-size:14px">Sign in to NASTOWN</a></p>
    <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#64748b">Keep this password private and do not forward this email. It stops working once you choose your own password, or after 72 hours. If you were not expecting this email, ignore it and tell ${esc(invitedBy)}.</p>
  </div>
  <p style="font-size:12px;color:#64748b;margin:16px 4px 0">NASTOWN, a DigiBuggy company (DigiBuggy Global Technologies LLP) · 207, Mansarovar Building, Nehru Place, New Delhi 110019</p>
</div></body></html>`;

  const text = [
    `Hi ${first},`,
    '',
    `${invitedBy} ${reset ? 'has reset your sign-in' : 'has created a NASTOWN staff account for you'}.`,
    '',
    `Sign in: ${signIn}`,
    `Email: ${email}`,
    `Temporary password: ${password}`,
    `Valid until: ${expires} (72 hours)`,
    '',
    'At your first sign-in you will set up an authenticator app (Google or Microsoft Authenticator), save your recovery codes and choose your own password.',
    '',
    'NASTOWN, a DigiBuggy company (DigiBuggy Global Technologies LLP)',
    '207, Mansarovar Building, Nehru Place, New Delhi 110019',
  ].join('\n');

  return sendMail({ to: email, subject, html, text });
}
