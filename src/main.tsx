import { createRoot } from 'react-dom/client';
const dashboard = location.pathname.replace(/\/(?:index\.html)?$/, '') === '/dashboard';
const root = createRoot(document.getElementById('root')!);
if (dashboard) {
  import('./Dashboard').then(({ default: Dashboard }) => root.render(<Dashboard />));
} else {
  if (!location.hash) {
    document.documentElement.dataset.entrance = 'wait';
    setTimeout(() => {
      if (document.documentElement.dataset.entrance === 'wait' && !window.__entrance)
        delete document.documentElement.dataset.entrance;
    }, 15000);
  }
  import('./Landing').then(({ default: Landing }) => root.render(<Landing />));
}
