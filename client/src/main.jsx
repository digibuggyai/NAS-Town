import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import { initMotion } from './lib/motion.js';
import './index.css';

initMotion();

const root = document.getElementById('root');
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

if (root.hasAttribute('data-prerendered') && root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
