import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { preloaded, productsPath } from './preload.js';

export function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('in');
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function useProducts(params) {
  const key = JSON.stringify(params ?? {});
  const [state, setState] = useState(() => {
    const data = preloaded(productsPath(params));
    return data ? { data, error: null, loading: false } : { data: null, error: null, loading: true };
  });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    api
      .products(params)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState((s) => (s.data ? { ...s, loading: false } : { data: null, error, loading: false })));
    return () => { alive = false; };
  }, [key]);
  return state;
}
