import { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken, SESSION_EXPIRED } from './api.js';

const RETRY_DELAYS_MS = [1500, 3000, 6000, 10000];

export function useAuth() {
  const [state, setState] = useState({ user: null, loading: Boolean(getToken()), expired: false, offline: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const onExpired = () => setState((s) => (s.user ? { user: null, loading: false, expired: true, offline: false } : s));
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    let alive = true;
    let timer;
    const check = (tries) => {
      api.me()
        .then(({ user }) => alive && setState({ user, loading: false, expired: false, offline: false }))
        .catch((err) => {
          if (!alive) return;
          if (err.status === 401) return setState({ user: null, loading: false, expired: true, offline: false });
          if (tries < RETRY_DELAYS_MS.length) {
            setState((s) => ({ ...s, loading: true, offline: tries > 0 }));
            timer = setTimeout(() => check(tries + 1), RETRY_DELAYS_MS[tries]);
          } else {
            setState({ user: null, loading: false, expired: false, offline: true });
          }
        });
    };
    check(0);
    return () => { alive = false; clearTimeout(timer); };
  }, [attempt]);

  const signIn = useCallback((token, user) => {
    setToken(token);
    setState({ user, loading: false, expired: false, offline: false });
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setState({ user: null, loading: false, expired: false, offline: false });
  }, []);

  const retry = useCallback(() => {
    setState((s) => ({ ...s, loading: true, offline: false }));
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, signIn, logout, retry };
}
