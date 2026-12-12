import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { shouldUseMsw } from './api/client';
import { App } from './App';
import './index.css';

async function enableMockingIfNeeded() {
  if (!shouldUseMsw()) return;
  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledFrame: 'bypass' });
}

void enableMockingIfNeeded().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
