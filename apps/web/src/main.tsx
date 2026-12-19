import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  return (
    <main style={{ fontFamily: 'system-ui', padding: 24 }}>
      <h1>Elazull</h1>
      <p>Checkout privado de ZEC blindado — BSC testnet.</p>
      <p style={{ color: '#666' }}>Slice S7 implementa o fluxo completo do checkout.</p>
    </main>
  );
}

const container = document.getElementById('root');
if (container === null) {
  throw new Error('root element missing');
}
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
