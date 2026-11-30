import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Logo } from '../Navbar.jsx';
import { api } from '../../lib/api.js';

export function PasswordInput({ name, autoComplete, placeholder, minLength }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input name={name} type={show ? 'text' : 'password'} required minLength={minLength} autoComplete={autoComplete} placeholder={placeholder} className="field pr-11" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-subtle transition-colors hover:bg-surface hover:text-fg"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </span>
  );
}

export function RecoveryCodes({ codes }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(codes.join('\n')); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }
  return (
    <div>
      <ol className="mono grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl bg-surface p-4 text-sm">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ol>
      <button type="button" onClick={copy} className="btn btn-secondary mt-3 !py-1.5 !text-xs">
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? 'Copied' : 'Copy codes'}
      </button>
    </div>
  );
}

const PASSWORD_HELP = 'At least 12 characters with letters and numbers. Avoid common words and your email name.';

export default function StaffLogin({ onSignedIn, expired }) {
  const [step, setStep] = useState('credentials');
  const [ticket, setTicket] = useState(null);
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [after, setAfter] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function route(result) {
    setTicket(result.ticket ?? null);
    if (result.recoveryCodes) {
      setCodes(result.recoveryCodes);
      setAfter(result);
      setStep('codes');
      return;
    }
    if (result.step === 'done') return onSignedIn(result.token, result.user);
    if (result.step === 'setup') setSetup({ qr: result.qr, secret: result.secret });
    setStep(result.step);
  }

  const run = (fn) => async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try { route(await fn(f)); } catch (err) {
      setError(err.message);
      if (err.status === 401 && /start again/i.test(err.message)) setStep('credentials');
    } finally { setBusy(false); }
  };

  const restart = () => { setStep('credentials'); setTicket(null); setSetup(null); setError(''); };

  const codeField = (allowRecovery) => (
    <label className="mt-6 block">
      <span className="mb-1.5 block text-sm text-muted">{allowRecovery ? '6-digit code (or a recovery code)' : '6-digit code from the app'}</span>
      <input name="code" required autoFocus inputMode={allowRecovery ? 'text' : 'numeric'} autoComplete="one-time-code" maxLength={allowRecovery ? 11 : 6} className="field mono text-center text-lg tracking-[0.3em]" />
    </label>
  );

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="glass w-full max-w-sm rounded-xl p-7">
        <Logo />

        {step === 'credentials' && (
          <form onSubmit={run((f) => api.login(f.get('email'), f.get('password')))}>
            <h1 className="mt-6 text-xl font-medium">Staff sign in</h1>
            <p className="mt-1 text-sm text-muted">Price manager and sales configurator.</p>
            {expired && !error && <p role="status" className="mt-4 rounded-lg bg-surface px-3 py-2 text-sm text-muted">Your session ended. Please sign in again.</p>}
            <label className="mt-6 block">
              <span className="mb-1.5 block text-sm text-muted">Email</span>
              <input name="email" type="email" required autoComplete="username" className="field" />
            </label>
            <label className="mt-3 block">
              <span className="mb-1.5 block text-sm text-muted">Password</span>
              <PasswordInput name="password" autoComplete="current-password" />
            </label>
            {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
            <button disabled={busy} className="btn btn-primary mt-6 w-full">{busy ? 'Checking…' : 'Continue'}</button>
          </form>
        )}

        {step === 'totp' && (
          <form onSubmit={run((f) => api.totp(ticket, f.get('code')))}>
            <h1 className="mt-6 flex items-center gap-2 text-xl font-medium"><ShieldCheck className="size-5 text-accent" /> Two-step sign in</h1>
            <p className="mt-1 text-sm text-muted">Open your authenticator app and enter the code for NASTOWN Admin.</p>
            {codeField(true)}
            {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
            <button disabled={busy} className="btn btn-primary mt-6 w-full">{busy ? 'Checking…' : 'Sign in'}</button>
            <button type="button" onClick={restart} className="mt-3 w-full text-sm text-muted hover:text-fg">Use a different account</button>
          </form>
        )}

        {step === 'setup' && setup && (
          <form onSubmit={run((f) => api.totp(ticket, f.get('code')))}>
            <h1 className="mt-6 flex items-center gap-2 text-xl font-medium"><ShieldCheck className="size-5 text-accent" /> Turn on two-step sign in</h1>
            <p className="mt-1 text-sm text-muted">Required for every staff account. Scan this with Google Authenticator, Microsoft Authenticator or any authenticator app.</p>
            <img src={setup.qr} alt="QR code to add NASTOWN Admin to your authenticator app" width="200" height="200" className="mx-auto mt-5 rounded-lg bg-white p-2" />
            <p className="mt-3 text-center text-xs text-muted">Can't scan? Enter this key in the app:</p>
            <p className="mono mt-1 text-center text-sm font-semibold break-all select-all">{setup.secret}</p>
            {codeField(false)}
            {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
            <button disabled={busy} className="btn btn-primary mt-6 w-full">{busy ? 'Checking…' : 'Confirm and turn on'}</button>
          </form>
        )}

        {step === 'codes' && codes && (
          <div>
            <h1 className="mt-6 text-xl font-medium">Save your recovery codes</h1>
            <p className="mt-1 mb-4 text-sm text-muted">If you lose your phone, each code signs you in once instead of the app code. They are shown only now: keep them somewhere safe, not on this computer's desktop.</p>
            <RecoveryCodes codes={codes} />
            <button type="button" onClick={() => { setCodes(null); route({ ...after, recoveryCodes: undefined }); }} className="btn btn-primary mt-6 w-full">I have saved them</button>
          </div>
        )}

        {step === 'password' && (
          <form onSubmit={run((f) => {
            if (f.get('password') !== f.get('confirm')) throw new Error('The two passwords do not match.');
            return api.firstPassword(ticket, f.get('password'));
          })}
          >
            <h1 className="mt-6 text-xl font-medium">Choose your own password</h1>
            <p className="mt-1 text-sm text-muted">You signed in with a temporary password. {PASSWORD_HELP}</p>
            <label className="mt-6 block">
              <span className="mb-1.5 block text-sm text-muted">New password</span>
              <PasswordInput name="password" autoComplete="new-password" minLength={12} />
            </label>
            <label className="mt-3 block">
              <span className="mb-1.5 block text-sm text-muted">Type it again</span>
              <PasswordInput name="confirm" autoComplete="new-password" minLength={12} />
            </label>
            {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
            <button disabled={busy} className="btn btn-primary mt-6 w-full">{busy ? 'Saving…' : 'Save and sign in'}</button>
          </form>
        )}
      </div>
    </div>
  );
}

export { PASSWORD_HELP };
