import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const root = createRoot(document.getElementById('root')!)
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  root.render(
    <main style={{ maxWidth: 560, margin: '12vh auto', padding: 24 }}>
      <h1>Service temporairement indisponible</h1>
      <p>La configuration du service doit être vérifiée par l’administrateur.</p>
    </main>,
  );
} else {
  import('./App.tsx').then(({ default: App }) => {
    root.render(<StrictMode><App /></StrictMode>);
  });
}
